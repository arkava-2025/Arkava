import { describe, expect, it } from 'vitest';
import {
  generarCodigoEmparejamiento,
  generarTokenDispositivo,
  normalizarCodigo,
  sha256Hex,
} from './dispositivo-token';

describe('dispositivo-token', () => {
  it('el código tiene 8 caracteres sin letras ni números confundibles', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(generarCodigoEmparejamiento()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    }
  });

  it('normaliza lo que se digita en la tablet', () => {
    expect(normalizarCodigo('ab3k-7m2q ')).toBe('AB3K7M2Q');
  });

  it('sha256 en hexadecimal', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('el token de la tablet es base64url de 32 bytes y no se repite', () => {
    const a = generarTokenDispositivo();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generarTokenDispositivo()).not.toBe(a);
  });
});
