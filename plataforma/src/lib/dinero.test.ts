import { describe, expect, it } from 'vitest';
import { formatoCOP, formatoMonto, formatearEntradaDinero, leerMonto, parseMoney, parsePositiveMoney } from './dinero';

describe('dinero', () => {
  it('lee montos en formato colombiano', () => {
    expect(parseMoney('62.000')).toBe(62000);
    expect(parseMoney('$ 1.250.000,50')).toBe(1250000.5);
    expect(parseMoney('80000')).toBe(80000);
    expect(parseMoney('')).toBe(0);
    expect(parseMoney(null)).toBe(0);
  });

  it('los montos positivos rechazan negativos en cero', () => {
    expect(parsePositiveMoney('-5')).toBe(0);
  });

  it('formatea pesos sin centavos', () => {
    expect(formatoCOP(62000)).toMatch(/^\$\s?62\.000$/);
    expect(formatoCOP(null)).toBe('—');
    expect(formatoMonto(80000)).toBe('80.000');
  });

  it('la entrada solo admite pesos enteros con puntos de miles', () => {
    expect(formatearEntradaDinero('200000')).toBe('200.000');
    expect(formatearEntradaDinero('1250000')).toBe('1.250.000');
    expect(formatearEntradaDinero('80.000x')).toBe('80.000');
    expect(formatearEntradaDinero('150000,50')).toBe('150.000');
    expect(formatearEntradaDinero('')).toBe('');
  });
});

describe('leerMonto (entrada de formularios)', () => {
  it('acepta el formato colombiano y el signo de pesos', () => {
    expect(leerMonto('80.000')).toBe(80000);
    expect(leerMonto('$ 1.250.000')).toBe(1250000);
    expect(leerMonto('80000')).toBe(80000);
    expect(leerMonto('80.000,00')).toBe(80000);
    expect(leerMonto('80.000,50')).toBe(80000.5);
  });

  it('una coma seguida de exactamente 3 dígitos es de miles, no decimal', () => {
    expect(leerMonto('80,000')).toBe(80000);
    expect(leerMonto('1,250,000')).toBe(1250000);
  });

  it('rechaza letras u otros caracteres en vez de ignorarlos', () => {
    expect(leerMonto('8O.000')).toBeNull();
    expect(leerMonto('80000abc')).toBeNull();
    expect(leerMonto('-5')).toBeNull();
  });
});
