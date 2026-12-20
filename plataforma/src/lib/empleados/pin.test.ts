import { describe, expect, it } from 'vitest';
import { esPredecible, pinInicial } from './pin';

describe('pinInicial', () => {
  it('son los últimos 4 dígitos de la cédula', () => {
    expect(pinInicial('1036121234')).toBe('1234');
    expect(pinInicial('71.234.567')).toBe('4567');
    expect(pinInicial('987')).toBe('0987');
  });
});

describe('esPredecible (para el PIN que elige el empleado)', () => {
  it('no deja elegir los últimos 4 de la cédula, secuencias ni repetidos', () => {
    for (const pin of ['1234', '0000', '1111', '4321', '0123', '9876']) expect(esPredecible(pin, '99990000')).toBe(true);
    expect(esPredecible('4567', '71234567')).toBe(true);
    expect(esPredecible('5807', '71234567')).toBe(false);
  });
});
