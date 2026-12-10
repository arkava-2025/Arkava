import { describe, expect, it } from 'vitest';
import { hashSecreto, normalizarDocumento, pinValido, verificarSecreto } from './credenciales';

describe('credenciales', () => {
  it('normaliza la cédula a solo dígitos', () => {
    expect(normalizarDocumento(' 1.036.123.456 ')).toBe('1036123456');
  });

  it('el PIN son exactamente 4 dígitos', () => {
    expect(pinValido('0123')).toBe(true);
    for (const malo of ['123', '12345', '12a4', ' 1234', '']) expect(pinValido(malo)).toBe(false);
  });

  it('verifica el secreto contra su hash', async () => {
    const hash = await hashSecreto('1234');
    expect(await verificarSecreto('1234', hash)).toBe(true);
    expect(await verificarSecreto('1235', hash)).toBe(false);
  });

  it('sin hash siempre es falso', async () => {
    expect(await verificarSecreto('1234', null)).toBe(false);
    // El hash falso es de "0000": ni ese PIN puede pasar sin hash real.
    expect(await verificarSecreto('0000', null)).toBe(false);
  });
});
