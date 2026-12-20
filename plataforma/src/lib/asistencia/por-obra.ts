/**
 * Asistencia de un día: por obra, quienes marcaron allí y, aparte, quienes
 * estaban asignados a una obra ese día y no marcaron en ninguna.
 */

export interface ObraAsistencia {
  id: string;
  nombre: string;
  hora_entrada: string;
  corte_puntos_min: number;
  corte_tarde_min: number;
  corte_grave_min: number;
}

export interface EsperadoDia {
  empleado_id: string;
  nombre: string;
  /** Obra a la que estaba asignado ese día. */
  obra: string;
  /** Motivo del permiso de día completo aprobado, si lo tiene. */
  permiso: string | null;
}

export interface GrupoObra<M> {
  obra: ObraAsistencia;
  marcaciones: M[];
  /** Personas con al menos una marcación no rechazada en esta obra. */
  llegaron: number;
}

export interface AsistenciaDia<M> {
  obras: GrupoObra<M>[];
  noAsistieron: { empleado_id: string; nombre: string; obra: string }[];
  conPermiso: { empleado_id: string; nombre: string; motivo: string }[];
}

export const asistenciaDelDia = <M extends { empleado_id: string; proyecto_id: string; estado: string }>(
  marcaciones: M[],
  obras: ObraAsistencia[],
  esperados: EsperadoDia[],
): AsistenciaDia<M> => {
  const validas = marcaciones.filter((m) => m.estado !== 'rechazada');
  const marcaron = new Set(validas.map((m) => m.empleado_id));
  const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es');
  const faltan = esperados.filter((e) => !marcaron.has(e.empleado_id));
  return {
    obras: obras
      .map((obra) => ({
        obra,
        marcaciones: marcaciones.filter((m) => m.proyecto_id === obra.id),
        llegaron: new Set(validas.filter((m) => m.proyecto_id === obra.id).map((m) => m.empleado_id)).size,
      }))
      .filter((g) => g.marcaciones.length > 0)
      .sort((a, b) => a.obra.nombre.localeCompare(b.obra.nombre, 'es')),
    noAsistieron: faltan.filter((e) => !e.permiso).map(({ empleado_id, nombre, obra }) => ({ empleado_id, nombre, obra })).sort(porNombre),
    conPermiso: faltan
      .filter((e) => e.permiso)
      .map(({ empleado_id, nombre, permiso }) => ({ empleado_id, nombre, motivo: permiso as string }))
      .sort(porNombre),
  };
};
