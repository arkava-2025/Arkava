import { describe, expect, it } from 'vitest';
import { formatoCOP, parseMoney, parsePositiveMoney } from './dinero';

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
    expect(formatoCOP(62000)).toContain('62.000');
    expect(formatoCOP(null)).toBe('—');
  });
});
