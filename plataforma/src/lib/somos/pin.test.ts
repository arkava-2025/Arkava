import { describe, expect, it } from 'vitest';
import { validarNuevoPin } from './pin';

describe('validarNuevoPin', () => {
  it('4 dígitos, confirmado y no predecible', () => {
    expect(validarNuevoPin('4817', '4817', '1036123456')).toEqual({ ok: true });
    expect(validarNuevoPin('481', '481', '1036123456').ok).toBe(false);
    expect(validarNuevoPin('4817', '4818', '1036123456')).toEqual({ ok: false, error: 'Los dos PIN no coinciden.' });
    for (const pin of ['1234', '0000', '7777', '3456']) expect(validarNuevoPin(pin, pin, '1036123456').ok).toBe(false);
  });
});
