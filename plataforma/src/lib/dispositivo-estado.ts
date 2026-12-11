export type EstadoTablet = 'emparejada' | 'codigo_vigente' | 'sin_emparejar' | 'desactivada';

export const ETIQUETA_TABLET: Record<EstadoTablet, string> = {
  emparejada: 'Emparejada',
  codigo_vigente: 'Esperando código',
  sin_emparejar: 'Sin emparejar',
  desactivada: 'Desactivada',
};

export const estadoTablet = (
  d: { activo: boolean; emparejada: boolean; codigo_expira_en: string | null },
  ahora: Date,
): EstadoTablet => {
  if (!d.activo) return 'desactivada';
  if (d.emparejada) return 'emparejada';
  if (d.codigo_expira_en && Date.parse(d.codigo_expira_en) > ahora.getTime()) return 'codigo_vigente';
  return 'sin_emparejar';
};
