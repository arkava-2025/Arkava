import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { crearBdPrueba } from '@/test/pglite';
import { esBorrador, SECCIONES_AUTORIZACION_DATOS, VERSION_AUTORIZACION_DATOS } from '@/lib/legal/autorizacion-datos';
import { fechaHoraBogota } from '@/lib/legal/fecha';

describe('texto de la autorización de datos', () => {
  it('tiene versión corta (cabe en la columna) y secciones con contenido', () => {
    expect(VERSION_AUTORIZACION_DATOS.length).toBeGreaterThan(0);
    expect(VERSION_AUTORIZACION_DATOS.length).toBeLessThanOrEqual(60);
    for (const s of SECCIONES_AUTORIZACION_DATOS) expect((s.parrafos?.length ?? 0) + (s.lista?.length ?? 0)).toBeGreaterThan(0);
  });

  it('reconoce los borradores', () => {
    expect(esBorrador('borrador-2026-12-27')).toBe(true);
    expect(esBorrador('2027-01-15')).toBe(false);
  });

  it('muestra la fecha de aceptación en hora de Bogotá', () => {
    // 02:30 UTC del 28 = 21:30 del 27 en Bogotá.
    expect(fechaHoraBogota('2026-12-28T02:30:00Z')).toMatch(/^27 dic 2026, 9:30/);
  });
});

describe('tabla consentimientos', () => {
  let db: PGlite;
  let empleado: string;

  beforeEach(async () => {
    db = await crearBdPrueba();
    const { rows } = await db.query<{ id: string }>(`insert into empleados (documento, nombres, apellidos) values ('1036123456', 'Luis', 'Gómez') returning id`);
    empleado = rows[0].id;
  });

  afterEach(async () => {
    await db.close();
  });

  const aceptar = (version: string) =>
    db.query(
      `insert into consentimientos (empleado_id, tipo, version_politica, ip, agente)
       values ($1, 'datos_personales', $2, '1.2.3.4', 'prueba')
       on conflict (empleado_id, tipo, version_politica) do nothing`,
      [empleado, version],
    );

  it('guarda una sola aceptación por versión y una nueva al cambiar de versión', async () => {
    await aceptar('v1');
    await aceptar('v1');
    await aceptar('v2');
    const { rows } = await db.query<{ version_politica: string }>('select version_politica from consentimientos where empleado_id = $1 order by version_politica', [empleado]);
    expect(rows.map((r) => r.version_politica)).toEqual(['v1', 'v2']);
  });

  it('rechaza una versión vacía', async () => {
    await expect(aceptar('')).rejects.toThrow();
  });
});
