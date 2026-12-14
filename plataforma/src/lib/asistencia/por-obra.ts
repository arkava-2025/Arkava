/** Asistencia de un día agrupada por obra: quién marcó y, debajo, quién no. */

export interface ObraAsistencia {
  id: string;
  nombre: string;
  hora_entrada: string;
  corte_puntos_min: number;
  corte_tarde_min: number;
  corte_grave_min: number;
}

export interface AsignadoDia {
  empleado_id: string;
  nombre: string;
  obra: ObraAsistencia;
  /** Motivo del permiso de día completo aprobado, si lo tiene. */
  permiso: string | null;
}

export interface GrupoObra<M> {
  obra: ObraAsistencia;
  marcaciones: M[];
  /** Personas con al menos una marcación no rechazada en esta obra. */
  marcaron: number;
  /** Personas esperadas: asignadas a la obra o que marcaron en ella. */
  total: number;
  noMarcaron: { empleado_id: string; nombre: string }[];
  conPermiso: { empleado_id: string; nombre: string; motivo: string }[];
}

export const agruparPorObra = <M extends { empleado_id: string; proyecto_id: string; estado: string }>(
  marcaciones: M[],
  asignados: AsignadoDia[],
  obrasConMarcas: ObraAsistencia[] = [],
): GrupoObra<M>[] => {
  const validas = marcaciones.filter((m) => m.estado !== 'rechazada');
  const marcoAlgo = new Set(validas.map((m) => m.empleado_id));
  const obras = new Map<string, ObraAsistencia>();
  for (const o of obrasConMarcas) obras.set(o.id, o);
  for (const a of asignados) obras.set(a.obra.id, a.obra);
  const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es');
  return [...obras.values()]
    .map((obra) => {
      const deLaObra = asignados.filter((a) => a.obra.id === obra.id && !marcoAlgo.has(a.empleado_id));
      return {
        obra,
        marcaciones: marcaciones.filter((m) => m.proyecto_id === obra.id),
        marcaron: new Set(validas.filter((m) => m.proyecto_id === obra.id).map((m) => m.empleado_id)).size,
        total: new Set([...asignados.filter((a) => a.obra.id === obra.id).map((a) => a.empleado_id), ...validas.filter((m) => m.proyecto_id === obra.id).map((m) => m.empleado_id)]).size,
        noMarcaron: deLaObra.filter((a) => !a.permiso).map(({ empleado_id, nombre }) => ({ empleado_id, nombre })).sort(porNombre),
        conPermiso: deLaObra
          .filter((a) => a.permiso)
          .map(({ empleado_id, nombre, permiso }) => ({ empleado_id, nombre, motivo: permiso as string }))
          .sort(porNombre),
      };
    })
    .sort((a, b) => a.obra.nombre.localeCompare(b.obra.nombre, 'es'));
};
