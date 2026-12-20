import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { crearBdPrueba } from '@/test/pglite';

let db: PGlite;

beforeEach(async () => {
  db = await crearBdPrueba();
});

afterEach(async () => {
  await db.close();
});

const T0 = new Date('2027-02-01T12:00:00Z');
const masMinutos = (fecha: Date, minutos: number) => new Date(fecha.getTime() + minutos * 60_000);

const crearAdmin = async (email = 'ana@arkava.com.co'): Promise<string> => {
  const { rows } = await db.query<{ id: string }>(
    `insert into usuarios_admin (email, nombre, password_hash) values ($1, 'Ana', 'x') returning id`,
    [email],
  );
  return rows[0].id;
};

const crearEmpleado = async (documento = '1036123456'): Promise<string> => {
  const { rows } = await db.query<{ id: string }>(
    `insert into empleados (documento, nombres, apellidos) values ($1, 'Luis', 'Gómez') returning id`,
    [documento],
  );
  return rows[0].id;
};

const reservarAdmin = async (id: string, ahora: Date) =>
  (await db.query<{ r: boolean }>('select reservar_intento_admin($1, $2) as r', [id, ahora])).rows[0].r;

const reservarPin = async (id: string, ahora: Date) =>
  (await db.query<{ r: boolean }>('select reservar_intento_pin($1, $2) as r', [id, ahora])).rows[0].r;

const bloqueoPin = async (id: string) =>
  (await db.query<{ b: string | null }>('select pin_bloqueado_hasta::text as b from empleados where id = $1', [id]))
    .rows[0].b;

const reservarIp = async (ip: string, ahora: Date) =>
  (await db.query<{ r: boolean }>('select reservar_intento_ip($1, $2) as r', [ip, ahora])).rows[0].r;

describe('migraciones', () => {
  it('aplica todas las migraciones sin error', async () => {
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int as n from pg_tables where schemaname = 'public'`,
    );
    expect(rows[0].n).toBeGreaterThanOrEqual(6);
  });

  it('todas las tablas tienen RLS activado', async () => {
    const { rows } = await db.query(
      `select relname from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });

  it('anon y authenticated no pueden leer ninguna tabla ni ejecutar ninguna función', async () => {
    const { rows } = await db.query<{ objeto: string }>(
      `select 'tabla ' || tablename as objeto from pg_tables t, (values ('anon'), ('authenticated')) r(rol)
         where schemaname = 'public' and has_table_privilege(r.rol, 'public.' || tablename, 'select')
       union all
       select 'función ' || p.oid::regprocedure::text from pg_proc p, (values ('anon'), ('authenticated')) r(rol)
         where p.pronamespace = 'public'::regnamespace and has_function_privilege(r.rol, p.oid, 'execute')`,
    );
    expect(rows).toEqual([]);
  });

  it('service_role puede leer tablas y ejecutar funciones', async () => {
    const { rows } = await db.query<{ tabla: boolean; funcion: boolean }>(
      `select has_table_privilege('service_role', 'empleados', 'select') as tabla,
              has_function_privilege('service_role', 'reservar_intento_pin(uuid,timestamptz)', 'execute') as funcion`,
    );
    expect(rows[0]).toEqual({ tabla: true, funcion: true });
  });

  it('documento duplicado se rechaza', async () => {
    await crearEmpleado('123');
    await expect(crearEmpleado('123')).rejects.toThrow();
  });

  it('email admin duplicado en mayúsculas se rechaza', async () => {
    await crearAdmin('ana@arkava.com.co');
    await expect(crearAdmin('ANA@arkava.com.co')).rejects.toThrow();
  });
});

describe('reservar_intento_admin', () => {
  it('solo 5 intentos pasan y luego bloquea 15 minutos', async () => {
    const id = await crearAdmin();
    const resultados = [];
    for (let i = 0; i < 7; i += 1) resultados.push(await reservarAdmin(id, T0));
    expect(resultados).toEqual([true, true, true, true, true, false, false]);
    expect(await reservarAdmin(id, masMinutos(T0, 16))).toBe(true);
  });

  it('peticiones simultáneas no pasan del tope', async () => {
    const id = await crearAdmin();
    const resultados = await Promise.all(Array.from({ length: 10 }, () => reservarAdmin(id, T0)));
    expect(resultados.filter(Boolean)).toHaveLength(5);
  });

  it('confirmar un acierto reinicia el contador', async () => {
    const id = await crearAdmin();
    for (let i = 0; i < 4; i += 1) await reservarAdmin(id, T0);
    await db.query('select confirmar_intento_admin($1)', [id]);
    for (let i = 0; i < 5; i += 1) expect(await reservarAdmin(id, T0)).toBe(true);
  });
});

describe('reservar_intento_pin', () => {
  it('5 intentos y luego bloqueo de 15 minutos', async () => {
    const id = await crearEmpleado();
    for (let i = 0; i < 5; i += 1) expect(await reservarPin(id, T0)).toBe(true);
    expect(await reservarPin(id, T0)).toBe(false);
    expect(await reservarPin(id, masMinutos(T0, 16))).toBe(true);
  });

  it('confirmar un acierto reinicia el contador y no cuenta para el día', async () => {
    const id = await crearEmpleado();
    for (let i = 0; i < 4; i += 1) await reservarPin(id, T0);
    await db.query('select confirmar_intento_pin($1)', [id]);
    for (let i = 0; i < 4; i += 1) expect(await reservarPin(id, T0)).toBe(true);
    const { rows } = await db.query<{ d: number }>('select pin_fallos_dia as d from empleados where id = $1', [id]);
    expect(rows[0].d).toBe(7);
  });

  it('10 intentos en el mismo día bloquean indefinidamente', async () => {
    const id = await crearEmpleado();
    // 12:00Z = 7:00 en Bogotá; cada 20 min evita el bloqueo de 15 entre tandas.
    for (let i = 0; i < 10; i += 1) expect(await reservarPin(id, masMinutos(T0, i * 20))).toBe(true);
    expect(await bloqueoPin(id)).toBe('infinity');
    expect(await reservarPin(id, masMinutos(T0, 300))).toBe(false);
  });

  it('el conteo diario se reinicia a medianoche de Bogotá', async () => {
    const id = await crearEmpleado();
    const noche = new Date('2027-02-02T02:00:00Z'); // 21:00 del 1 de feb en Bogotá
    // 9 intentos cada 16 min (saltan el bloqueo de 15): el último a las 23:08 del 1 de feb.
    for (let i = 0; i < 9; i += 1) expect(await reservarPin(id, masMinutos(noche, i * 16))).toBe(true);
    const madrugada = new Date('2027-02-02T05:30:00Z'); // 00:30 del 2 de feb en Bogotá
    expect(await reservarPin(id, madrugada)).toBe(true);
    expect(await bloqueoPin(id)).not.toBe('infinity');
  });
});

describe('reservar_intento_ip', () => {
  it('20 intentos en 15 minutos y la ventana vence', async () => {
    for (let i = 0; i < 20; i += 1) expect(await reservarIp('1.2.3.4', T0)).toBe(true);
    expect(await reservarIp('1.2.3.4', T0)).toBe(false);
    expect(await reservarIp('1.2.3.4', masMinutos(T0, 16))).toBe(true);
  });

  it('liberar devuelve el intento de un acierto', async () => {
    for (let i = 0; i < 20; i += 1) await reservarIp('1.2.3.4', T0);
    await db.query('select liberar_intento_ip($1)', ['1.2.3.4']);
    expect(await reservarIp('1.2.3.4', T0)).toBe(true);
  });
});

describe('permisos de objetos futuros', () => {
  it('una función creada después de las migraciones no la ejecuta anon', async () => {
    await db.exec('create function f_futura() returns int language sql as $$ select 1 $$;');
    const { rows } = await db.query<{ anon: boolean; servicio: boolean }>(
      `select has_function_privilege('anon', 'f_futura()', 'execute') as anon,
              has_function_privilege('service_role', 'f_futura()', 'execute') as servicio`,
    );
    expect(rows[0]).toEqual({ anon: false, servicio: true });
  });

  it('una tabla creada después de las migraciones no la lee anon', async () => {
    await db.exec('create table t_futura (id int);');
    const { rows } = await db.query<{ anon: boolean; servicio: boolean }>(
      `select has_table_privilege('anon', 't_futura', 'select') as anon,
              has_table_privilege('service_role', 't_futura', 'select') as servicio`,
    );
    expect(rows[0]).toEqual({ anon: false, servicio: true });
  });
});

const empleadoJson = (cambios: Record<string, unknown> = {}) => ({
  documento: '1036123456',
  nombres: 'Luis',
  apellidos: 'Gómez',
  tipo_pago: 'dia',
  contrato: { tipo: 'obra_labor', fecha_inicio: '2026-12-01' },
  tarifa: { vigente_desde: '2026-12-01', diaria: 80000 },
  cuenta: { banco: 'bancolombia', tipo_cuenta: 'ahorros', numero: '12345678901' },
  ...cambios,
});

const crearCompleto = async (cambios: Record<string, unknown> = {}) => {
  const admin = await crearAdmin();
  const { rows } = await db.query<{ id: string }>('select crear_empleado($1::jsonb, $2) as id', [
    JSON.stringify(empleadoJson(cambios)),
    admin,
  ]);
  return { id: rows[0].id, admin };
};

const contar = async (sql: string, params: unknown[] = []) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from ${sql}`, params)).rows[0].n;

describe('empleados (F1a)', () => {
  it('documento con puntos se rechaza', async () => {
    await expect(crearEmpleado('1.036')).rejects.toThrow();
  });

  it('un solo contrato vigente por empleado', async () => {
    const id = await crearEmpleado();
    await db.query(`insert into contratos (empleado_id, tipo, fecha_inicio) values ($1, 'obra_labor', '2026-01-01')`, [id]);
    await expect(
      db.query(`insert into contratos (empleado_id, tipo, fecha_inicio) values ($1, 'obra_labor', '2026-06-01')`, [id]),
    ).rejects.toThrow();
    await db.query('update contratos set vigente = false where empleado_id = $1', [id]);
    await db.query(`insert into contratos (empleado_id, tipo, fecha_inicio) values ($1, 'prestacion_servicios', '2026-06-01')`, [id]);
  });

  it('una sola cuenta por empleado', async () => {
    const id = await crearEmpleado();
    const cuenta = `insert into cuentas_pago (empleado_id, banco, tipo_cuenta, numero) values ($1, 'nequi', 'deposito', '3001234567')`;
    await db.query(cuenta, [id]);
    await expect(db.query(cuenta, [id])).rejects.toThrow();
  });

  it('crear_empleado crea todo junto', async () => {
    const { id } = await crearCompleto();
    expect(await contar('contratos where empleado_id = $1 and vigente', [id])).toBe(1);
    expect(await contar('tarifas where empleado_id = $1', [id])).toBe(1);
    expect(await contar('cuentas_pago where empleado_id = $1', [id])).toBe(1);
    const { rows } = await db.query<{ tipo_pago: string }>('select tipo_pago from empleados where id = $1', [id]);
    expect(rows[0].tipo_pago).toBe('dia');
  });

  it('crear_empleado sin tarifa ni cuenta también funciona', async () => {
    const { id } = await crearCompleto({ tipo_pago: 'destajo', tarifa: null, cuenta: null });
    expect(await contar('tarifas where empleado_id = $1', [id])).toBe(0);
    expect(await contar('cuentas_pago where empleado_id = $1', [id])).toBe(0);
  });

  it('crear_empleado no deja nada si falla', async () => {
    await expect(crearCompleto({ cuenta: { banco: 'banco_falso', tipo_cuenta: 'ahorros', numero: '1' } })).rejects.toThrow();
    expect(await contar('empleados')).toBe(0);
    expect(await contar('contratos')).toBe(0);
  });

  it('restablecer_pin desbloquea y cierra sesiones', async () => {
    const id = await crearEmpleado();
    await db.query(
      `update empleados set pin_bloqueado_hasta = 'infinity', pin_fallos_dia = 10, pin_intentos_fallidos = 3,
        pin_fallos_fecha = '2026-12-10', sesion_version = 3 where id = $1`,
      [id],
    );
    await db.query(`select restablecer_pin($1, 'hash-nuevo')`, [id]);
    const { rows } = await db.query(
      `select pin_hash, pin_temporal, pin_bloqueado_hasta, pin_fallos_dia, pin_intentos_fallidos, pin_fallos_fecha, sesion_version
       from empleados where id = $1`,
      [id],
    );
    expect(rows[0]).toEqual({
      pin_hash: 'hash-nuevo',
      pin_temporal: true,
      pin_bloqueado_hasta: null,
      pin_fallos_dia: 0,
      pin_intentos_fallidos: 0,
      pin_fallos_fecha: null,
      sesion_version: 4,
    });
  });

  it('retirar cierra el contrato y la sesión', async () => {
    const { id } = await crearCompleto();
    await db.query(`select cambiar_estado_empleado($1, 'retirado', '2026-12-20', 'Terminó la obra')`, [id]);
    const { rows } = await db.query<Record<string, unknown>>(
      `select e.estado, e.fecha_retiro::text, e.motivo_retiro, e.sesion_version, c.vigente, c.fecha_fin::text
       from empleados e join contratos c on c.empleado_id = e.id where e.id = $1`,
      [id],
    );
    expect(rows[0]).toEqual({
      estado: 'retirado',
      fecha_retiro: '2026-12-20',
      motivo_retiro: 'Terminó la obra',
      sesion_version: 2,
      vigente: false,
      fecha_fin: '2026-12-20',
    });
  });

  it('retirar exige fecha', async () => {
    const { id } = await crearCompleto();
    await expect(db.query(`select cambiar_estado_empleado($1, 'retirado', null, 'x')`, [id])).rejects.toThrow();
  });

  it('horario especial sin horas o con días inválidos se rechaza', async () => {
    const id = await crearEmpleado();
    const horario = (dias: string, entrada: string | null, salida: string | null) =>
      db.query(
        `insert into horarios_especiales (empleado_id, dias_semana, hora_entrada, hora_salida, motivo, desde)
         values ($1, $2::smallint[], $3, $4, 'Estudio', '2026-12-01')`,
        [id, dias, entrada, salida],
      );
    await expect(horario('{1,2}', null, null)).rejects.toThrow();
    await expect(horario('{0,8}', null, '15:00')).rejects.toThrow();
    await expect(horario('{}', null, '15:00')).rejects.toThrow();
    await horario('{1,3,5}', null, '15:00');
  });

  it('reemplazar_contrato cierra el vigente el día anterior y abre el nuevo', async () => {
    const { id } = await crearCompleto();
    await db.query(`select reemplazar_contrato($1, $2::jsonb)`, [
      id,
      JSON.stringify({ tipo: 'prestacion_servicios', fecha_inicio: '2027-01-15', fecha_fin: null }),
    ]);
    const { rows } = await db.query<Record<string, unknown>>(
      `select tipo, fecha_inicio::text, fecha_fin::text, vigente from contratos where empleado_id = $1 order by fecha_inicio`,
      [id],
    );
    expect(rows).toEqual([
      { tipo: 'obra_labor', fecha_inicio: '2026-12-01', fecha_fin: '2027-01-14', vigente: false },
      { tipo: 'prestacion_servicios', fecha_inicio: '2027-01-15', fecha_fin: null, vigente: true },
    ]);
  });

  it('reemplazar_contrato no deja nada a medias si el nuevo es inválido', async () => {
    const { id } = await crearCompleto();
    await expect(
      db.query(`select reemplazar_contrato($1, $2::jsonb)`, [id, JSON.stringify({ tipo: 'indefinido', fecha_inicio: '2027-01-15' })]),
    ).rejects.toThrow();
    expect(await contar('contratos where empleado_id = $1 and vigente', [id])).toBe(1);
  });

  it('tarifas con montos negativos se rechazan', async () => {
    const id = await crearEmpleado();
    await expect(
      db.query(`insert into tarifas (empleado_id, vigente_desde, diaria) values ($1, '2026-12-01', -1)`, [id]),
    ).rejects.toThrow();
  });
});

describe('ajustes F1a (revisión)', () => {
  const horario = async (id: string, desde: string) =>
    (
      await db.query<{ id: string }>(
        `insert into horarios_especiales (empleado_id, dias_semana, hora_salida, motivo, desde)
         values ($1, '{1}', '15:00', 'Estudio', $2) returning id`,
        [id, desde],
      )
    ).rows[0].id;

  it('terminar un horario ya iniciado lo cierra ayer: hoy ya no aplica', async () => {
    const id = await crearEmpleado();
    const h = await horario(id, '2026-12-01');
    await db.query(`select terminar_horario($1, $2, '2026-12-10')`, [id, h]);
    const { rows } = await db.query<{ hasta: string }>('select hasta::text from horarios_especiales where id = $1', [h]);
    expect(rows[0].hasta).toBe('2026-12-09');
  });

  it('terminar un horario que empieza hoy o después lo elimina (nunca aplicó)', async () => {
    const id = await crearEmpleado();
    const hoy = await horario(id, '2026-12-10');
    const futuro = await horario(id, '2027-01-01');
    await db.query(`select terminar_horario($1, $2, '2026-12-10')`, [id, hoy]);
    await db.query(`select terminar_horario($1, $2, '2026-12-10')`, [id, futuro]);
    expect(await contar('horarios_especiales where empleado_id = $1', [id])).toBe(0);
  });

  it('terminar un horario de otro empleado no hace nada y lo reporta', async () => {
    const id = await crearEmpleado('111111');
    const otro = await crearEmpleado('222222');
    const h = await horario(otro, '2026-12-01');
    const { rows } = await db.query<{ ok: boolean }>(`select terminar_horario($1, $2, '2026-12-10') as ok`, [id, h]);
    expect(rows[0].ok).toBe(false);
    expect(await contar('horarios_especiales where hasta is null')).toBe(1);
  });

  it('retirar borra el PIN; reactivar conserva el registro del último retiro', async () => {
    const { id } = await crearCompleto();
    await db.query(`update empleados set pin_hash = 'h' where id = $1`, [id]);
    await db.query(`select cambiar_estado_empleado($1, 'retirado', '2026-12-20', 'Terminó la obra')`, [id]);
    expect((await db.query(`select pin_hash from empleados where id = $1`, [id])).rows[0]).toEqual({ pin_hash: null });
    await db.query(`select cambiar_estado_empleado($1, 'activo', null, null)`, [id]);
    const { rows } = await db.query(`select estado, fecha_retiro::text, motivo_retiro from empleados where id = $1`, [id]);
    expect(rows[0]).toEqual({ estado: 'activo', fecha_retiro: '2026-12-20', motivo_retiro: 'Terminó la obra' });
  });

  it('no se registra contrato a un empleado retirado', async () => {
    const { id } = await crearCompleto();
    await db.query(`select cambiar_estado_empleado($1, 'retirado', '2026-12-20', 'x')`, [id]);
    await expect(
      db.query(`select reemplazar_contrato($1, $2::jsonb)`, [id, JSON.stringify({ tipo: 'obra_labor', fecha_inicio: '2027-01-15' })]),
    ).rejects.toThrow();
  });
});

describe('proyectos (F1b)', () => {
  const crearProyecto = async (nombre = 'Hotel Calle Flora', extra = '') =>
    (
      await db.query<{ id: string; codigo: string }>(
        `insert into proyectos (nombre, tipo ${extra ? ', ' + extra.split('=')[0] : ''})
         values ($1, 'hospitalidad' ${extra ? ', ' + extra.split('=')[1] : ''}) returning id, codigo`,
        [nombre],
      )
    ).rows[0];

  const asignar = (empleado: string, proyecto: string, desde: string, rol = 'trabajador') =>
    db.query<{ id: string }>(`select asignar_empleado($1, $2, $3, $4, null) as id`, [empleado, proyecto, desde, rol]);

  const asignaciones = async (empleado: string) =>
    (
      await db.query<{ proyecto_id: string; desde: string; hasta: string | null }>(
        `select proyecto_id, desde::text, hasta::text from asignaciones where empleado_id = $1 order by desde`,
        [empleado],
      )
    ).rows;

  it('el código se asigna solo y es consecutivo por año', async () => {
    const anio = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric' }).format(new Date());
    const a = await crearProyecto('Obra A');
    const b = await crearProyecto('Obra B');
    expect(a.codigo).toBe(`ARK-${anio}-001`);
    expect(b.codigo).toBe(`ARK-${anio}-002`);
  });

  it('cortes u horario incoherentes se rechazan', async () => {
    await expect(crearProyecto('X', `corte_tarde_min=5`)).rejects.toThrow();
    await expect(crearProyecto('Y', `hora_salida='06:00'`)).rejects.toThrow();
  });

  it('actividad duplicada (sin importar mayúsculas) se rechaza', async () => {
    await db.query(`insert into actividades (nombre, unidad) values ('Pintura de muros', 'm2')`);
    await expect(db.query(`insert into actividades (nombre, unidad) values ('PINTURA DE MUROS', 'm2')`)).rejects.toThrow();
  });

  it('asignar cierra la obra anterior el día previo', async () => {
    const e = await crearEmpleado();
    const a = await crearProyecto('A');
    const b = await crearProyecto('B');
    await asignar(e, a.id, '2026-12-01');
    await asignar(e, b.id, '2026-12-15');
    expect(await asignaciones(e)).toEqual([
      { proyecto_id: a.id, desde: '2026-12-01', hasta: '2026-12-14' },
      { proyecto_id: b.id, desde: '2026-12-15', hasta: null },
    ]);
  });

  it('asignar con fecha igual o anterior a la vigente falla', async () => {
    const e = await crearEmpleado();
    const a = await crearProyecto('A');
    const b = await crearProyecto('B');
    await asignar(e, a.id, '2026-12-10');
    await expect(asignar(e, b.id, '2026-12-10')).rejects.toThrow();
    await expect(asignar(e, b.id, '2026-12-01')).rejects.toThrow();
  });

  it('no se puede asignar a un empleado retirado ni a una obra terminada', async () => {
    const { id: e } = await crearCompleto();
    const a = await crearProyecto('A');
    await db.query(`select cambiar_estado_empleado($1, 'retirado', '2026-12-20', 'x')`, [e]);
    await expect(asignar(e, a.id, '2026-12-21')).rejects.toThrow();
    const otro = await crearEmpleado('555555');
    await db.query(`update proyectos set estado = 'terminado' where id = $1`, [a.id]);
    await expect(asignar(otro, a.id, '2026-12-21')).rejects.toThrow();
  });

  it('un solo encargado vigente por obra', async () => {
    const a = await crearProyecto('A');
    const e1 = await crearEmpleado('111111');
    const e2 = await crearEmpleado('222222');
    await asignar(e1, a.id, '2026-12-01', 'encargado');
    await expect(asignar(e2, a.id, '2026-12-10', 'encargado')).rejects.toThrow();
    await db.query(`update asignaciones set hasta = '2026-12-14' where empleado_id = $1`, [e1]);
    await asignar(e2, a.id, '2026-12-15', 'encargado');
  });

  it('un empleado no puede tener dos asignaciones solapadas', async () => {
    const e = await crearEmpleado();
    const a = await crearProyecto('A');
    const b = await crearProyecto('B');
    await db.query(`insert into asignaciones (empleado_id, proyecto_id, desde) values ($1, $2, '2026-12-01')`, [e, a.id]);
    await expect(
      db.query(`insert into asignaciones (empleado_id, proyecto_id, desde) values ($1, $2, '2026-12-20')`, [e, b.id]),
    ).rejects.toThrow();
  });

  it('terminar_asignacion cierra en la fecha indicada', async () => {
    const e = await crearEmpleado();
    const a = await crearProyecto('A');
    const { rows } = await asignar(e, a.id, '2026-12-10');
    await db.query(`select terminar_asignacion($1, '2026-12-20')`, [rows[0].id]);
    expect((await asignaciones(e))[0].hasta).toBe('2026-12-20');
  });

  it('retirar cierra la asignación vigente', async () => {
    const { id: e } = await crearCompleto();
    const a = await crearProyecto('A');
    await asignar(e, a.id, '2026-12-01');
    await db.query(`select cambiar_estado_empleado($1, 'retirado', '2026-12-20', 'x')`, [e]);
    expect((await asignaciones(e))[0].hasta).toBe('2026-12-20');
  });

  it('festivos: fecha única', async () => {
    await db.query(`insert into festivos (fecha, nombre, origen) values ('2027-01-01', 'Año Nuevo', 'calculado')`);
    await expect(db.query(`insert into festivos (fecha, nombre, origen) values ('2027-01-01', 'x', 'manual')`)).rejects.toThrow();
  });
});

describe('ajustes de asignaciones (revisión F1b)', () => {
  const obra = async (nombre: string) =>
    (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ($1, 'residencial') returning id`, [nombre])).rows[0].id;
  const asignar = (e: string, p: string, desde: string) =>
    db.query<{ id: string }>(`select asignar_empleado($1, $2, $3, 'trabajador', null) as id`, [e, p, desde]);
  const filas = async (e: string) =>
    (
      await db.query<{ proyecto_id: string; desde: string; hasta: string | null }>(
        `select proyecto_id, desde::text, hasta::text from asignaciones where empleado_id = $1 order by desde`,
        [e],
      )
    ).rows;

  it('terminar con un último día anterior al inicio da error y no borra', async () => {
    const e = await crearEmpleado();
    const a = await obra('A');
    const { rows } = await asignar(e, a, '2026-12-10');
    await expect(db.query(`select terminar_asignacion($1, '2025-12-10')`, [rows[0].id])).rejects.toThrow();
    expect(await filas(e)).toHaveLength(1);
  });

  it('cancelar una asignación programada la borra y reabre la anterior', async () => {
    const e = await crearEmpleado();
    const a = await obra('A');
    const b = await obra('B');
    await asignar(e, a, '2026-12-01');
    const { rows } = await asignar(e, b, '2026-12-20');
    await db.query(`select cancelar_asignacion($1, '2026-12-10')`, [rows[0].id]);
    expect(await filas(e)).toEqual([{ proyecto_id: a, desde: '2026-12-01', hasta: null }]);
  });

  it('no se cancela una asignación que ya empezó', async () => {
    const e = await crearEmpleado();
    const a = await obra('A');
    const { rows } = await asignar(e, a, '2026-12-01');
    await expect(db.query(`select cancelar_asignacion($1, '2026-12-10')`, [rows[0].id])).rejects.toThrow();
  });

  it('asignar con fecha dentro de una obra ya cerrada se rechaza (no reescribe historia)', async () => {
    const e = await crearEmpleado();
    const a = await obra('A');
    const b = await obra('B');
    const { rows } = await asignar(e, a, '2026-11-01');
    await db.query(`select terminar_asignacion($1, '2026-11-30')`, [rows[0].id]);
    await expect(asignar(e, b, '2026-11-15')).rejects.toThrow();
    expect((await filas(e))[0].hasta).toBe('2026-11-30');
    await asignar(e, b, '2026-12-01');
  });

  it('terminar una obra cierra su equipo, borra lo programado y guarda la fecha real', async () => {
    const e1 = await crearEmpleado('111111');
    const e2 = await crearEmpleado('222222');
    const a = await obra('A');
    await asignar(e1, a, '2026-12-01');
    await asignar(e2, a, '2026-12-20');
    await db.query(`select terminar_proyecto($1, '2026-12-10')`, [a]);
    expect(await filas(e1)).toEqual([{ proyecto_id: a, desde: '2026-12-01', hasta: '2026-12-10' }]);
    expect(await filas(e2)).toEqual([]);
    const { rows } = await db.query(`select estado, fecha_fin_real::text from proyectos where id = $1`, [a]);
    expect(rows[0]).toEqual({ estado: 'terminado', fecha_fin_real: '2026-12-10' });
  });
});

const asignarDesde = (e: string, p: string, desde = '2027-01-01', hasta: string | null = null) =>
  db.query(`insert into asignaciones (empleado_id, proyecto_id, desde, hasta) values ($1, $2, $3, $4)`, [e, p, desde, hasta]);

describe('marcaciones (F2a)', () => {
  const contexto = async () => {
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    const d = (await db.query<{ id: string }>(`insert into dispositivos (nombre, proyecto_id) values ('Tablet 01', $1) returning id`, [p])).rows[0].id;
    await asignarDesde(e, p);
    return { e, p, d };
  };

  const marcar = (c: { e: string; p: string; d: string }, id: string, ahora: string, offline = false, horaDispositivo = ahora) =>
    db.query<{ id: string; tipo: string; hora: Date; estado: string; nueva: boolean }>(
      `select * from registrar_marcacion($1, $2, $3, $4, $5, $6, 'marcaciones/x.jpg', $7)`,
      [id, c.e, c.p, c.d, horaDispositivo, offline, ahora],
    );

  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  it('primera es entrada, segunda salida y la tercera se rechaza', async () => {
    const c = await contexto();
    expect((await marcar(c, uuid(1), '2027-02-01T11:58:00Z')).rows[0]).toMatchObject({ tipo: 'entrada', estado: 'valida', nueva: true });
    expect((await marcar(c, uuid(2), '2027-02-01T21:35:00Z')).rows[0]).toMatchObject({ tipo: 'salida' });
    await expect(marcar(c, uuid(3), '2027-02-01T22:00:00Z')).rejects.toThrow();
  });

  it('el mismo id dos veces deja una sola fila', async () => {
    const c = await contexto();
    await marcar(c, uuid(1), '2027-02-01T11:58:00Z');
    const r = await marcar(c, uuid(1), '2027-02-01T11:59:00Z');
    expect(r.rows[0]).toMatchObject({ tipo: 'entrada', nueva: false });
    expect(await contar('marcaciones')).toBe(1);
  });

  it('offline queda en revisión con la hora del dispositivo', async () => {
    const c = await contexto();
    const r = await marcar(c, uuid(1), '2027-02-01T15:00:00Z', true, '2027-02-01T11:55:00Z');
    expect(r.rows[0]).toMatchObject({ estado: 'en_revision' });
    expect(new Date(r.rows[0].hora).toISOString()).toBe('2027-02-01T11:55:00.000Z');
  });

  it('la fecha es el día de Bogotá, no el de UTC', async () => {
    const c = await contexto();
    await marcar(c, uuid(1), '2027-02-02T04:30:00Z'); // 23:30 del 1 de feb en Bogotá
    const { rows } = await db.query<{ fecha: string }>(`select fecha::text from marcaciones`);
    expect(rows[0].fecha).toBe('2027-02-01');
  });

  it('una marcación rechazada no cuenta para el orden', async () => {
    const c = await contexto();
    await marcar(c, uuid(1), '2027-02-01T11:58:00Z');
    await db.query(`update marcaciones set estado = 'rechazada' where id = $1`, [uuid(1)]);
    expect((await marcar(c, uuid(2), '2027-02-01T12:05:00Z')).rows[0].tipo).toBe('entrada');
  });

  it('en una obra donde no está asignado ese día queda en revisión y marcada fuera de obra', async () => {
    const c = await contexto();
    const otra = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('B', 'residencial') returning id`)).rows[0].id;
    const r = await marcar({ ...c, p: otra }, uuid(1), '2027-02-01T11:58:00Z');
    expect(r.rows[0]).toMatchObject({ tipo: 'entrada', estado: 'en_revision' });
    const { rows } = await db.query(`select fuera_de_obra from marcaciones where id = $1`, [uuid(1)]);
    expect(rows[0]).toEqual({ fuera_de_obra: true });
  });

  it('la asignación se mira en la fecha de la marcación: antes o después de la vigencia queda en revisión', async () => {
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    const d = (await db.query<{ id: string }>(`insert into dispositivos (nombre, proyecto_id) values ('T', $1) returning id`, [p])).rows[0].id;
    await asignarDesde(e, p, '2027-02-02', '2027-02-02');
    const estados = [];
    for (const [n, hora] of [[1, '2027-02-01T12:00:00Z'], [2, '2027-02-02T12:00:00Z'], [3, '2027-02-03T12:00:00Z']] as const) {
      estados.push((await marcar({ e, p, d }, uuid(n), hora)).rows[0].estado);
    }
    expect(estados).toEqual(['en_revision', 'valida', 'en_revision']);
  });
});

describe('marcaciones en orden cronológico (revisión F2a)', () => {
  it('una entrada sin conexión que llega después de la salida queda como entrada', async () => {
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    const d = (await db.query<{ id: string }>(`insert into dispositivos (nombre, proyecto_id) values ('T', $1) returning id`, [p])).rows[0].id;
    await asignarDesde(e, p);
    const marcar = (id: string, ahora: string, offline: boolean, horaDispositivo: string) =>
      db.query<{ tipo: string }>(`select * from registrar_marcacion($1, $2, $3, $4, $5, $6, 'x.jpg', $7)`, [id, e, p, d, horaDispositivo, offline, ahora]);
    // 17:00 en línea llega primero; la de las 7:00 (sin conexión) llega después.
    expect((await marcar('00000000-0000-4000-8000-000000000001', '2027-02-01T22:00:00Z', false, '2027-02-01T22:00:00Z')).rows[0].tipo).toBe('entrada');
    expect((await marcar('00000000-0000-4000-8000-000000000002', '2027-02-01T22:05:00Z', true, '2027-02-01T12:00:00Z')).rows[0].tipo).toBe('entrada');
    const { rows } = await db.query<{ tipo: string; h: string }>(`select tipo, to_char(hora at time zone 'America/Bogota', 'HH24:MI') as h from marcaciones order by hora`);
    expect(rows).toEqual([
      { tipo: 'entrada', h: '07:00' },
      { tipo: 'salida', h: '17:00' },
    ]);
  });
});

describe('avances y novedades (F2b)', () => {
  const HOY = '2027-02-10';
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  const escenario = async () => {
    const encargado = await crearEmpleado('100001');
    const t1 = await crearEmpleado('100002');
    const t2 = await crearEmpleado('100003');
    const ajeno = await crearEmpleado('100004');
    const obra = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    const otra = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('B', 'residencial') returning id`)).rows[0].id;
    const asignar = (e: string, p: string, rol = 'trabajador') =>
      db.query(`select asignar_empleado($1, $2, '2027-02-01', $3, null)`, [e, p, rol]);
    await asignar(encargado, obra, 'encargado');
    await asignar(t1, obra);
    await asignar(t2, obra);
    await asignar(ajeno, otra);
    const act = (await db.query<{ id: string }>(`insert into actividades (nombre, unidad) values ('Pintura', 'm2') returning id`)).rows[0].id;
    const pa = (await db.query<{ id: string }>(`insert into proyecto_actividades (proyecto_id, actividad_id) values ($1, $2) returning id`, [obra, act])).rows[0].id;
    const paOtra = (await db.query<{ id: string }>(`insert into proyecto_actividades (proyecto_id, actividad_id) values ($1, $2) returning id`, [otra, act])).rows[0].id;
    return { encargado, t1, t2, ajeno, obra, pa, paOtra };
  };

  const avance = (s: Awaited<ReturnType<typeof escenario>>, cambios: Partial<{ id: string; encargado: string; pa: string; fecha: string; participantes: string[] }> = {}) =>
    db.query<{ nueva: boolean }>(
      `select registrar_avance($1, $2, $3, $4, $5, 40, 'muro norte', '{}', $6::uuid[], $7) as nueva`,
      [cambios.id ?? uuid(1), s.obra, cambios.encargado ?? s.encargado, cambios.pa ?? s.pa, cambios.fecha ?? HOY, cambios.participantes ?? [s.encargado, s.t1, s.t2], HOY],
    );

  it('un avance válido reparte la cuadrilla en partes iguales que suman 100', async () => {
    const s = await escenario();
    expect((await avance(s)).rows[0].nueva).toBe(true);
    const { rows } = await db.query<{ porcentaje: string }>(`select porcentaje::text from avance_participantes order by porcentaje desc`);
    expect(rows.map((r) => r.porcentaje)).toEqual(['33.34', '33.33', '33.33']);
    const { rows: a } = await db.query(`select estado, cantidad_reportada::text from avances`);
    expect(a[0]).toEqual({ estado: 'reportado', cantidad_reportada: '40.00' });
  });

  it('el mismo id dos veces deja un solo avance', async () => {
    const s = await escenario();
    await avance(s);
    expect((await avance(s)).rows[0].nueva).toBe(false);
    expect(await contar('avances')).toBe(1);
  });

  it('solo el encargado vigente de la obra reporta', async () => {
    const s = await escenario();
    await expect(avance(s, { encargado: s.t1 })).rejects.toThrow();
  });

  it('la actividad debe ser de la obra', async () => {
    const s = await escenario();
    await expect(avance(s, { pa: s.paOtra })).rejects.toThrow();
  });

  it('participantes: cualquier empleado activo (llegan a la obra que saben); un retirado no', async () => {
    const s = await escenario();
    expect((await avance(s, { participantes: [s.t1, s.ajeno] })).rows[0].nueva).toBe(true);
    await expect(avance(s, { id: uuid(5), participantes: [] })).rejects.toThrow();
    await db.query(`update empleados set estado = 'retirado' where id = $1`, [s.t2]);
    await expect(avance(s, { id: uuid(6), participantes: [s.t2] })).rejects.toThrow();
  });

  it('la fecha va de hoy hasta 2 días atrás', async () => {
    const s = await escenario();
    await avance(s, { fecha: '2027-02-08' });
    await expect(avance(s, { id: uuid(2), fecha: '2027-02-07' })).rejects.toThrow();
    await expect(avance(s, { id: uuid(3), fecha: '2027-02-11' })).rejects.toThrow();
  });

  it('la diferencia se calcula al medir', async () => {
    const s = await escenario();
    await avance(s);
    await db.query(`update avances set cantidad_medida = 34`);
    expect((await db.query(`select diferencia::text from avances`)).rows[0]).toEqual({ diferencia: '6.00' });
  });

  it('novedades: válida con cualquier persona activa; con una retirada se rechaza', async () => {
    const s = await escenario();
    const novedad = (id: string, empleado: string | null) =>
      db.query(`select registrar_novedad($1, $2, $3, 'material', $4, 'Faltó estuco', '{}', $5) as nueva`, [id, s.obra, s.encargado, empleado, HOY]);
    await novedad(uuid(10), s.t1);
    await novedad(uuid(11), null);
    await novedad(uuid(13), s.ajeno);
    await db.query(`update empleados set estado = 'retirado' where id = $1`, [s.t2]);
    await expect(novedad(uuid(12), s.t2)).rejects.toThrow();
    const { rows } = await db.query(`select origen, estado, reportada_por from novedades order by creado_en limit 1`);
    expect(rows[0]).toEqual({ origen: 'dispositivo', estado: 'abierta', reportada_por: s.encargado });
  });
});

describe('revisión y medición (F2c)', () => {
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  const base = async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    const d = (await db.query<{ id: string }>(`insert into dispositivos (nombre, proyecto_id) values ('T', $1) returning id`, [p])).rows[0].id;
    await asignarDesde(e, p);
    return { admin, e, p, d };
  };

  const marcar = (b: { e: string; p: string; d: string }, id: string, hora: string, offline = false) =>
    db.query(`select * from registrar_marcacion($1, $2, $3, $4, $5, $6, 'x.jpg', $5)`, [id, b.e, b.p, b.d, hora, offline]);

  const tipos = async () =>
    (await db.query<{ id: string; tipo: string; estado: string }>(`select id, tipo, estado from marcaciones order by hora`)).rows;

  it('rechazar la entrada convierte la salida en entrada; aprobar restaura el orden', async () => {
    const b = await base();
    await marcar(b, uuid(1), '2027-02-01T12:00:00Z', true);
    await marcar(b, uuid(2), '2027-02-01T21:30:00Z');
    await db.query(`select revisar_marcacion($1, 'rechazada', $2)`, [uuid(1), b.admin]);
    expect((await tipos()).find((m) => m.id === uuid(2))?.tipo).toBe('entrada');
    await db.query(`select revisar_marcacion($1, 'valida', $2)`, [uuid(1), b.admin]);
    expect((await tipos()).map((m) => [m.id, m.tipo, m.estado])).toEqual([
      [uuid(1), 'entrada', 'valida'],
      [uuid(2), 'salida', 'valida'],
    ]);
  });

  it('aprobar no puede dejar más de 2 marcaciones válidas en el día', async () => {
    const b = await base();
    await marcar(b, uuid(1), '2027-02-01T12:00:00Z', true);
    await db.query(`select revisar_marcacion($1, 'rechazada', $2)`, [uuid(1), b.admin]);
    await marcar(b, uuid(2), '2027-02-01T12:05:00Z');
    await marcar(b, uuid(3), '2027-02-01T21:30:00Z');
    await expect(db.query(`select revisar_marcacion($1, 'valida', $2)`, [uuid(1), b.admin])).rejects.toThrow();
  });

  const avanceMedible = async () => {
    const b = await base();
    await db.query(`select asignar_empleado($1, $2, '2027-02-01', 'encargado', null)`, [b.e, b.p]);
    const act = (await db.query<{ id: string }>(`insert into actividades (nombre, unidad) values ('Pintura', 'm2') returning id`)).rows[0].id;
    const pa = (await db.query<{ id: string }>(`insert into proyecto_actividades (proyecto_id, actividad_id, valor_unitario) values ($1, $2, 5000) returning id`, [b.p, act])).rows[0].id;
    await db.query(`select registrar_avance($1, $2, $3, $4, '2027-02-10', 40, '', '{}', $5::uuid[], '2027-02-10')`, [uuid(9), b.p, b.e, pa, [b.e]]);
    return b;
  };

  const avance = async () =>
    (await db.query<{ estado: string; medida: string; dif: string; vu: string }>(
      `select estado, cantidad_medida::text as medida, diferencia::text as dif, valor_unitario::text as vu from avances`,
    )).rows[0];

  it('medir igual = medido y copia el valor unitario', async () => {
    const b = await avanceMedible();
    await db.query(`select medir_avance($1, 40, null, $2)`, [uuid(9), b.admin]);
    expect(await avance()).toEqual({ estado: 'medido', medida: '40.00', dif: '0.00', vu: '5000.00' });
  });

  it('medir distinto = con diferencia; medir de nuevo actualiza', async () => {
    const b = await avanceMedible();
    await db.query(`select medir_avance($1, 34, 'faltó una mano', $2)`, [uuid(9), b.admin]);
    expect(await avance()).toMatchObject({ estado: 'con_diferencia', dif: '6.00' });
    await db.query(`select medir_avance($1, 40, null, $2)`, [uuid(9), b.admin]);
    expect((await avance()).estado).toBe('medido');
  });

  it('un avance rechazado no se mide', async () => {
    const b = await avanceMedible();
    await db.query(`select rechazar_avance($1, 'No se hizo', $2)`, [uuid(9), b.admin]);
    expect((await avance()).estado).toBe('rechazado');
    await expect(db.query(`select medir_avance($1, 40, null, $2)`, [uuid(9), b.admin])).rejects.toThrow();
  });

  it('resolver una novedad exige texto', async () => {
    const b = await avanceMedible();
    await db.query(`select registrar_novedad($1, $2, $3, 'material', null, 'Faltó estuco', '{}', '2027-02-10')`, [uuid(20), b.p, b.e]);
    await expect(db.query(`select resolver_novedad($1, 'resuelta', ' ', $2)`, [uuid(20), b.admin])).rejects.toThrow();
    await db.query(`select resolver_novedad($1, 'resuelta', 'Llegó el estuco', $2)`, [uuid(20), b.admin]);
    expect((await db.query(`select estado, resolucion from novedades`)).rows[0]).toEqual({ estado: 'resuelta', resolucion: 'Llegó el estuco' });
  });
});

describe('puntos y jornadas (F3a)', () => {
  const contexto = async () => {
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    return { e, p };
  };

  const aplicar = (c: { e: string; p: string }, fecha: string, movimientos: { regla: string; cantidad: number }[], novedades: { tipo: string; descripcion: string }[] = [], prueba = false) =>
    db.query(`select aplicar_jornadas($1::jsonb)`, [JSON.stringify([{ empleado: c.e, fecha, proyecto: c.p, prueba, movimientos, novedades }])]);

  const saldo = async (e: string) =>
    (await db.query<{ saldo: number; saldo_prueba: number }>(`select saldo::int, saldo_prueba::int from puntos_saldos where empleado_id = $1`, [e])).rows[0] ?? { saldo: 0, saldo_prueba: 0 };

  const PUNT = [{ regla: 'puntualidad_diaria', cantidad: 10 }];

  it('aplicar dos veces el mismo día no duplica', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', PUNT);
    await aplicar(c, '2027-02-02', PUNT);
    expect(await contar('puntos_movimientos')).toBe(1);
    expect((await saldo(c.e)).saldo).toBe(10);
  });

  it('si el día cambia, reversa lo anterior y crea lo nuevo', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', [{ regla: 'tardanza_minuto', cantidad: -5 }]);
    await aplicar(c, '2027-02-02', [{ regla: 'tardanza_minuto', cantidad: -10 }]);
    expect((await saldo(c.e)).saldo).toBe(-10);
    await aplicar(c, '2027-02-02', []);
    expect((await saldo(c.e)).saldo).toBe(0);
    const { rows } = await db.query<{ tipo: string }>(`select tipo from puntos_movimientos order by creado_en, tipo`);
    expect(rows.filter((r) => r.tipo === 'reverso')).toHaveLength(2);
  });

  it('el tope de 2.400 suma solo lo que cabe; el saldo puede ser negativo', async () => {
    const c = await contexto();
    const admin = await crearAdmin();
    await db.query(`select ajustar_puntos($1, 2395, 'Saldo inicial de prueba', $2)`, [c.e, admin]);
    await aplicar(c, '2027-02-02', PUNT);
    expect((await saldo(c.e)).saldo).toBe(2400);
    await aplicar(c, '2027-02-03', PUNT);
    expect((await saldo(c.e)).saldo).toBe(2400);
    const otro = await crearEmpleado('777777');
    await aplicar({ e: otro, p: c.p }, '2027-02-02', [{ regla: 'tardanza_minuto', cantidad: -10 }]);
    expect((await saldo(otro)).saldo).toBe(-10);
  });

  it('los puntos de prueba no cuentan en el saldo real', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', PUNT, [], true);
    expect(await saldo(c.e)).toEqual({ saldo: 0, saldo_prueba: 10 });
  });

  it('novedades del sistema: sin duplicar, se descartan al corregirse y no repiten la del encargado', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', [], [{ tipo: 'ausencia', descripcion: 'x' }]);
    await aplicar(c, '2027-02-02', [], [{ tipo: 'ausencia', descripcion: 'x' }]);
    expect(await contar(`novedades where estado = 'abierta'`)).toBe(1);
    await aplicar(c, '2027-02-02', PUNT, []);
    expect((await db.query(`select estado from novedades`)).rows[0]).toEqual({ estado: 'descartada' });
    await db.query(
      `insert into novedades (id, proyecto_id, fecha, empleado_id, tipo, origen, descripcion) values (gen_random_uuid(), $1, '2027-02-05', $2, 'ausencia', 'dispositivo', 'No vino')`,
      [c.p, c.e],
    );
    await aplicar(c, '2027-02-05', [], [{ tipo: 'ausencia', descripcion: 'x' }]);
    expect(await contar(`novedades where fecha = '2027-02-05'`)).toBe(1);
  });

  it('ajuste manual exige motivo', async () => {
    const c = await contexto();
    const admin = await crearAdmin();
    await expect(db.query(`select ajustar_puntos($1, 50, ' ', $2)`, [c.e, admin])).rejects.toThrow();
  });

  it('valor en pesos con la escala por tramos', async () => {
    const v = async (n: number) => Number((await db.query<{ v: string }>(`select valor_puntos($1) as v`, [n])).rows[0].v);
    expect(await v(500)).toBe(75000);
    expect(await v(1200)).toBe(240000);
    expect(await v(2000)).toBe(560000);
    expect(await v(2400)).toBe(760000);
    expect(await v(-20)).toBe(0);
  });

  it('la obra tiene hora de salida del sábado', async () => {
    const { rows } = await db.query<{ h: string }>(`insert into proyectos (nombre, tipo) values ('S', 'residencial') returning hora_salida_sabado::text as h`);
    expect(rows[0].h).toBe('12:00:00');
  });
});

describe('llamados de atención (F3b)', () => {
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  const contexto = async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    return { admin, e, p };
  };

  const aplicar = (c: { e: string; p: string }, fecha: string, llamados: { motivo: string; descripcion: string }[]) =>
    db.query(`select aplicar_jornadas($1::jsonb)`, [JSON.stringify([{ empleado: c.e, fecha, proyecto: c.p, prueba: false, movimientos: [], novedades: [], llamados }])]);

  const llamados = async () =>
    (await db.query<{ id: string; motivo: string; estado: string; origen: string; referencia: string | null }>(
      `select id, motivo::text, estado::text, origen::text, referencia from llamados_atencion order by creado_en`,
    )).rows;

  const SIN_SALIDA = [{ motivo: 'sin_salida', descripcion: 'No registró la salida.' }];

  it('el cierre propone el llamado una sola vez', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', SIN_SALIDA);
    await aplicar(c, '2027-02-02', SIN_SALIDA);
    expect(await llamados()).toEqual([expect.objectContaining({ motivo: 'sin_salida', estado: 'pendiente', origen: 'sistema', referencia: 'jornada:2027-02-02' })]);
  });

  it('si el día se corrige, el pendiente se anula solo y vuelve si reaparece', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', SIN_SALIDA);
    await aplicar(c, '2027-02-02', []);
    expect((await llamados())[0].estado).toBe('anulado');
    await aplicar(c, '2027-02-02', SIN_SALIDA);
    expect(await llamados()).toEqual([expect.objectContaining({ estado: 'pendiente' })]);
  });

  it('un llamado emitido no lo toca el cierre', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', SIN_SALIDA);
    const [l] = await llamados();
    await db.query(`select emitir_llamado($1, 'llamados/x/memorando.pdf', $2)`, [l.id, c.admin]);
    await aplicar(c, '2027-02-02', []);
    expect((await llamados())[0].estado).toBe('emitido');
  });

  it('un llamado que admin anuló a mano no se reabre', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', SIN_SALIDA);
    const [l] = await llamados();
    await db.query(`select anular_llamado($1, 'Estaba justificado', $2)`, [l.id, c.admin]);
    await aplicar(c, '2027-02-02', SIN_SALIDA);
    expect(await llamados()).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });

  it('emitir, firmar y anular respetan el orden y piden motivo', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', SIN_SALIDA);
    const [l] = await llamados();
    await expect(db.query(`select firmar_llamado($1, null, $2)`, [l.id, c.admin])).rejects.toThrow();
    await db.query(`select emitir_llamado($1, 'llamados/x/memorando.pdf', $2)`, [l.id, c.admin]);
    await expect(db.query(`select anular_llamado($1, ' ', $2)`, [l.id, c.admin])).rejects.toThrow();
    await db.query(`select firmar_llamado($1, 'llamados/x/firma.jpg', $2)`, [l.id, c.admin]);
    expect((await db.query(`select estado::text, documento_path, firma_path from llamados_atencion`)).rows[0]).toEqual({
      estado: 'firmado',
      documento_path: 'llamados/x/memorando.pdf',
      firma_path: 'llamados/x/firma.jpg',
    });
    await expect(db.query(`select anular_llamado($1, 'tarde', $2)`, [l.id, c.admin])).rejects.toThrow();
  });

  it('admin crea un llamado a mano con descripción obligatoria', async () => {
    const c = await contexto();
    await expect(db.query(`select crear_llamado($1, '2027-02-03', 'otro', ' ', $2)`, [c.e, c.admin])).rejects.toThrow();
    await db.query(`select crear_llamado($1, '2027-02-03', 'otro', 'Uso indebido de herramientas', $2)`, [c.e, c.admin]);
    expect(await llamados()).toEqual([expect.objectContaining({ motivo: 'otro', origen: 'admin', estado: 'pendiente', referencia: null })]);
  });

  it('medir de menos propone avance inflado al encargado; medir exacto lo anula', async () => {
    const c = await contexto();
    await db.query(`select asignar_empleado($1, $2, '2027-02-01', 'encargado', null)`, [c.e, c.p]);
    const act = (await db.query<{ id: string }>(`insert into actividades (nombre, unidad) values ('Pintura', 'm2') returning id`)).rows[0].id;
    const pa = (await db.query<{ id: string }>(`insert into proyecto_actividades (proyecto_id, actividad_id) values ($1, $2) returning id`, [c.p, act])).rows[0].id;
    await db.query(`select registrar_avance($1, $2, $3, $4, '2027-02-10', 40, '', '{}', $5::uuid[], '2027-02-10')`, [uuid(9), c.p, c.e, pa, [c.e]]);
    await db.query(`select medir_avance($1, 46, null, $2)`, [uuid(9), c.admin]);
    expect(await llamados()).toEqual([]);
    await db.query(`select medir_avance($1, 34, null, $2)`, [uuid(9), c.admin]);
    await db.query(`select medir_avance($1, 30, null, $2)`, [uuid(9), c.admin]);
    const l = await db.query<{ empleado_id: string; fecha: string; descripcion: string }>(`select empleado_id, fecha::text, descripcion from llamados_atencion`);
    expect(l.rows).toEqual([{ empleado_id: c.e, fecha: '2027-02-10', descripcion: expect.stringContaining('40') }]);
    expect((await llamados())[0]).toMatchObject({ motivo: 'avance_inflado', estado: 'pendiente', referencia: `avance:${uuid(9)}` });
    await db.query(`select medir_avance($1, 40, null, $2)`, [uuid(9), c.admin]);
    expect((await llamados())[0].estado).toBe('anulado');
  });

  const avanceDeObra = async (c: { e: string; p: string }) => {
    await db.query(`update proyectos set nombre = 'Edificio Norte' where id = $1`, [c.p]);
    await db.query(`select asignar_empleado($1, $2, '2027-02-01', 'encargado', null)`, [c.e, c.p]);
    const act = (await db.query<{ id: string }>(`insert into actividades (nombre, unidad) values ('Pintura de muros', 'm2') returning id`)).rows[0].id;
    const pa = (await db.query<{ id: string }>(`insert into proyecto_actividades (proyecto_id, actividad_id, descripcion) values ($1, $2, 'piso 2') returning id`, [c.p, act])).rows[0].id;
    await db.query(`select registrar_avance($1, $2, $3, $4, '2027-02-10', 40.5, '', '{}', $5::uuid[], '2027-02-10')`, [uuid(9), c.p, c.e, pa, [c.e]]);
  };

  it('el avance inflado describe actividad, obra y cantidades con coma decimal; se reabre y actualiza', async () => {
    const c = await contexto();
    await avanceDeObra(c);
    await db.query(`select medir_avance($1, 34, null, $2)`, [uuid(9), c.admin]);
    await db.query(`select medir_avance($1, 40.5, null, $2)`, [uuid(9), c.admin]);
    await db.query(`select medir_avance($1, 30, null, $2)`, [uuid(9), c.admin]);
    const { rows } = await db.query<{ estado: string; descripcion: string }>(`select estado::text, descripcion from llamados_atencion`);
    expect(rows).toEqual([
      {
        estado: 'pendiente',
        descripcion: 'Reportó 40,5 m2 de Pintura de muros (piso 2) en la obra Edificio Norte el 10/02/2027 y se midieron 30 m2: 10,5 m2 de más.',
      },
    ]);
    await db.query(`select medir_avance($1, 45, null, $2)`, [uuid(9), c.admin]);
    expect((await llamados())[0].estado).toBe('anulado');
  });

  it('si el motivo del día cambia, el anterior se retira y aparece el nuevo', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', [{ motivo: 'ausencia', descripcion: 'No vino.' }]);
    await aplicar(c, '2027-02-02', [{ motivo: 'tardanza_grave', descripcion: 'Llegó 07:45.' }]);
    expect((await llamados()).map((l) => [l.motivo, l.estado])).toEqual([
      ['ausencia', 'anulado'],
      ['tardanza_grave', 'pendiente'],
    ]);
  });

  it('admin corrige la descripción de un pendiente y el cierre ya no la reescribe', async () => {
    const c = await contexto();
    await aplicar(c, '2027-02-02', SIN_SALIDA);
    const [l] = await llamados();
    await db.query(`select editar_llamado($1, 'Se fue sin marcar la salida a las 3 p. m.', $2)`, [l.id, c.admin]);
    await aplicar(c, '2027-02-02', [{ motivo: 'sin_salida', descripcion: 'Otra cosa.' }]);
    expect((await db.query(`select descripcion from llamados_atencion`)).rows[0]).toEqual({ descripcion: 'Se fue sin marcar la salida a las 3 p. m.' });
    await db.query(`select emitir_llamado($1, 'llamados/x/memorando.pdf', $2)`, [l.id, c.admin]);
    await expect(db.query(`select editar_llamado($1, 'Cambio', $2)`, [l.id, c.admin])).rejects.toThrow();
  });
});


describe('alertas, vencimiento y retiro (F3c)', () => {
  const contexto = async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    return { admin, e, p };
  };

  const novedad = (c: { e: string; p: string }, fecha: string, tipo: string, origen = 'sistema', estado = 'abierta') =>
    db.query(
      `insert into novedades (id, proyecto_id, fecha, empleado_id, tipo, origen, descripcion, estado) values (gen_random_uuid(), $1, $2, $3, $4, $5, 'x', $6)`,
      [c.p, fecha, c.e, tipo, origen, estado],
    );

  const evaluar = (mes = '2027-02-01') => db.query(`select evaluar_alertas($1::date)`, [mes]);

  const alertas = async () =>
    (await db.query<{ codigo: string; periodo: string; conteo: number; estado: string }>(
      `select r.codigo, a.periodo, a.conteo, a.estado::text from alertas a join alertas_reglas r on r.id = a.regla_id order by r.codigo`,
    )).rows;

  it('crea la alerta al llegar al umbral y actualiza el conteo sin duplicar', async () => {
    const c = await contexto();
    for (const d of ['02', '03', '04', '05']) await novedad(c, `2027-02-${d}`, 'tardanza');
    await novedad(c, '2027-02-06', 'tardanza', 'sistema', 'descartada');
    await novedad(c, '2027-01-30', 'tardanza');
    await evaluar();
    expect(await alertas()).toEqual([]);
    await novedad(c, '2027-02-08', 'tardanza');
    await evaluar();
    await evaluar();
    expect(await alertas()).toEqual([{ codigo: 'tardanzas_mes', periodo: '2027-02', conteo: 5, estado: 'nueva' }]);
    await novedad(c, '2027-02-09', 'tardanza');
    await evaluar();
    expect((await alertas())[0].conteo).toBe(6);
  });

  it('se retira si baja del umbral, vuelve si sube; una atendida no se reabre', async () => {
    const c = await contexto();
    for (const d of ['02', '03', '04']) await novedad(c, `2027-02-${d}`, 'ausencia', 'dispositivo');
    await novedad(c, '2027-02-04', 'ausencia', 'sistema');
    await evaluar();
    expect(await alertas()).toEqual([{ codigo: 'ausencias_mes', periodo: '2027-02', conteo: 3, estado: 'nueva' }]);
    await db.query(`update novedades set estado = 'descartada' where fecha = '2027-02-02'`);
    await evaluar();
    expect((await alertas())[0]).toMatchObject({ conteo: 2, estado: 'retirada' });
    await novedad(c, '2027-02-05', 'ausencia', 'dispositivo');
    await evaluar();
    expect((await alertas())[0]).toMatchObject({ conteo: 3, estado: 'nueva' });
    await db.query(`select atender_alerta((select id from alertas), 'Hablamos con él', $1)`, [c.admin]);
    await db.query(`update novedades set estado = 'descartada' where fecha = '2027-02-03'`);
    await evaluar();
    expect((await alertas())[0]).toMatchObject({ conteo: 2, estado: 'atendida' });
  });

  it('una regla inactiva no crea alertas; el umbral se respeta', async () => {
    const c = await contexto();
    for (const d of ['02', '03', '04']) await novedad(c, `2027-02-${d}`, 'sin_salida');
    await db.query(`update alertas_reglas set activa = false where codigo = 'sin_salida_mes'`);
    await evaluar();
    expect(await alertas()).toEqual([]);
  });

  it('avances con diferencia positiva cuentan para el encargado', async () => {
    const c = await contexto();
    await db.query(`select asignar_empleado($1, $2, '2027-02-01', 'encargado', null)`, [c.e, c.p]);
    const act = (await db.query<{ id: string }>(`insert into actividades (nombre, unidad) values ('Pintura', 'm2') returning id`)).rows[0].id;
    const pa = (await db.query<{ id: string }>(`insert into proyecto_actividades (proyecto_id, actividad_id) values ($1, $2) returning id`, [c.p, act])).rows[0].id;
    const ids = ['00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000103'];
    for (const [i, id] of ids.entries()) {
      await db.query(`select registrar_avance($1, $2, $3, $4, $5, 40, '', '{}', $6::uuid[], $5)`, [id, c.p, c.e, pa, `2027-02-1${i}`, [c.e]]);
    }
    await db.query(`select medir_avance($1, 30, null, $2)`, [ids[0], c.admin]);
    await db.query(`select medir_avance($1, 45, null, $2)`, [ids[1], c.admin]);
    await evaluar();
    expect(await alertas()).toEqual([]);
    await db.query(`select medir_avance($1, 39, null, $2)`, [ids[2], c.admin]);
    await evaluar();
    expect(await alertas()).toEqual([{ codigo: 'avances_diferencia_mes', periodo: '2027-02', conteo: 2, estado: 'nueva' }]);
  });

  it('un llamado emitido cuyo hecho desaparece queda marcado; si vuelve, se desmarca', async () => {
    const c = await contexto();
    const aplicar = (llamados: { motivo: string; descripcion: string }[]) =>
      db.query(`select aplicar_jornadas($1::jsonb)`, [JSON.stringify([{ empleado: c.e, fecha: '2027-02-02', proyecto: c.p, prueba: false, movimientos: [], novedades: [], llamados }])]);
    await aplicar([{ motivo: 'sin_salida', descripcion: 'x' }]);
    const id = (await db.query<{ id: string }>(`select id from llamados_atencion`)).rows[0].id;
    await db.query(`select emitir_llamado($1, 'llamados/x/m.pdf', $2)`, [id, c.admin]);
    await aplicar([]);
    expect((await db.query(`select estado::text, hecho_corregido from llamados_atencion`)).rows[0]).toEqual({ estado: 'emitido', hecho_corregido: true });
    await aplicar([{ motivo: 'sin_salida', descripcion: 'x' }]);
    expect((await db.query(`select hecho_corregido from llamados_atencion`)).rows[0]).toEqual({ hecho_corregido: false });
  });

  const saldo = async (e: string) => Number((await db.query<{ s: string }>(`select coalesce(sum(cantidad), 0)::text as s from puntos_movimientos where empleado_id = $1 and not prueba`, [e])).rows[0].s);

  it('al retirar se liquida el saldo con su valor en pesos, una sola vez', async () => {
    const c = await contexto();
    await db.query(`select ajustar_puntos($1, 1000, 'Saldo', $2)`, [c.e, c.admin]);
    await db.query(`select cambiar_estado_empleado($1, 'retirado', '2027-03-01', 'Renuncia')`, [c.e]);
    const { rows } = await db.query<{ cantidad: number; valor: string }>(`select cantidad, valor_pesos::int::text as valor from puntos_movimientos where tipo = 'liquidacion_retiro'`);
    expect(rows).toEqual([{ cantidad: -1000, valor: String(800 * 150 + 200 * 300) }]);
    expect(await saldo(c.e)).toBe(0);
    await db.query(`select liquidar_puntos($1, $2)`, [c.e, c.admin]);
    expect(await contar(`puntos_movimientos where tipo = 'liquidacion_retiro'`)).toBe(1);
  });

  it('saldo negativo al retiro se cierra en cero sin valor; solo se liquida a un retirado', async () => {
    const c = await contexto();
    await db.query(`select ajustar_puntos($1, -30, 'Resta', $2)`, [c.e, c.admin]);
    await expect(db.query(`select liquidar_puntos($1, $2)`, [c.e, c.admin])).rejects.toThrow();
    await db.query(`select cambiar_estado_empleado($1, 'retirado', '2027-03-01', 'Renuncia')`, [c.e]);
    expect((await db.query(`select cantidad, valor_pesos::int as valor from puntos_movimientos where tipo = 'liquidacion_retiro'`)).rows).toEqual([{ cantidad: 30, valor: 0 }]);
  });

  it('el vencimiento deja todos los saldos reales en cero, una vez por año; la prueba no vence', async () => {
    const c = await contexto();
    const otro = await crearEmpleado('888888');
    await db.query(`select ajustar_puntos($1, 500, 'Saldo', $2)`, [c.e, c.admin]);
    await db.query(`select ajustar_puntos($1, -20, 'Resta', $2)`, [otro, c.admin]);
    await db.query(`select aplicar_jornadas($1::jsonb)`, [
      JSON.stringify([{ empleado: c.e, fecha: '2027-12-20', proyecto: c.p, prueba: true, movimientos: [{ regla: 'puntualidad_diaria', cantidad: 10 }], novedades: [] }]),
    ]);
    await db.query(`select vencer_puntos(2027)`);
    await db.query(`select vencer_puntos(2027)`);
    expect(await saldo(c.e)).toBe(0);
    expect(await saldo(otro)).toBe(0);
    expect((await db.query(`select referencia, valor_pesos::int as valor from puntos_movimientos where tipo = 'vencimiento' and empleado_id = $1`, [c.e])).rows).toEqual([
      { referencia: 'vencimiento:2027', valor: 75000 },
    ]);
    expect(await contar(`puntos_movimientos where tipo = 'vencimiento'`)).toBe(2);
    expect(await contar(`puntos_movimientos where prueba`)).toBe(1);
  });

  it('el vencimiento no toca a los retirados; al liquidar primero vence lo del año anterior', async () => {
    const c = await contexto();
    const anioPasado = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric' }).format(new Date())) - 1;
    await db.query(`select aplicar_jornadas($1::jsonb)`, [
      JSON.stringify([{ empleado: c.e, fecha: `${anioPasado}-12-20`, proyecto: c.p, prueba: false, movimientos: [{ regla: 'puntualidad_diaria', cantidad: 10 }], novedades: [] }]),
    ]);
    await db.query(`select ajustar_puntos($1, 100, 'Bono', $2)`, [c.e, c.admin]);
    await db.query(`select cambiar_estado_empleado($1, 'retirado', '2027-03-01', 'Renuncia')`, [c.e]);
    const movs = async () =>
      (await db.query<{ tipo: string; cantidad: number }>(`select tipo::text, cantidad from puntos_movimientos where tipo in ('vencimiento', 'liquidacion_retiro') order by tipo`)).rows;
    expect(await movs()).toEqual([
      { tipo: 'liquidacion_retiro', cantidad: -100 },
      { tipo: 'vencimiento', cantidad: -10 },
    ]);
    await db.query(`select vencer_puntos($1)`, [anioPasado]);
    await db.query(`select ajustar_puntos($1, 5, 'Corrección', $2)`, [c.e, c.admin]);
    await db.query(`select vencer_puntos($1)`, [anioPasado + 1]);
    expect(await movs()).toHaveLength(2);
  });

  it('una ausencia sin obra (no marcó en ninguna) crea la novedad sin proyecto', async () => {
    const c = await contexto();
    await db.query(`select aplicar_jornadas($1::jsonb)`, [
      JSON.stringify([{ empleado: c.e, fecha: '2027-02-02', proyecto: null, prueba: false, movimientos: [], novedades: [{ tipo: 'ausencia', descripcion: 'No marcó en ninguna obra.' }], llamados: [] }]),
    ]);
    expect((await db.query(`select tipo::text, proyecto_id from novedades`)).rows).toEqual([{ tipo: 'ausencia', proyecto_id: null }]);
  });
});


describe('solicitudes del empleado (F4b)', () => {
  const base = async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    const otro = await crearEmpleado('100777');
    return { admin, e, otro };
  };

  const pedirPermiso = (e: string) =>
    db.query<{ id: string }>(
      `insert into permisos (empleado_id, tipo, fecha_inicio, fecha_fin, motivo, estado, origen) values ($1, 'dias', '2027-02-02', '2027-02-02', 'Cita médica', 'pendiente', 'empleado') returning id`,
      [e],
    );
  const reportarIncapacidad = (e: string) =>
    db.query<{ id: string }>(
      `insert into incapacidades (empleado_id, tipo, fecha_inicio, fecha_fin, entidad) values ($1, 'enfermedad_general', '2027-02-02', '2027-02-04', 'Sura') returning id`,
      [e],
    );

  it('aprobar o rechazar solo una pendiente; rechazar exige comentario', async () => {
    const b = await base();
    const id = (await pedirPermiso(b.e)).rows[0].id;
    await expect(db.query(`select resolver_permiso($1, false, ' ', $2)`, [id, b.admin])).rejects.toThrow();
    await db.query(`select resolver_permiso($1, true, null, $2)`, [id, b.admin]);
    expect((await db.query(`select estado::text, resuelta_por is not null as resuelta from permisos`)).rows[0]).toEqual({ estado: 'aprobada', resuelta: true });
    await expect(db.query(`select resolver_permiso($1, false, 'tarde', $2)`, [id, b.admin])).rejects.toThrow();
  });

  it('incapacidad: fechas válidas, se resuelve igual que un permiso', async () => {
    const b = await base();
    await expect(
      db.query(`insert into incapacidades (empleado_id, tipo, fecha_inicio, fecha_fin, entidad) values ($1, 'licencia', '2027-02-05', '2027-02-04', 'Sura')`, [b.e]),
    ).rejects.toThrow();
    const id = (await reportarIncapacidad(b.e)).rows[0].id;
    await db.query(`select resolver_incapacidad($1, false, 'El soporte no es legible', $2)`, [id, b.admin]);
    expect((await db.query(`select estado::text, comentario_admin from incapacidades`)).rows[0]).toEqual({ estado: 'rechazada', comentario_admin: 'El soporte no es legible' });
  });

  it('el empleado cancela solo sus solicitudes pendientes', async () => {
    const b = await base();
    const permiso = (await pedirPermiso(b.e)).rows[0].id;
    const incapacidad = (await reportarIncapacidad(b.e)).rows[0].id;
    await expect(db.query(`select cancelar_solicitud('permiso', $1, $2)`, [permiso, b.otro])).rejects.toThrow();
    await db.query(`select cancelar_solicitud('permiso', $1, $2)`, [permiso, b.e]);
    await db.query(`select resolver_incapacidad($1, true, null, $2)`, [incapacidad, b.admin]);
    await expect(db.query(`select cancelar_solicitud('incapacidad', $1, $2)`, [incapacidad, b.e])).rejects.toThrow();
    expect((await db.query(`select estado::text from permisos`)).rows[0]).toEqual({ estado: 'cancelada' });
  });
});

describe('anular solicitudes aprobadas (revisión F4b)', () => {
  it('admin anula una incapacidad o un permiso aprobados con comentario; queda registrado quién', async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    const inc = (await db.query<{ id: string }>(`insert into incapacidades (empleado_id, tipo, fecha_inicio, fecha_fin, entidad) values ($1, 'licencia', '2027-02-02', '2027-02-03', 'Sura') returning id`, [e])).rows[0].id;
    await expect(db.query(`select anular_solicitud('incapacidad', $1, 'Error', $2)`, [inc, admin])).rejects.toThrow();
    await db.query(`select resolver_incapacidad($1, true, null, $2)`, [inc, admin]);
    await expect(db.query(`select anular_solicitud('incapacidad', $1, ' ', $2)`, [inc, admin])).rejects.toThrow();
    await db.query(`select anular_solicitud('incapacidad', $1, 'El soporte era de otra persona', $2)`, [inc, admin]);
    expect((await db.query(`select estado::text, comentario_admin, resuelta_por = $1 as por_admin from incapacidades`, [admin])).rows[0]).toEqual({
      estado: 'cancelada',
      comentario_admin: 'El soporte era de otra persona',
      por_admin: true,
    });
  });
});

describe('nómina: periodos y liquidaciones (V2a)', () => {
  const base = async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    return { admin, e, p };
  };
  const abrir = (inicio: string, admin: string) => db.query<{ id: string }>(`select abrir_periodo($1, $2) as id`, [inicio, admin]);
  const guardar = (periodo: string, e: string, lineas: unknown[]) =>
    db.query(`select guardar_liquidacion($1, $2, $3::jsonb, $4::jsonb)`, [periodo, e, JSON.stringify({ tipo_pago: 'dia', tipo_contrato: 'obra_labor', avisos: [] }), JSON.stringify(lineas)]);
  const linea = (clase: string, concepto: string, cantidad: number, valor: number) => ({ clase, concepto, detalle: concepto, unidad: 'DIA', cantidad, valor_unitario: valor });

  it('un periodo empieza en lunes, dura 14 días y no se solapa', async () => {
    const b = await base();
    await expect(abrir('2027-02-02', b.admin)).rejects.toThrow();
    await abrir('2027-02-01', b.admin);
    expect((await db.query(`select fin::text, estado::text from nomina_periodos`)).rows[0]).toEqual({ fin: '2027-02-14', estado: 'abierto' });
    await expect(abrir('2027-02-08', b.admin)).rejects.toThrow();
    await abrir('2027-02-15', b.admin);
  });

  it('guardar reemplaza las líneas automáticas, conserva las manuales y los totales cuadran', async () => {
    const b = await base();
    const periodo = (await abrir('2027-02-01', b.admin)).rows[0].id;
    await guardar(periodo, b.e, [linea('devengo', 'basico', 10, 80000), linea('deduccion', 'seguridad_social', 1, 50000)]);
    const liq = (await db.query<{ id: string }>(`select id from nomina_liquidaciones`)).rows[0].id;
    await db.query(`select agregar_linea_manual($1, 'devengo', 'otro', 'Bono de cumpleaños', 'UND', 1, 30000, $2)`, [liq, b.admin]);
    await guardar(periodo, b.e, [linea('devengo', 'basico', 11, 80000), linea('deduccion', 'seguridad_social', 1, 50000)]);
    expect((await db.query(`select devengado::int, deducciones::int, neto::int from nomina_liquidaciones`)).rows[0]).toEqual({ devengado: 910000, deducciones: 50000, neto: 860000 });
    expect(await contar(`nomina_lineas`)).toBe(3);
    expect((await db.query(`select neto::int, personas from nomina_periodos`)).rows[0]).toEqual({ neto: 860000, personas: 1 });
  });

  it('una colilla aprobada no la toca el recálculo ni acepta líneas; desaprobar la devuelve a borrador', async () => {
    const b = await base();
    const periodo = (await abrir('2027-02-01', b.admin)).rows[0].id;
    await guardar(periodo, b.e, [linea('devengo', 'basico', 10, 80000)]);
    const liq = (await db.query<{ id: string }>(`select id from nomina_liquidaciones`)).rows[0].id;
    await db.query(`select aprobar_liquidacion($1, $2)`, [liq, b.admin]);
    await guardar(periodo, b.e, [linea('devengo', 'basico', 12, 80000)]);
    expect((await db.query(`select devengado::int, estado::text from nomina_liquidaciones`)).rows[0]).toEqual({ devengado: 800000, estado: 'aprobada' });
    await expect(db.query(`select agregar_linea_manual($1, 'devengo', 'otro', 'x', 'UND', 1, 1000, $2)`, [liq, b.admin])).rejects.toThrow();
    await db.query(`select desaprobar_liquidacion($1)`, [liq]);
    await guardar(periodo, b.e, [linea('devengo', 'basico', 12, 80000)]);
    expect((await db.query(`select devengado::int, estado::text from nomina_liquidaciones`)).rows[0]).toEqual({ devengado: 960000, estado: 'borrador' });
  });

  it('solo se borran líneas manuales de un borrador', async () => {
    const b = await base();
    const periodo = (await abrir('2027-02-01', b.admin)).rows[0].id;
    await guardar(periodo, b.e, [linea('devengo', 'basico', 10, 80000)]);
    const liq = (await db.query<{ id: string }>(`select id from nomina_liquidaciones`)).rows[0].id;
    const auto = (await db.query<{ id: string }>(`select id from nomina_lineas where origen = 'auto'`)).rows[0].id;
    await expect(db.query(`select borrar_linea_manual($1)`, [auto])).rejects.toThrow();
    const manual = (await db.query<{ id: string }>(`select agregar_linea_manual($1, 'deduccion', 'otro_descuento', 'Aseo', 'UND', 1, 20000, $2) as id`, [liq, b.admin])).rows[0].id;
    await db.query(`select borrar_linea_manual($1)`, [manual]);
    expect((await db.query(`select deducciones::int from nomina_liquidaciones`)).rows[0]).toEqual({ deducciones: 0 });
  });

  it('limpiar quita las líneas automáticas viejas de quien ya no tiene cálculo y conserva las manuales', async () => {
    const b = await base();
    const otro = await crearEmpleado('2002');
    const periodo = (await abrir('2027-02-01', b.admin)).rows[0].id;
    await guardar(periodo, b.e, [linea('devengo', 'basico', 10, 80000)]);
    await guardar(periodo, otro, [linea('devengo', 'basico', 5, 80000)]);
    const liq = (await db.query<{ id: string }>(`select id from nomina_liquidaciones where empleado_id = $1`, [b.e])).rows[0].id;
    await db.query(`update nomina_liquidaciones set avisos = '["viejo"]' where id = $1`, [liq]);
    await db.query(`select agregar_linea_manual($1, 'devengo', 'otro', 'Bono', 'UND', 1, 30000, $2)`, [liq, b.admin]);
    // En el recálculo ninguno de los dos tiene cálculo.
    await db.query(`select limpiar_liquidaciones_vacias($1, $2::uuid[])`, [periodo, []]);
    expect((await db.query(`select empleado_id, devengado::int, avisos from nomina_liquidaciones`)).rows).toEqual([{ empleado_id: b.e, devengado: 30000, avisos: [] }]);
    expect((await db.query(`select neto::int, personas from nomina_periodos`)).rows[0]).toEqual({ neto: 30000, personas: 1 });
  });

  it('una línea manual exige un concepto de su clase y redondea la cantidad a 3 decimales', async () => {
    const b = await base();
    const periodo = (await abrir('2027-02-01', b.admin)).rows[0].id;
    await guardar(periodo, b.e, [linea('devengo', 'basico', 10, 80000)]);
    const liq = (await db.query<{ id: string }>(`select id from nomina_liquidaciones`)).rows[0].id;
    await expect(db.query(`select agregar_linea_manual($1, 'devengo', 'prestamo', 'x', 'UND', 1, 1000, $2)`, [liq, b.admin])).rejects.toThrow(/concepto/);
    await expect(db.query(`select agregar_linea_manual($1, 'devengo', 'no_existe', 'x', 'UND', 1, 1000, $2)`, [liq, b.admin])).rejects.toThrow(/concepto/);
    await db.query(`select agregar_linea_manual($1, 'devengo', 'hora_extra', 'Extra', 'HR', 0.3333, 15000, $2)`, [liq, b.admin]);
    expect((await db.query(`select cantidad::text, total::int from nomina_lineas where origen = 'manual'`)).rows[0]).toEqual({ cantidad: '0.333', total: 4995 });
  });

  it('no se aprueba una colilla con neto negativo', async () => {
    const b = await base();
    const periodo = (await abrir('2027-02-01', b.admin)).rows[0].id;
    await guardar(periodo, b.e, [linea('devengo', 'basico', 1, 80000), linea('deduccion', 'arriendo', 1, 500000)]);
    const liq = (await db.query<{ id: string }>(`select id from nomina_liquidaciones`)).rows[0].id;
    await expect(db.query(`select aprobar_liquidacion($1, $2)`, [liq, b.admin])).rejects.toThrow(/negativo/);
  });
});

describe('préstamos, caspete y retenidos (V2b)', () => {
  const base = async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    const periodo = (await db.query<{ id: string }>(`select abrir_periodo('2027-02-01', $1) as id`, [admin])).rows[0].id;
    return { admin, e, p, periodo };
  };
  const prestamo = async (e: string, monto: number, estado = 'activo') =>
    (await db.query<{ id: string }>(`insert into prestamos (empleado_id, tipo, monto, cobrar_desde, motivo, estado) values ($1, 'prestamo', $2, '2027-02-01', 'x', $3) returning id`, [e, monto, estado])).rows[0].id;
  const guardar = (periodo: string, e: string, lineas: unknown[]) =>
    db.query(`select guardar_liquidacion($1, $2, $3::jsonb, $4::jsonb)`, [periodo, e, JSON.stringify({ tipo_pago: 'dia', tipo_contrato: 'obra_labor', avisos: [] }), JSON.stringify(lineas)]);
  const linea = (clase: string, concepto: string, valor: number, extra: Record<string, unknown> = {}) => ({ clase, concepto, detalle: concepto, unidad: 'UND', cantidad: 1, valor_unitario: valor, ...extra });
  const saldo = async (id: string) => (await db.query<{ s: number }>(`select saldo_prestamo($1)::int as s`, [id])).rows[0].s;
  const liqDe = async (e: string) => (await db.query<{ id: string }>(`select id from nomina_liquidaciones where empleado_id = $1`, [e])).rows[0].id;

  it('el saldo resta lo descontado en colillas y los abonos aparte; el abono no pasa del saldo', async () => {
    const b = await base();
    const id = await prestamo(b.e, 500000);
    await guardar(b.periodo, b.e, [linea('devengo', 'basico', 800000), linea('deduccion', 'prestamo', 200000, { referencia: `prestamo:${id}` })]);
    expect(await saldo(id)).toBe(300000);
    await db.query(`select abonar_prestamo($1, 'pago', 100000, '2027-02-05', 'Pagó en efectivo', $2)`, [id, b.admin]);
    expect(await saldo(id)).toBe(200000);
    await expect(db.query(`select abonar_prestamo($1, 'condonacion', 200001, '2027-02-05', 'x', $2)`, [id, b.admin])).rejects.toThrow(/saldo/);
    await expect(db.query(`select abonar_prestamo($1, 'condonacion', 1000, '2027-02-05', ' ', $2)`, [id, b.admin])).rejects.toThrow(/motivo/);
  });

  it('un préstamo se anula solo si no se ha descontado en una colilla aprobada ni tiene abonos', async () => {
    const b = await base();
    const id = await prestamo(b.e, 500000);
    await guardar(b.periodo, b.e, [linea('devengo', 'basico', 800000), linea('deduccion', 'prestamo', 500000, { referencia: `prestamo:${id}` })]);
    await db.query(`select aprobar_liquidacion($1, $2)`, [await liqDe(b.e), b.admin]);
    await expect(db.query(`select anular_prestamo($1, 'error', $2)`, [id, b.admin])).rejects.toThrow(/condona/);
    const otro = await prestamo(b.e, 100000);
    await db.query(`select anular_prestamo($1, 'Se creó dos veces', $2)`, [otro, b.admin]);
    expect((await db.query(`select estado::text from prestamos where id = $1`, [otro])).rows[0]).toEqual({ estado: 'anulado' });
  });

  it('los adelantos de Somos respetan las reglas configurables', async () => {
    const b = await base();
    const pedir = (monto: number) => db.query<{ id: string }>(`select pedir_adelanto($1, $2, 'Mercado', '2027-02-03') as id`, [b.e, monto]);
    await db.query(`update parametros set valor = '{"habilitados": false}' where clave = 'adelantos'`);
    await expect(pedir(100000)).rejects.toThrow(/habilitados/);
    await db.query(`update parametros set valor = '{"habilitados": true, "maximo": 200000, "max_activos": 1}' where clave = 'adelantos'`);
    await expect(pedir(300000)).rejects.toThrow(/máximo/);
    const id = (await pedir(150000)).rows[0].id;
    await expect(pedir(50000)).rejects.toThrow(/revisión o por descontar/);
    await expect(db.query(`select resolver_adelanto($1, false, '', '2027-02-04', $2)`, [id, b.admin])).rejects.toThrow(/rechaza/);
    await db.query(`select resolver_adelanto($1, true, null, '2027-02-04', $2)`, [id, b.admin]);
    expect((await db.query(`select estado::text, cobrar_desde::text from prestamos where id = $1`, [id])).rows[0]).toEqual({ estado: 'activo', cobrar_desde: '2027-02-04' });
    // Con saldo pendiente sigue contando; descontado del todo, libera el cupo.
    await expect(pedir(50000)).rejects.toThrow(/por descontar/);
    await guardar(b.periodo, b.e, [linea('devengo', 'basico', 800000), linea('deduccion', 'prestamo', 150000, { referencia: `prestamo:${id}` })]);
    const nuevo = (await pedir(50000)).rows[0].id;
    await db.query(`select cancelar_adelanto($1, $2)`, [nuevo, b.e]);
    await expect(db.query(`select cancelar_adelanto($1, $2)`, [nuevo, b.e])).rejects.toThrow(/revisión/);
  });

  it('el caspete se carga y se borra solo con la colilla en borrador', async () => {
    const b = await base();
    const filas = (monto: number) => JSON.stringify([{ empleado_id: b.e, monto, detalle: '' }]);
    expect((await db.query<{ n: number }>(`select cargar_caspete($1, $2::jsonb, $3) as n`, [b.periodo, filas(35000), b.admin])).rows[0].n).toBe(1);
    expect((await db.query(`select detalle from caspete_cargos`)).rows[0]).toEqual({ detalle: 'Caspete' });
    await guardar(b.periodo, b.e, [linea('devengo', 'basico', 800000)]);
    await db.query(`select aprobar_liquidacion($1, $2)`, [await liqDe(b.e), b.admin]);
    await expect(db.query(`select cargar_caspete($1, $2::jsonb, $3)`, [b.periodo, filas(1000), b.admin])).rejects.toThrow(/borrador la colilla de Luis Gómez/);
    const cargo = (await db.query<{ id: string }>(`select id from caspete_cargos`)).rows[0].id;
    await expect(db.query(`select borrar_caspete($1)`, [cargo])).rejects.toThrow(/borrador/);
    await db.query(`select desaprobar_liquidacion($1)`, [await liqDe(b.e)]);
    expect((await db.query(`select borrar_caspete($1) as e`, [cargo])).rows[0]).toEqual({ e: b.e });
    expect(await contar(`caspete_cargos`)).toBe(0);
  });

  it('el saldo retenido suma colillas y saldo inicial; la devolución no pasa del saldo de esa obra', async () => {
    const b = await base();
    await guardar(b.periodo, b.e, [linea('devengo', 'destajo', 1000000, { proyecto_id: b.p }), linea('deduccion', 'retenido', 50000, { proyecto_id: b.p })]);
    await db.query(`insert into retenidos_movimientos (empleado_id, tipo, monto) values ($1, 'saldo_inicial', 20000)`, [b.e]);
    const saldos = async () => (await db.query(`select proyecto_id, saldo::int from retenidos_saldos order by proyecto_id nulls last`)).rows;
    expect(await saldos()).toEqual([{ proyecto_id: b.p, saldo: 50000 }, { proyecto_id: null, saldo: 20000 }]);
    const devolver = (proyecto: string | null, monto: number) => db.query<{ id: string }>(`select programar_devolucion($1, $2, $3, $4, 'Fin de obra', $5) as id`, [b.e, proyecto, b.periodo, monto, b.admin]);
    await expect(devolver(b.p, 50001)).rejects.toThrow(/saldo/);
    await expect(devolver(null, 30000)).rejects.toThrow(/saldo/);
    const id = (await devolver(b.p, 50000)).rows[0].id;
    expect(await saldos()).toEqual([{ proyecto_id: b.p, saldo: 0 }, { proyecto_id: null, saldo: 20000 }]);
    expect((await db.query(`select borrar_devolucion($1) as e`, [id])).rows[0]).toEqual({ e: b.e });
    expect(await saldos()).toEqual([{ proyecto_id: b.p, saldo: 50000 }, { proyecto_id: null, saldo: 20000 }]);
  });
});

describe('cierre de la nómina (V2c)', () => {
  const base = async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    const p = (await db.query<{ id: string }>(`insert into proyectos (nombre, tipo) values ('A', 'residencial') returning id`)).rows[0].id;
    const periodo = (await db.query<{ id: string }>(`select abrir_periodo('2027-02-01', $1) as id`, [admin])).rows[0].id;
    return { admin, e, p, periodo };
  };
  const guardar = (periodo: string, e: string, lineas: unknown[]) =>
    db.query(`select guardar_liquidacion($1, $2, $3::jsonb, $4::jsonb)`, [periodo, e, JSON.stringify({ tipo_pago: 'destajo', tipo_contrato: null, avisos: [] }), JSON.stringify(lineas)]);
  const linea = (concepto: string, valor: number, referencia?: string) => ({ clase: 'devengo', concepto, detalle: concepto, unidad: 'UND', cantidad: 1, valor_unitario: valor, referencia });
  const cerrar = (b: { periodo: string; admin: string }) => db.query<{ n: number }>(`select cerrar_periodo($1, $2) as n`, [b.periodo, b.admin]);
  const avance = async (b: { e: string; p: string }) => {
    const act = (await db.query<{ id: string }>(`insert into actividades (nombre, unidad) values ('Pintura', 'm2') returning id`)).rows[0].id;
    const pa = (await db.query<{ id: string }>(`insert into proyecto_actividades (proyecto_id, actividad_id) values ($1, $2) returning id`, [b.p, act])).rows[0].id;
    return (
      await db.query<{ id: string }>(
        `insert into avances (id, proyecto_actividad_id, fecha, cantidad_reportada, reportado_por, cantidad_medida, valor_unitario, estado) values (gen_random_uuid(), $1, '2027-02-03', 10, $2, 10, 5000, 'medido') returning id`,
        [pa, b.e],
      )
    ).rows[0].id;
  };

  it('no cierra sin colillas, con borradores o con neto negativo', async () => {
    const b = await base();
    await expect(cerrar(b)).rejects.toThrow(/no tiene colillas/);
    await guardar(b.periodo, b.e, [linea('basico', 80000)]);
    await expect(cerrar(b)).rejects.toThrow(/Faltan 1 colillas/);
  });

  it('cierra: colillas cerradas con la cuenta del momento, avances liquidados y nada más se edita', async () => {
    const b = await base();
    await db.query(`insert into cuentas_pago (empleado_id, banco, tipo_cuenta, numero) values ($1, 'nequi', 'deposito', '3001234567')`, [b.e]);
    const av = await avance(b);
    await guardar(b.periodo, b.e, [linea('destajo', 50000, `avance:${av}`)]);
    const liq = (await db.query<{ id: string }>(`select id from nomina_liquidaciones`)).rows[0].id;
    await db.query(`select aprobar_liquidacion($1, $2)`, [liq, b.admin]);
    expect((await cerrar(b)).rows[0].n).toBe(1);
    expect((await db.query(`select estado::text, pago_banco::text, pago_numero from nomina_liquidaciones`)).rows[0]).toEqual({ estado: 'cerrada', pago_banco: 'nequi', pago_numero: '3001234567' });
    expect((await db.query(`select estado::text, neto::int from nomina_periodos`)).rows[0]).toEqual({ estado: 'cerrado', neto: 50000 });
    expect((await db.query(`select estado::text from avances where id = $1`, [av])).rows[0]).toEqual({ estado: 'liquidado' });
    await expect(db.query(`select desaprobar_liquidacion($1)`, [liq])).rejects.toThrow();
    await expect(db.query(`select agregar_linea_manual($1, 'devengo', 'otro', 'x', 'UND', 1, 1000, $2)`, [liq, b.admin])).rejects.toThrow();
    await expect(guardar(b.periodo, b.e, [linea('basico', 1)])).rejects.toThrow(/no está abierto/);
    await expect(cerrar(b)).rejects.toThrow(/abierto/);
  });

  it('marcar pagado solo después de cerrar', async () => {
    const b = await base();
    await expect(db.query(`select marcar_pagado($1)`, [b.periodo])).rejects.toThrow(/cerrado/);
    await guardar(b.periodo, b.e, [linea('basico', 80000)]);
    await db.query(`select aprobar_liquidacion((select id from nomina_liquidaciones), $1)`, [b.admin]);
    await cerrar(b);
    await db.query(`select marcar_pagado($1)`, [b.periodo]);
    expect((await db.query(`select estado::text, pagado_en is not null as pagado from nomina_periodos`)).rows[0]).toEqual({ estado: 'pagado', pagado: true });
  });
});

describe('canje de puntos (V2d)', () => {
  const base = async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    await db.query(`select ajustar_puntos($1, 1000, 'Saldo', $2)`, [e, admin]);
    return { admin, e };
  };
  const reglas = (r: Record<string, unknown>) =>
    db.query(`update parametros set valor = $1::jsonb where clave = 'canjes'`, [JSON.stringify({ habilitados: true, ventanas: [{ desde: '03-18', hasta: '03-31' }], libre_en_tope: true, minimo: null, ...r })]);
  const pedir = (e: string, hoy: string) => db.query<{ id: string }>(`select solicitar_canje($1, $2) as id`, [e, hoy]);
  const saldo = async (e: string) => Number((await db.query<{ s: string }>(`select coalesce(sum(cantidad), 0)::text as s from puntos_movimientos where empleado_id = $1 and not prueba`, [e])).rows[0].s);

  it('respeta las reglas: habilitados, ventana, mínimo y tope', async () => {
    const b = await base();
    await expect(pedir(b.e, '2027-03-20')).rejects.toThrow(/habilitados/);
    await reglas({});
    await expect(pedir(b.e, '2027-04-02')).rejects.toThrow(/ventana/);
    await reglas({ minimo: 1200 });
    await expect(pedir(b.e, '2027-03-20')).rejects.toThrow(/al menos 1200/);
    // Con el saldo en el tope se canjea fuera de ventana.
    await reglas({});
    await db.query(`select ajustar_puntos($1, 1400, 'Más', $2)`, [b.e, b.admin]);
    expect((await pedir(b.e, '2027-04-02')).rows[0].id).toBeTruthy();
    await reglas({ libre_en_tope: false });
    const otro = await crearEmpleado('2');
    await db.query(`select ajustar_puntos($1, 2400, 'Tope', $2)`, [otro, b.admin]);
    await expect(pedir(otro, '2027-04-02')).rejects.toThrow(/ventana/);
  });

  it('pedir reserva todo el saldo con su valor; rechazar o cancelar lo devuelve', async () => {
    const b = await base();
    await reglas({});
    const id = (await pedir(b.e, '2027-03-20')).rows[0].id;
    expect(await saldo(b.e)).toBe(0);
    expect((await db.query(`select puntos, valor::int as valor, estado::text from canjes where id = $1`, [id])).rows[0]).toEqual({ puntos: 1000, valor: 800 * 150 + 200 * 300, estado: 'solicitado' });
    await db.query(`select ajustar_puntos($1, 50, 'Nuevo', $2)`, [b.e, b.admin]);
    await expect(pedir(b.e, '2027-03-21')).rejects.toThrow(/en revisión/);
    await expect(db.query(`select resolver_canje($1, false, ' ', $2)`, [id, b.admin])).rejects.toThrow(/rechaza/);
    await db.query(`select resolver_canje($1, false, 'Sin presupuesto', $2)`, [id, b.admin]);
    expect(await saldo(b.e)).toBe(1050);
    await expect(db.query(`select resolver_canje($1, true, null, $2)`, [id, b.admin])).rejects.toThrow(/resuelto/);

    const otro = (await pedir(b.e, '2027-03-22')).rows[0].id;
    await expect(db.query(`select cancelar_canje($1, $2)`, [otro, await crearEmpleado('3')])).rejects.toThrow(/tuyo/);
    await db.query(`select cancelar_canje($1, $2)`, [otro, b.e]);
    expect(await saldo(b.e)).toBe(1050);
    expect(await contar(`puntos_movimientos where tipo = 'canje' and anulado_por is null`)).toBe(0);
  });

  it('aprobado es definitivo y un retirado no canjea', async () => {
    const b = await base();
    await reglas({});
    const id = (await pedir(b.e, '2027-03-20')).rows[0].id;
    await db.query(`select resolver_canje($1, true, null, $2)`, [id, b.admin]);
    expect(await saldo(b.e)).toBe(0);
    await expect(db.query(`select cancelar_canje($1, $2)`, [id, b.e])).rejects.toThrow();
    const r = await crearEmpleado('4');
    await db.query(`select ajustar_puntos($1, 100, 'x', $2)`, [r, b.admin]);
    await db.query(`select cambiar_estado_empleado($1, 'retirado', '2027-03-01', 'Renuncia')`, [r]);
    await expect(pedir(r, '2027-03-20')).rejects.toThrow(/activo/);
  });

  it('la liquidación de puntos es un concepto de nómina', async () => {
    expect((await db.query(`select clase::text from nomina_conceptos where codigo = 'liquidacion_puntos'`)).rows[0]).toEqual({ clase: 'devengo' });
  });
});

describe('préstamos desde Somos con tope por porcentaje', () => {
  const base = async () => {
    const admin = await crearAdmin();
    const e = await crearEmpleado();
    await db.query(`insert into tarifas (empleado_id, vigente_desde, diaria) values ($1, '2027-01-01', 95000)`, [e]);
    await db.query(`update parametros set valor = '{"habilitados": true, "maximo": null, "max_activos": 2, "porcentaje": 18, "dias_catorcena": 12}' where clave = 'adelantos'`);
    return { admin, e };
  };
  const cupo = async (e: string) => Number((await db.query<{ c: string }>(`select cupo_prestamo($1, '2027-02-03')::text as c`, [e])).rows[0].c);
  const pedir = (e: string, monto: number) => db.query<{ id: string }>(`select pedir_adelanto($1, $2, 'Mercado', '2027-02-03') as id`, [e, monto]);

  it('el cupo es el % del salario base de la catorcena menos lo que debe o tiene pedido', async () => {
    const b = await base();
    // 95.000 × 12 días × 18 % = 205.200
    expect(await cupo(b.e)).toBe(205200);
    await expect(pedir(b.e, 205201)).rejects.toThrow(/hasta \$205\.200/);
    await pedir(b.e, 100000);
    expect(await cupo(b.e)).toBe(105200);
    // Un préstamo de admin con saldo también cuenta; un arriendo no.
    await db.query(`insert into prestamos (empleado_id, tipo, monto, cobrar_desde, motivo, estado) values ($1, 'prestamo', 5200, '2027-02-01', 'x', 'activo'), ($1, 'arriendo', 400000, '2027-02-01', 'y', 'activo')`, [b.e]);
    expect(await cupo(b.e)).toBe(100000);
  });

  it('sin tarifa diaria no se puede pedir con tope por porcentaje; sin porcentaje no hay cupo', async () => {
    const b = await base();
    const otro = await crearEmpleado('2');
    await expect(pedir(otro, 1000)).rejects.toThrow(/salario base/);
    await db.query(`update parametros set valor = valor - 'porcentaje' where clave = 'adelantos'`);
    expect((await pedir(otro, 1000)).rows[0].id).toBeTruthy();
    expect(await cupo(b.e)).toBe(0);
  });

  it('el 18 % y los días por defecto quedan sembrados y habilitados para todos', async () => {
    const { rows } = await db.query<{ v: { habilitados: boolean; porcentaje: number; dias_catorcena: number } }>(`select valor as v from parametros where clave = 'adelantos'`);
    expect([rows[0].v.habilitados, rows[0].v.porcentaje, rows[0].v.dias_catorcena]).toEqual([true, 18, 12]);
  });
});
