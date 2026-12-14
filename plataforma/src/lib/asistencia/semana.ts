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
  marcaciones: { empleado_id: string; proyecto_id: string; fecha: string; tipo: 'entrada' | 'salida'; hora: string; estado: string }[];
  obras: Record<string, ObraSemana>;
  /** Permisos aprobados de día completo. */
  permisos: { empleado_id: string; tipo: string; fecha_inicio: string; fecha_fin: string }[];
  festivos: string[];
}

export type EstadoCelda = 'a_tiempo' | 'tarde' | 'muy_tarde' | 'revision' | 'ausente' | 'permiso' | 'opcional' | 'pendiente' | 'futuro' | 'no_vinculado';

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
  return d.empleados
    .map((e) => {
      const celdas = d.dias.map((fecha): Celda => {
        if (fecha > d.hoy) return { fecha, estado: 'futuro', sinSalida: false };
        if ((e.fecha_ingreso && fecha < e.fecha_ingreso) || (e.fecha_retiro && fecha > e.fecha_retiro)) return { fecha, estado: 'no_vinculado', sinSalida: false };
        const marcas = d.marcaciones.filter((m) => m.empleado_id === e.id && m.fecha === fecha && m.estado !== 'rechazada');
        const entrada = marcas.find((m) => m.tipo === 'entrada');
        const salida = marcas.find((m) => m.tipo === 'salida');
        if (entrada) {
          const obra = d.obras[entrada.proyecto_id];
          const enRevision = marcas.some((m) => m.estado === 'en_revision');
          const hora = horaBogota(entrada.hora);
          return {
            fecha,
            estado: enRevision || !obra ? 'revision' : LLEGADA[clasificarLlegada(hora, obra)],
            entrada: hora,
            salida: salida ? horaBogota(salida.hora) : undefined,
            obra: obra?.nombre,
            sinSalida: !salida && !enRevision && fecha < d.hoy,
          };
        }
        const permiso = d.permisos.some((p) => p.empleado_id === e.id && p.tipo === 'dias' && p.fecha_inicio <= fecha && p.fecha_fin >= fecha);
        if (permiso) return { fecha, estado: 'permiso', sinSalida: false };
        if (new Date(`${fecha}T12:00:00Z`).getUTCDay() === 0 || festivos.has(fecha)) return { fecha, estado: 'opcional', sinSalida: false };
        return { fecha, estado: fecha === d.hoy ? 'pendiente' : 'ausente', sinSalida: false };
      });
      return {
        empleado_id: e.id,
        nombre: e.nombre,
        celdas,
        resumen: {
          trabajados: celdas.filter((c) => c.entrada).length,
          tardes: celdas.filter((c) => c.estado === 'tarde' || c.estado === 'muy_tarde').length,
          ausencias: celdas.filter((c) => c.estado === 'ausente').length,
        },
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
};
