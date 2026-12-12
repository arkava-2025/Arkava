import { describe, expect, it } from 'vitest';
import { ESCALA_POR_DEFECTO, valorPuntos } from './valor';

describe('valorPuntos (escala por tramos)', () => {
  it('coincide con los ejemplos de puntos.md', () => {
    expect(valorPuntos(500, ESCALA_POR_DEFECTO)).toBe(75000);
    expect(valorPuntos(800, ESCALA_POR_DEFECTO)).toBe(120000);
    expect(valorPuntos(1200, ESCALA_POR_DEFECTO)).toBe(240000);
    expect(valorPuntos(1600, ESCALA_POR_DEFECTO)).toBe(360000);
    expect(valorPuntos(2000, ESCALA_POR_DEFECTO)).toBe(560000);
    expect(valorPuntos(2400, ESCALA_POR_DEFECTO)).toBe(760000);
  });

  it('saldo cero o negativo vale cero', () => {
    expect(valorPuntos(0, ESCALA_POR_DEFECTO)).toBe(0);
    expect(valorPuntos(-30, ESCALA_POR_DEFECTO)).toBe(0);
  });
});
