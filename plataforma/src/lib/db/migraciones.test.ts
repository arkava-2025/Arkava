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

const intentoAdmin = async (id: string, ok: boolean, ahora: Date) => {
  const { rows } = await db.query<{ r: Date | null }>(
    'select registrar_intento_admin($1, $2, $3) as r',
    [id, ok, ahora],
  );
  return rows[0].r;
};

const intentoPin = async (id: string, ok: boolean, ahora: Date) => {
  const { rows } = await db.query<{ r: string | null }>(
    'select registrar_intento_pin($1, $2, $3)::text as r',
    [id, ok, ahora],
  );
  return rows[0].r;
};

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
                has_function_privilege($1, 'registrar_intento_pin(uuid,boolean,timestamptz)', 'execute') as funcion`,
        [rol],
      );
      expect(rows[0]).toEqual({ tabla: false, funcion: false });
    }
  });

  it('service_role puede leer tablas y ejecutar funciones', async () => {
    const { rows } = await db.query<{ tabla: boolean; funcion: boolean }>(
      `select has_table_privilege('service_role', 'empleados', 'select') as tabla,
              has_function_privilege('service_role', 'registrar_intento_pin(uuid,boolean,timestamptz)', 'execute') as funcion`,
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

describe('registrar_intento_admin', () => {
  it('5 fallos bloquean 15 minutos', async () => {
    const id = await crearAdmin();
    for (let i = 0; i < 4; i += 1) expect(await intentoAdmin(id, false, T0)).toBeNull();
    expect(await intentoAdmin(id, false, T0)).toEqual(masMinutos(T0, 15));
  });
});

describe('registrar_intento_pin', () => {
  it('un acierto reinicia el contador de 15 minutos', async () => {
    const id = await crearEmpleado();
    for (let i = 0; i < 4; i += 1) await intentoPin(id, false, T0);
    await intentoPin(id, true, T0);
    for (let i = 0; i < 4; i += 1) expect(await intentoPin(id, false, T0)).toBeNull();
  });

  it('10 fallos en el mismo día bloquean indefinidamente', async () => {
    const id = await crearEmpleado();
    let resultado: string | null = null;
    // 12:00Z = 7:00 en Bogotá; 10 fallos cada 20 min quedan dentro del mismo día.
    for (let i = 0; i < 10; i += 1) resultado = await intentoPin(id, false, masMinutos(T0, i * 20));
    expect(resultado).toBe('infinity');
  });

  it('el conteo diario se reinicia a medianoche de Bogotá', async () => {
    const id = await crearEmpleado();
    const nochePrevia = new Date('2027-02-02T04:00:00Z'); // 23:00 del 1 de feb en Bogotá
    for (let i = 0; i < 9; i += 1) await intentoPin(id, false, nochePrevia);
    await db.query('update empleados set pin_bloqueado_hasta = null, pin_intentos_fallidos = 0 where id = $1', [id]);
    const madrugada = new Date('2027-02-02T05:30:00Z'); // 00:30 del 2 de feb en Bogotá
    expect(await intentoPin(id, false, madrugada)).not.toBe('infinity');
  });
});

describe('límite por IP', () => {
  it('20 fallos en 15 minutos bloquean y la ventana vence', async () => {
    for (let i = 0; i < 20; i += 1) await db.query('select registrar_fallo_ip($1, $2)', ['1.2.3.4', T0]);
    const permitida = async (ahora: Date) =>
      (await db.query<{ ok: boolean }>('select ip_permitida($1, $2) as ok', ['1.2.3.4', ahora])).rows[0].ok;
    expect(await permitida(T0)).toBe(false);
    expect(await permitida(masMinutos(T0, 16))).toBe(true);
  });
});
