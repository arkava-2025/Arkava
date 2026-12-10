import { describe, expect, it } from 'vitest';
import { formatoFecha, hoyBogota } from './fechas';

describe('fechas', () => {
  it('hoy se calcula en hora de Bogotá', () => {
    // 03:00 UTC del 11 = 22:00 del 10 en Bogotá.
    expect(hoyBogota(new Date('2026-12-11T03:00:00Z'))).toBe('2026-12-10');
    expect(hoyBogota(new Date('2026-12-11T06:00:00Z'))).toBe('2026-12-11');
  });

  it('formatea fechas ISO sin correrse de día', () => {
    expect(formatoFecha('2026-12-01')).toBe('1 dic 2026');
    expect(formatoFecha(null)).toBe('—');
  });
});
