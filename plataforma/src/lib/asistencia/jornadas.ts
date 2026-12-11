/** Jornada de cada empleado en un día, armada desde sus marcaciones (las rechazadas no cuentan). */
import { clasificarLlegada, horaBogota, type EstadoLlegada } from './llegada';

export interface MarcacionDia {
  id: string;
  empleado_id: string;
  nombre: string;
  tipo: 'entrada' | 'salida';
  hora: string;
  estado: string;
}

export interface Jornada<M extends MarcacionDia = MarcacionDia> {
  empleado_id: string;
  nombre: string;
  entrada: M | null;
  salida: M | null;
  llegada: EstadoLlegada | null;
  /** Horas entre entrada y salida, con 2 decimales; null si falta alguna. */
  horas: number | null;
  sinSalida: boolean;
  enRevision: boolean;
}

export const armarJornadas = <M extends MarcacionDia>(
  marcaciones: readonly M[],
  cortes: { hora_entrada: string; corte_puntos_min: number; corte_tarde_min: number; corte_grave_min: number },
): Jornada<M>[] => {
  const porEmpleado = new Map<string, M[]>();
  for (const m of marcaciones) {
    if (m.estado === 'rechazada') continue;
    porEmpleado.set(m.empleado_id, [...(porEmpleado.get(m.empleado_id) ?? []), m]);
  }
  return [...porEmpleado.values()]
    .map((lista) => {
      const entrada = lista.find((m) => m.tipo === 'entrada') ?? null;
      const salida = lista.find((m) => m.tipo === 'salida') ?? null;
      const horas =
        entrada && salida ? Math.round(((Date.parse(salida.hora) - Date.parse(entrada.hora)) / 3_600_000) * 100) / 100 : null;
      return {
        empleado_id: lista[0].empleado_id,
        nombre: lista[0].nombre,
        entrada,
        salida,
        llegada: entrada ? clasificarLlegada(horaBogota(entrada.hora), cortes) : null,
        horas,
        sinSalida: entrada !== null && salida === null,
        enRevision: lista.some((m) => m.estado === 'en_revision'),
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
};
