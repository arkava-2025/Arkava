import { formatoFecha } from '@/lib/fechas';

/** "27 dic 2026, 5:40 p. m." en hora de Bogotá, para mostrar cuándo se aceptó un documento. */
export const fechaHoraBogota = (ts: string): string => {
  const d = new Date(ts);
  const dia = d.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const hora = d.toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' });
  return `${formatoFecha(dia)}, ${hora}`;
};
