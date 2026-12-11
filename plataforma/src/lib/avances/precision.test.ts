import { describe, expect, it } from 'vitest';
import { precisionEncargado } from './precision';

const a = (estado: string, reportada: number, medida: number | null) => ({ estado, cantidad_reportada: reportada, cantidad_medida: medida });

describe('precisionEncargado', () => {
  it('cuenta solo los medidos para la precisión', () => {
    const r = precisionEncargado([a('medido', 40, 40), a('con_diferencia', 50, 40), a('con_diferencia', 20, 25), a('reportado', 10, null), a('rechazado', 30, 0)]);
    expect(r).toEqual({ reportados: 5, medidos: 3, coinciden: 1, deMas: 1, deMenos: 1, diferenciaPromedioPct: 15, rechazados: 1 });
  });

  it('sin medidos no hay promedio', () => {
    expect(precisionEncargado([a('reportado', 10, null)]).diferenciaPromedioPct).toBeNull();
  });
});

describe('precisión con avances liquidados', () => {
  it('un avance liquidado sigue contando en el historial', () => {
    const r = precisionEncargado([a('liquidado', 50, 40), a('medido', 10, 10)]);
    expect(r).toMatchObject({ medidos: 2, deMas: 1, coinciden: 1 });
  });
});
