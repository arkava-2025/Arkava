/**
 * Racha de puntualidad: días laborales seguidos llegando a tiempo y marcando la salida.
 * Puro, para probarlo. Domingos, festivos, días con permiso o incapacidad aprobados y
 * días que esperan revisión no la cortan ni la suman.
 */
import type { MovimientoEmpleado } from './puntos';

export const HITOS_RACHA = [5, 10, 15, 20, 30, 50, 100] as const;

export interface Racha {
  /** Días seguidos hasta ayer (el día de hoy cuenta después del cierre de la noche). */
  actual: number;
  /** Primer día de la racha actual (para celebrar cada hito una vez por racha). */
  inicio: string | null;
  record: number;
  /** Último hito alcanzado en la racha actual. */
  hito: number | null;
  siguienteHito: number | null;
}

const siguienteDia = (f: string) => new Date(Date.parse(`${f}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Días con puntos de puntualidad vigentes (también en el tope, donde suman 0). */
export const diasPuntuales = (movimientos: MovimientoEmpleado[]): Set<string> =>
  new Set(
    movimientos
      .filter((m) => m.regla === 'puntualidad_diaria' && m.tipo === 'acumulacion' && !m.anulado && (m.solicitado ?? m.cantidad) > 0 && m.referencia?.startsWith('jornada:'))
      .map((m) => m.referencia!.slice(8)),
  );

export const calcularRacha = (d: { puntuales: Set<string>; neutros: Set<string>; desde: string; hasta: string }): Racha => {
  let actual = 0;
  let inicio: string | null = null;
  let record = 0;
  for (let f = d.desde; f <= d.hasta; f = siguienteDia(f)) {
    const domingo = new Date(`${f}T12:00:00Z`).getUTCDay() === 0;
    if (domingo || d.neutros.has(f)) continue;
    if (d.puntuales.has(f)) {
      if (actual === 0) inicio = f;
      actual++;
      record = Math.max(record, actual);
    } else {
      actual = 0;
      inicio = null;
    }
  }
  const hito = [...HITOS_RACHA].reverse().find((h) => actual >= h) ?? null;
  return { actual, inicio, record, hito, siguienteHito: HITOS_RACHA.find((h) => h > actual) ?? null };
};
