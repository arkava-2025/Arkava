import { describe, expect, it } from 'vitest';
import type { Celda, FilaSemana } from './semana';
import { destajoPorObra, diasDelMes, mesVecino, resumenMes } from './tablero';

const c = (fecha: string, estado: Celda['estado'], extra: Partial<Celda> = {}): Celda => ({
  fecha,
  estado,
  sinSalida: false,
  ...(['a_tiempo', 'tarde', 'muy_tarde', 'revision'].includes(estado) ? { entrada: '07:00', obra: 'Norte' } : {}),
  ...extra,
});
const fila = (id: string, celdas: Celda[]): FilaSemana => ({ empleado_id: id, nombre: `Persona ${id}`, celdas, resumen: { trabajados: 0, tardes: 0, ausencias: 0 } });

// Lunes 1 y martes 2 de marzo de 2027 son laborales; domingo 7 no; el 22 es festivo.
describe('resumenMes', () => {
  const filas = [
    fila('a', [c('2027-03-01', 'a_tiempo'), c('2027-03-02', 'tarde', { sinSalida: true }), c('2027-03-07', 'muy_tarde')]),
    fila('b', [c('2027-03-01', 'ausente'), c('2027-03-02', 'a_tiempo', { obra: 'Sur' }), c('2027-03-07', 'opcional')]),
    fila('c', [c('2027-03-01', 'a_tiempo'), c('2027-03-02', 'permiso'), c('2027-03-22', 'tarde')]),
  ];
  const r = resumenMes(filas, ['2027-03-22']);

  it('asistencia y puntualidad solo en días laborales', () => {
    expect([r.aTiempo, r.tardes, r.ausencias, r.permisos]).toEqual([3, 1, 1, 1]);
    // 4 días laborales con entrada y 1 ausencia; el permiso no cuenta.
    expect(r.asistencia).toBe(80);
    expect(r.puntualidad).toBe(75);
    expect(r.trabajados).toBe(6);
    expect(r.sinSalida).toBe(1);
  });

  it('día por día: domingo y festivo sin puntualidad', () => {
    expect(r.porDia.map((d) => [d.fecha, d.puntualidad])).toEqual([
      ['2027-03-01', 100],
      ['2027-03-02', 50],
      ['2027-03-07', null],
      ['2027-03-22', null],
    ]);
  });

  it('por obra, con personas distintas', () => {
    expect(r.porObra).toEqual([
      { obra: 'Norte', personas: 2, jornadas: 5, aTiempo: 2, tardes: 1, sinSalida: 1, puntualidad: 66.7 },
      { obra: 'Sur', personas: 1, jornadas: 1, aTiempo: 1, tardes: 0, sinSalida: 0, puntualidad: 100 },
    ]);
  });

  it('a atender de más a menos y puntuales del mes', () => {
    expect(r.aAtender.map((p) => [p.empleado_id, p.tardes, p.ausencias, p.sinSalida])).toEqual([
      ['a', 1, 0, 1],
      ['b', 0, 1, 0],
    ]);
    expect(r.puntuales.map((p) => p.empleado_id)).toEqual(['c']);
  });

  it('sin datos, sin porcentajes', () => {
    const vacio = resumenMes([], []);
    expect([vacio.asistencia, vacio.puntualidad, vacio.porDia]).toEqual([null, null, []]);
  });
});

describe('destajoPorObra', () => {
  it('presupuesto con meta × valor, medido valorizado y pendientes', () => {
    const r = destajoPorObra(
      [
        { proyecto_id: 'p', obra: 'Norte', cantidad_meta: 100, valor_unitario: 5000 },
        { proyecto_id: 'p', obra: 'Norte', cantidad_meta: null, valor_unitario: 8000 },
        { proyecto_id: 'q', obra: 'Casa', cantidad_meta: 10, valor_unitario: null },
      ],
      [
        { proyecto_id: 'p', estado: 'medido', cantidad_medida: 20, valor_unitario: 5000 },
        { proyecto_id: 'p', estado: 'liquidado', cantidad_medida: 5, valor_unitario: 8000 },
        { proyecto_id: 'p', estado: 'reportado', cantidad_medida: null, valor_unitario: null },
        { proyecto_id: 'p', estado: 'rechazado', cantidad_medida: 9, valor_unitario: 5000 },
      ],
    );
    expect(r).toEqual([
      { proyecto_id: 'q', obra: 'Casa', presupuesto: 0, medido: 0, ejecutado: null, porMedir: 0, sinPresupuesto: 1 },
      { proyecto_id: 'p', obra: 'Norte', presupuesto: 500_000, medido: 140_000, ejecutado: 28, porMedir: 1, sinPresupuesto: 1 },
    ]);
  });
});

describe('meses', () => {
  it('días del mes y meses vecinos', () => {
    expect(diasDelMes('2028-02')).toHaveLength(29);
    expect(diasDelMes('2027-12').at(-1)).toBe('2027-12-31');
    expect(mesVecino('2027-01', -1)).toBe('2026-12');
    expect(mesVecino('2027-12', 1)).toBe('2028-01');
  });
});
