import { describe, expect, it } from 'vitest';
import { anioPorVencer, avisoVencimiento, mesesDeAlertas } from './calendario';

describe('mesesDeAlertas', () => {
  it('el mes de ayer y el anterior (las correcciones tardías cambian el mes pasado)', () => {
    expect(mesesDeAlertas('2027-02-15')).toEqual(['2027-02-01', '2027-01-01']);
    expect(mesesDeAlertas('2027-03-01')).toEqual(['2027-02-01', '2027-01-01']);
    expect(mesesDeAlertas('2027-01-01')).toEqual(['2026-12-01', '2026-11-01']);
  });
});

describe('anioPorVencer', () => {
  it('todo enero vence el año anterior; el resto del año nada', () => {
    expect(anioPorVencer('2027-01-01')).toBe(2026);
    expect(anioPorVencer('2027-01-31')).toBe(2026);
    expect(anioPorVencer('2027-02-01')).toBeNull();
    expect(anioPorVencer('2027-12-31')).toBeNull();
  });
});

describe('avisoVencimiento', () => {
  it('noviembre y diciembre avisan cuántos días faltan', () => {
    expect(avisoVencimiento('2027-10-31')).toBeNull();
    expect(avisoVencimiento('2027-11-01')).toEqual({ anio: 2027, dias: 60 });
    expect(avisoVencimiento('2027-12-31')).toEqual({ anio: 2027, dias: 0 });
  });
});
