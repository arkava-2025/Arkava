/** Cómo llegó alguien según los cortes de su obra. La misma regla la usará el cierre diario (F3). */
export type EstadoLlegada = 'a_tiempo_con_puntos' | 'a_tiempo' | 'tarde' | 'tarde_grave';

export const ETIQUETA_LLEGADA: Record<EstadoLlegada, string> = {
  a_tiempo_con_puntos: 'A tiempo',
  a_tiempo: 'A tiempo, sin puntos',
  tarde: 'Tarde',
  tarde_grave: 'Tarde: habrá llamado de atención',
};

const HORA = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Hora 'HH:MM' en Bogotá de un instante ISO. */
export const horaBogota = (iso: string): string => HORA.format(new Date(iso));

const aMinutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const clasificarLlegada = (
  hora: string,
  p: { hora_entrada: string; corte_puntos_min: number; corte_tarde_min: number; corte_grave_min: number },
): EstadoLlegada => {
  const minutosTarde = aMinutos(hora) - aMinutos(p.hora_entrada.slice(0, 5));
  if (minutosTarde <= p.corte_puntos_min) return 'a_tiempo_con_puntos';
  if (minutosTarde <= p.corte_tarde_min) return 'a_tiempo';
  if (minutosTarde <= p.corte_grave_min) return 'tarde';
  return 'tarde_grave';
};
