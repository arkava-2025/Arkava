import { randomInt } from 'node:crypto';

/** PINs que cualquiera probaría primero (además de las secuencias). */
const PREDECIBLES = new Set(['2580', '0852', '1212', '1004', '2000']);

/** 0123…6789 y al revés. */
const esSecuencia = (pin: string): boolean => {
  const d = [...pin].map(Number);
  const paso = d[1] - d[0];
  return Math.abs(paso) === 1 && d.every((x, i) => i === 0 || x - d[i - 1] === paso);
};

/** Mismas reglas para el PIN que genera admin y el que elige el empleado. */
export const esPredecible = (pin: string, documento: string): boolean =>
  PREDECIBLES.has(pin) || esSecuencia(pin) || /^(\d)\1{3}$/.test(pin) || pin === documento.slice(-4);

/**
 * PIN de 4 dígitos que genera admin para entregar al empleado. Nunca sale de
 * la cédula (regla de acceso.md) ni es una secuencia obvia. `aleatorio` existe
 * para las pruebas (entero 0..9999); en producción usa crypto.
 */
export const generarPin = (documento: string, aleatorio: () => number = () => randomInt(0, 10_000)): string => {
  for (;;) {
    // Entero uniforme 0..9999 directo: pasar por decimales sesgaba algunos valores.
    const pin = String(aleatorio()).padStart(4, '0');
    if (!esPredecible(pin, documento)) return pin;
  }
};
