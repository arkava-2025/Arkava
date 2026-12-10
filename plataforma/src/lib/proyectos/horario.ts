/** '07:00' + 10 → '7:10' (formato corto para leer en pantalla). */
export const sumarMinutos = (hora: string, minutos: number): string => {
  const [h, m] = hora.split(':').map(Number);
  const total = h * 60 + m + minutos;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** Explica en palabras los cortes de puntualidad de una obra. */
export const describirCortes = (h: {
  hora_entrada: string;
  corte_puntos_min: number;
  corte_tarde_min: number;
  corte_grave_min: number;
}): string =>
  `Hasta las ${sumarMinutos(h.hora_entrada, h.corte_puntos_min)} suma puntos · ` +
  `desde las ${sumarMinutos(h.hora_entrada, h.corte_tarde_min)} resta por minuto · ` +
  `después de las ${sumarMinutos(h.hora_entrada, h.corte_grave_min)} hay llamado de atención`;
