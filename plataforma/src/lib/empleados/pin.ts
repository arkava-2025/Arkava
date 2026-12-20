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
 * PIN inicial que admin entrega (al crear, importar o restablecer): los últimos 4
 * dígitos de la cédula, fácil de recordar. El empleado puede cambiarlo en Somos por
 * uno propio, que no puede ser este ni otro predecible (ver esPredecible).
 */
export const pinInicial = (documento: string): string => documento.replace(/\D/g, '').slice(-4).padStart(4, '0');
