import { timingSafeEqual } from 'node:crypto';

/**
 * PIN fijo del empleado: los últimos 4 dígitos de la cédula. No se genera,
 * no se elige y no se cambia. Si la cédula tiene menos de 4 dígitos, se
 * completa con ceros a la izquierda.
 */
export const pinInicial = (documento: string): string => documento.replace(/\D/g, '').slice(-4).padStart(4, '0');

/**
 * Compara el PIN digitado con los últimos 4 de la cédula. Sin documento
 * (cédula inexistente o intento bloqueado) igual se compara contra "0000"
 * para no revelar si la persona existe.
 */
export const verificarPinCedula = (pin: string, documento: string | null): boolean => {
  const esperado = pinInicial(documento ?? '0000');
  const a = Buffer.from(pin.padEnd(4, '0').slice(0, 4));
  const b = Buffer.from(esperado);
  const iguales = a.length === b.length && timingSafeEqual(a, b);
  return documento !== null && iguales;
};
