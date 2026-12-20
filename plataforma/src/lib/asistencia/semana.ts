/** Tablero de asistencia de una semana: por empleado y por día. */
import { clasificarLlegada, horaBogota } from './llegada';

export interface ObraSemana {
  nombre: string;
  hora_entrada: string;
  corte_puntos_min: number;
  corte_tarde_min: number;
  corte_grave_min: number;
}

export interface DatosSemana {
  /** Lunes a domingo, 'AAAA-MM-DD'. */
  dias: string[];
  hoy: string;
  empleados: { id: string; nombre: string; fecha_ingreso: string | null; fecha_retiro: string | null }[];
  /** Asignaciones que tocan la semana: sin obra asignada, no marcar no es ausencia. */
  asignaciones: { empleado_id: string; desde: string; hasta: string | null }[];
  marcaciones: { empleado_id: string; proyecto_id: string; fecha: string; tipo: 'entrada' | 'salida'; hora: string; estado: string }[];
  obras: Record<string, ObraSemana>;
  /** Permisos aprobados (día completo, o llegada tarde / salida temprana con hora). */
  permisos: { empleado_id: string; tipo: string; fecha_inicio: string; fecha_fin: string; hora: string | null }[];
  /** Horarios especiales (cambian la hora de entrada ciertos días de la semana). */
  especiales: { empleado_id: string; dias_semana: number[]; hora_entrada: string | null; desde: string; hasta: string | null }[];
  /** Desde cuándo se usa la plataforma (antes no hay ausencias). */
  inicio: string | null;
  festivos: string[];
}

export type EstadoCelda = 'a_tiempo' | 'tarde' | 'muy_tarde' | 'revision' | 'ausente' | 'permiso' | 'opcional' | 'pendiente' | 'futuro' | 'no_vinculado' | 'sin_obra';

export interface Celda {
  fecha: string;
  estado: EstadoCelda;
  entrada?: string;
  salida?: string;
  obra?: string;
  /** Marcó entrada y no salida (desde el día siguiente). */
  sinSalida: boolean;
}

export interface FilaSemana {
  empleado_id: string;
  nombre: string;
  celdas: Celda[];
  resumen: { trabajados: number; tardes: number; ausencias: number };
}

export const lunesDe = (fecha: string): string => {
  const d = new Date(`${fecha}T12:00:00Z`);
  const desde = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - desde * 86_400_000).toISOString().slice(0, 10);
};

const LLEGADA = { a_tiempo_con_puntos: 'a_tiempo', a_tiempo: 'a_tiempo', tarde: 'tarde', tarde_grave: 'muy_tarde' } as const;

export const tableroSemana = (d: DatosSemana): FilaSemana[] => {
  const festivos = new Set(d.festivos);
  const opcional = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay() === 0 || festivos.has(fecha);
  return d.empleados
    .map((e) => {
      const celdas = d.dias.map((fecha): Celda => {
        if (fecha > d.hoy) return { fecha, estado: 'futuro', sinSalida: false };
        if ((d.inicio && fecha < d.inicio) || (e.fecha_ingreso && fecha < e.fecha_ingreso) || (e.fecha_retiro && fecha > e.fecha_retiro)) {
          return { fecha, estado: 'no_vinculado', sinSalida: false };
        }
        const marcas = d.marcaciones.filter((m) => m.empleado_id === e.id && m.fecha === fecha && m.estado !== 'rechazada');
        const entrada = marcas.find((m) => m.tipo === 'entrada');
        const salida = marcas.find((m) => m.tipo === 'salida');
        if (entrada) {
          const obra = d.obras[entrada.proyecto_id];
          const enRevision = marcas.some((m) => m.estado === 'en_revision');
          const hora = horaBogota(entrada.hora);
          // Misma hora de entrada que usan la tablet y el cierre: permiso con hora > horario especial > obra.
          const diaSemana = new Date(`${fecha}T12:00:00Z`).getUTCDay() || 7;
          const permisoHora = d.permisos.find((p) => p.empleado_id === e.id && p.tipo === 'llegada_tarde' && p.hora && p.fecha_inicio <= fecha && p.fecha_fin >= fecha)?.hora;
          const especial = d.especiales
            .filter((h) => h.empleado_id === e.id && h.hora_entrada && h.dias_semana.includes(diaSemana) && h.desde <= fecha && (h.hasta === null || h.hasta >= fecha))
            .sort((x, y) => y.desde.localeCompare(x.desde))[0];
          const horaEntrada = (permisoHora ?? especial?.hora_entrada ?? obra?.hora_entrada ?? '07:00').slice(0, 5);
          return {
            fecha,
            estado: enRevision || !obra ? 'revision' : LLEGADA[clasificarLlegada(hora, { ...obra, hora_entrada: horaEntrada })],
            entrada: hora,
            salida: salida ? horaBogota(salida.hora) : undefined,
            obra: obra?.nombre,
            sinSalida: !salida && !enRevision && fecha < d.hoy,
          };
        }
        const asignado = d.asignaciones.some((a) => a.empleado_id === e.id && a.desde <= fecha && (a.hasta === null || a.hasta >= fecha));
        if (!asignado) return { fecha, estado: 'sin_obra', sinSalida: false };
        const permiso = d.permisos.some((p) => p.empleado_id === e.id && p.tipo === 'dias' && p.fecha_inicio <= fecha && p.fecha_fin >= fecha);
        if (permiso) return { fecha, estado: 'permiso', sinSalida: false };
        if (opcional(fecha)) return { fecha, estado: 'opcional', sinSalida: false };
        return { fecha, estado: fecha === d.hoy ? 'pendiente' : 'ausente', sinSalida: false };
      });
      return {
        empleado_id: e.id,
        nombre: e.nombre,
        celdas,
        resumen: {
          trabajados: celdas.filter((c) => c.entrada).length,
          // Domingos y festivos no restan: llegar tarde ese día no es tardanza.
          tardes: celdas.filter((c) => (c.estado === 'tarde' || c.estado === 'muy_tarde') && !opcional(c.fecha)).length,
          ausencias: celdas.filter((c) => c.estado === 'ausente').length,
        },
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
};
