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

  it('anon y authenticated no pueden leer tablas ni ejecutar funciones', async () => {
    for (const rol of ['anon', 'authenticated']) {
      const { rows } = await db.query<{ tabla: boolean; funcion: boolean }>(
        `select has_table_privilege($1, 'empleados', 'select') as tabla,
                has_function_privilege($1, 'reservar_intento_pin(uuid,timestamptz)', 'execute') as funcion`,
        [rol],
      );
      expect(rows[0]).toEqual({ tabla: false, funcion: false });
    }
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
