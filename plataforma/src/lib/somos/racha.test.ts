import { describe, expect, it } from 'vitest';
import type { MovimientoEmpleado } from './puntos';
import { calcularRacha, diasPuntuales } from './racha';

// Lunes 1 a sábado 6 de marzo de 2027; el 7 es domingo.
const set = (...f: string[]) => new Set(f);

describe('calcularRacha', () => {
  it('cuenta días laborales seguidos; el domingo no corta', () => {
    const r = calcularRacha({ puntuales: set('2027-03-04', '2027-03-05', '2027-03-06', '2027-03-08', '2027-03-09'), neutros: set(), desde: '2027-03-01', hasta: '2027-03-09' });
    expect(r).toEqual({ actual: 5, inicio: '2027-03-04', record: 5, hito: 5, siguienteHito: 10 });
  });

  it('una llegada tarde o una ausencia corta; el récord se guarda', () => {
    const r = calcularRacha({ puntuales: set('2027-03-01', '2027-03-02', '2027-03-03', '2027-03-05'), neutros: set(), desde: '2027-03-01', hasta: '2027-03-05' });
    expect([r.actual, r.inicio, r.record, r.hito]).toEqual([1, '2027-03-05', 3, null]);
  });

  it('festivos, permisos y días en revisión no cortan ni suman', () => {
    const r = calcularRacha({ puntuales: set('2027-03-01', '2027-03-03'), neutros: set('2027-03-02'), desde: '2027-03-01', hasta: '2027-03-03' });
    expect(r.actual).toBe(2);
  });

  it('sin días puntuales, en cero', () => {
    expect(calcularRacha({ puntuales: set(), neutros: set(), desde: '2027-03-01', hasta: '2027-03-03' })).toEqual({ actual: 0, inicio: null, record: 0, hito: null, siguienteHito: 5 });
  });
});

describe('diasPuntuales', () => {
  const m = (c: Partial<MovimientoEmpleado>): MovimientoEmpleado => ({
    cantidad: 10,
    solicitado: 10,
    tipo: 'acumulacion',
    regla: 'puntualidad_diaria',
    referencia: 'jornada:2027-03-01',
    motivo: null,
    anulado: false,
    creado_en: '2027-03-02T06:00:00Z',
    ...c,
  });

  it('cuenta los días con puntualidad vigente, también en el tope', () => {
    expect([
      ...diasPuntuales([
        m({}),
        m({ referencia: 'jornada:2027-03-02', cantidad: 0, solicitado: 10 }),
        m({ referencia: 'jornada:2027-03-03', anulado: true }),
        m({ referencia: 'jornada:2027-03-04', regla: 'tardanza_minuto', tipo: 'penalizacion', cantidad: -5 }),
      ]),
    ]).toEqual(['2027-03-01', '2027-03-02']);
  });
});
