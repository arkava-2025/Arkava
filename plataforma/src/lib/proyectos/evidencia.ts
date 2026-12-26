/**
 * Galería de evidencia de una obra: las fotos de avances y novedades, por día y con
 * filtros. Pura, a partir de las filas ya leídas, para probar cada caso.
 */

export type EstadoEvidencia = 'reportado' | 'medido' | 'con_diferencia' | 'rechazado' | 'liquidado' | 'abierta' | 'en_revision' | 'resuelta' | 'descartada';

export interface ReporteConFotos {
  tipo: 'avance' | 'novedad';
  id: string;
  fecha: string;
  creado_en: string;
  /** Actividad del avance o tipo de la novedad. */
  titulo: string;
  /** Cantidad reportada, descripción de la novedad o nota. */
  detalle: string;
  estado: EstadoEvidencia;
  /** Id de la actividad de la obra (solo avances). */
  actividad_id: string | null;
  reportante_id: string | null;
  reportante: string;
  fotos: string[];
}

export interface FiltrosEvidencia {
  tipo?: 'avance' | 'novedad';
  actividad?: string;
  persona?: string;
}

export interface FotoEvidencia {
  ruta: string;
  /** Posición de la foto dentro de su reporte (1, 2, 3). */
  n: number;
  reporte: ReporteConFotos;
}

export interface DiaEvidencia {
  fecha: string;
  fotos: FotoEvidencia[];
}

export interface Evidencia {
  dias: DiaEvidencia[];
  totalFotos: number;
  reportes: number;
  /** Para los filtros: lo que aparece en el mes, sin aplicar filtros. */
  actividades: { id: string; nombre: string }[];
  personas: { id: string; nombre: string }[];
}

const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es');

export const armarEvidencia = (reportes: ReporteConFotos[], f: FiltrosEvidencia = {}): Evidencia => {
  const conFotos = reportes.filter((r) => r.fotos.length > 0);
  const actividades = new Map<string, string>();
  const personas = new Map<string, string>();
  for (const r of conFotos) {
    if (r.actividad_id) actividades.set(r.actividad_id, r.titulo);
    if (r.reportante_id) personas.set(r.reportante_id, r.reportante);
  }
  const visibles = conFotos
    .filter((r) => (!f.tipo || r.tipo === f.tipo) && (!f.actividad || r.actividad_id === f.actividad) && (!f.persona || r.reportante_id === f.persona))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado_en.localeCompare(a.creado_en));
  const dias: DiaEvidencia[] = [];
  for (const r of visibles) {
    const fotos = r.fotos.map((ruta, i) => ({ ruta, n: i + 1, reporte: r }));
    const ultimo = dias.at(-1);
    if (ultimo?.fecha === r.fecha) ultimo.fotos.push(...fotos);
    else dias.push({ fecha: r.fecha, fotos });
  }
  return {
    dias,
    totalFotos: visibles.reduce((s, r) => s + r.fotos.length, 0),
    reportes: visibles.length,
    actividades: [...actividades].map(([id, nombre]) => ({ id, nombre })).sort(porNombre),
    personas: [...personas].map(([id, nombre]) => ({ id, nombre })).sort(porNombre),
  };
};
