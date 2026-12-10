import { createHash, randomBytes } from 'node:crypto';

/** Sin 0/O ni 1/I: el código se lee en voz alta o se copia a mano en la tablet. */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const generarCodigoEmparejamiento = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  // 256 es múltiplo de 32: el módulo no sesga ningún carácter.
  return Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]).join('');
};

export const normalizarCodigo = (s: string): string => s.toUpperCase().replace(/[\s-]/g, '');

/** Token de la cookie ark_obra. En la base solo se guarda su sha256. */
export const generarTokenDispositivo = (): string => randomBytes(32).toString('base64url');

export const sha256Hex = (s: string): string => createHash('sha256').update(s).digest('hex');
