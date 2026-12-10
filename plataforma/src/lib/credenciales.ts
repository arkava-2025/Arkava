import bcrypt from 'bcryptjs';

/** Hash bcrypt de "0000" con costo 10: se compara contra él cuando el usuario no existe. */
const HASH_FALSO = '$2b$10$M3dhSclMZ2kJ4wtnX0piI.n6y9t78sMxvE02mPticKgW7JNsFmZA6';

/** La cédula se digita con puntos o espacios ("1.036.123.456"); se guarda solo con dígitos. */
export const normalizarDocumento = (s: string): string => s.replace(/\D/g, '');

export const pinValido = (s: string): boolean => /^\d{4}$/.test(s);

export const hashSecreto = (s: string): Promise<string> => bcrypt.hash(s, 10);

/**
 * Sin hash (usuario inexistente o sin PIN asignado) igual se corre bcrypt
 * contra un hash falso: así la respuesta tarda lo mismo y no revela si la
 * cédula o el correo existen.
 */
export const verificarSecreto = async (s: string, hash: string | null): Promise<boolean> => {
  const ok = await bcrypt.compare(s, hash ?? HASH_FALSO);
  return hash !== null && ok;
};
