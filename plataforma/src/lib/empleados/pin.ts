import { randomInt } from 'node:crypto';

/** PINs que cualquiera probaría primero. */
const PREDECIBLES = new Set(['1234', '4321', '0123', '9876', '2580', '0852']);

const esPredecible = (pin: string, documento: string): boolean =>
  PREDECIBLES.has(pin) || /^(\d)\1{3}$/.test(pin) || pin === documento.slice(-4);

/**
 * PIN de 4 dígitos que genera admin para entregar al empleado. Nunca sale de
 * la cédula (regla de acceso.md) ni es una secuencia obvia. `aleatorio` existe
 * para las pruebas; en producción usa crypto.
 */
export const generarPin = (
  documento: string,
  aleatorio: () => number = () => randomInt(0, 10_000) / 10_000,
): string => {
  for (;;) {
    const pin = String(Math.floor(aleatorio() * 10_000)).padStart(4, '0');
    if (!esPredecible(pin, documento)) return pin;
  }
};
