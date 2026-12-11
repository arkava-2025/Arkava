/**
 * Historial de precisión de un encargado: cuánto coincide lo que reporta con
 * lo que mide administración. Solo cuentan los avances ya medidos.
 */
export interface Precision {
  reportados: number;
  medidos: number;
  coinciden: number;
  deMas: number;
  deMenos: number;
  rechazados: number;
  /** Promedio de |reportado − medido| / reportado, en %, con 1 decimal. */
  diferenciaPromedioPct: number | null;
}

export const precisionEncargado = (
  avances: readonly { estado: string; cantidad_reportada: number; cantidad_medida: number | null }[],
): Precision => {
  // Medidos = con cantidad medida y no rechazados (incluye los ya liquidados en nómina: el historial se conserva).
  const medidos = avances.filter((a) => a.cantidad_medida !== null && a.estado !== 'rechazado');
  const difs = medidos.map((a) => a.cantidad_reportada - (a.cantidad_medida as number));
  const pct = medidos.map((a, i) => Math.abs(difs[i]) / a.cantidad_reportada);
  return {
    reportados: avances.length,
    medidos: medidos.length,
    coinciden: difs.filter((d) => d === 0).length,
    deMas: difs.filter((d) => d > 0).length,
    deMenos: difs.filter((d) => d < 0).length,
    rechazados: avances.filter((a) => a.estado === 'rechazado').length,
    diferenciaPromedioPct: pct.length ? Math.round((pct.reduce((s, x) => s + x, 0) / pct.length) * 1000) / 10 : null,
  };
};
