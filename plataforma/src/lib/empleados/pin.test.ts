import { describe, expect, it } from 'vitest';
import { pinInicial, verificarPinCedula } from './pin';

describe('pinInicial', () => {
  it('son los últimos 4 dígitos de la cédula', () => {
    expect(pinInicial('1036121234')).toBe('1234');
    expect(pinInicial('71.234.567')).toBe('4567');
    expect(pinInicial('987')).toBe('0987');
  });
});

describe('verificarPinCedula', () => {
  it('acepta solo los últimos 4 de la cédula', () => {
    expect(verificarPinCedula('3456', '1036123456')).toBe(true);
    expect(verificarPinCedula('1234', '1036123456')).toBe(false);
  });

  it('sin documento nunca entra', () => {
    expect(verificarPinCedula('0000', null)).toBe(false);
    expect(verificarPinCedula('3456', null)).toBe(false);
  });
});
