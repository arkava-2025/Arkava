import { describe, expect, it } from 'vitest';
import { generarPin } from './pin';

const PROHIBIDOS = ['1234', '0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '4321', '0123', '9876'];

describe('generarPin', () => {
  it('son 4 dígitos y nunca un PIN predecible ni los últimos 4 de la cédula', () => {
    for (let i = 0; i < 2000; i += 1) {
      const pin = generarPin('1036121234');
      expect(pin).toMatch(/^\d{4}$/);
      expect(PROHIBIDOS).not.toContain(pin);
    }
  });

  it('descarta un candidato prohibido y prueba otro', () => {
    const valores = [1234, 5807];
    expect(generarPin('99990000', () => valores.shift() ?? 5000)).toBe('5807');
  });

  it('cualquier entero 0..9999 permitido sale tal cual (sin sesgo por redondeo)', () => {
    for (const n of [7, 573, 4999, 9998]) {
      expect(generarPin('99990000', () => n)).toBe(String(n).padStart(4, '0'));
    }
  });
});
