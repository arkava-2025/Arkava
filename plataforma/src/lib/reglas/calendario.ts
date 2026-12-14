/** Fechas del cierre nocturno que no son de un día puntual: alertas por mes y vencimiento anual. */
import { restarDias } from './dias';

const inicioDeMes = (fecha: string) => `${fecha.slice(0, 7)}-01`;

/** Meses a evaluar en las alertas: el de ayer y el anterior. */
export const mesesDeAlertas = (hoy: string): string[] => {
  const mes = inicioDeMes(restarDias(hoy, 1));
  return [mes, inicioDeMes(restarDias(mes, 1))];
};

/**
 * Año cuyo saldo se vence esta noche: siempre el anterior. El 1 de enero vence todo;
 * después solo lo que se corrija tarde (por ejemplo, un día de diciembre revisado en marzo).
 */
export const anioPorVencer = (hoy: string): number => Number(hoy.slice(0, 4)) - 1;

/** En noviembre y diciembre: año que vence y días que faltan hasta el 31 de diciembre. */
export const avisoVencimiento = (hoy: string): { anio: number; dias: number } | null => {
  const mes = hoy.slice(5, 7);
  if (mes !== '11' && mes !== '12') return null;
  const anio = Number(hoy.slice(0, 4));
  const dias = Math.round((Date.parse(`${anio}-12-31T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000);
  return { anio, dias };
};
