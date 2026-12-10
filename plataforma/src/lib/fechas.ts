/** Fechas de negocio: todo en hora de Bogotá (America/Bogota). */

const DIA_BOGOTA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 'YYYY-MM-DD' del día actual en Bogotá (no el del servidor, que corre en UTC). */
export const hoyBogota = (ahora: Date = new Date()): string => DIA_BOGOTA.format(ahora);

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** '2026-12-01' → '1 dic 2026'. Se parte el texto para no correr el día por zona horaria. */
export const formatoFecha = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
  return `${dia} ${MESES[mes - 1]} ${anio}`;
};
