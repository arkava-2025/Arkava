/**
 * Arma la entrada del motor para cada (empleado, día) a partir de los datos
 * crudos que carga el cierre. Puro, para poder probarlo.
 */
import { horaBogota } from '@/lib/asistencia/llegada';
import type { EntradaDia, ObraHorario, TipoPermiso } from './jornada';

export interface DatosCierre {
  /** Empleados vinculados (no inactivos). */
  empleados: { id: string; fecha_ingreso: string | null; fecha_retiro: string | null }[];
  /** Asignaciones que tocan el rango: la obra donde cada uno debía estar cada día. */
  asignaciones: { empleado_id: string; proyecto_id: string; desde: string; hasta: string | null }[];
  marcaciones: { empleado_id: string; proyecto_id: string; fecha: string; tipo: 'entrada' | 'salida'; hora: string; estado: string }[];
  festivos: string[];
  especiales: { empleado_id: string; dias_semana: number[]; hora_entrada: string | null; hora_salida: string | null; desde: string; hasta: string | null }[];
  /** Solo permisos aprobados. */
  permisos: { empleado_id: string; tipo: TipoPermiso; fecha_inicio: string; fecha_fin: string; hora: string | null }[];
  obras: Record<string, ObraHorario>;
  /** Fecha de arranque oficial de los puntos; antes (o sin fecha) los puntos son de prueba. */
  arranque: string | null;
}

export interface DiaAEvaluar {
  empleado: string;
  fecha: string;
  /** Obra donde marcó; si no marcó, la asignada ese día; null si no tenía ninguna. */
  proyecto: string | null;
  prueba: boolean;
  entrada: EntradaDia;
}

export const diaSemanaIso = (fecha: string): number => {
  const d = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
};

const cubre = (desde: string, hasta: string | null, fecha: string) => desde <= fecha && (hasta === null || hasta >= fecha);

/** Sin obra conocida el horario no importa (una ausencia no depende de la hora). */
const OBRA_POR_DEFECTO: ObraHorario = { hora_entrada: '07:00', hora_salida: '16:30', hora_salida_sabado: '12:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 };

export const armarDias = (fechas: string[], d: DatosCierre): DiaAEvaluar[] => {
  const festivos = new Set(d.festivos);
  const dias: DiaAEvaluar[] = [];
  for (const fecha of fechas) {
    const diaSemana = diaSemanaIso(fecha);
    // Vinculado ese día: desde su ingreso hasta el día de su retiro (inclusive).
    for (const e of d.empleados.filter((x) => cubre(x.fecha_ingreso ?? '0000-01-01', x.fecha_retiro, fecha))) {
      const marcas = d.marcaciones.filter((m) => m.empleado_id === e.id && m.fecha === fecha);
      // Un día con marcaciones sin revisar no se toca: se evalúa cuando admin las apruebe o rechace.
      if (marcas.some((m) => m.estado === 'en_revision')) continue;
      const validas = marcas.filter((m) => m.estado === 'valida');
      const especial = d.especiales
        .filter((h) => h.empleado_id === e.id && h.dias_semana.includes(diaSemana) && cubre(h.desde, h.hasta, fecha))
        .sort((x, y) => y.desde.localeCompare(x.desde))[0];
      const entrada = validas.find((m) => m.tipo === 'entrada');
      const salida = validas.find((m) => m.tipo === 'salida');
      const asignada = d.asignaciones.find((a) => a.empleado_id === e.id && cubre(a.desde, a.hasta, fecha))?.proyecto_id ?? null;
      const proyecto = (entrada ?? validas[0])?.proyecto_id ?? asignada;
      const obra = (proyecto && d.obras[proyecto]) || OBRA_POR_DEFECTO;
      dias.push({
        empleado: e.id,
        fecha,
        proyecto,
        prueba: d.arranque === null || fecha < d.arranque,
        entrada: {
          fecha,
          diaSemana,
          festivo: festivos.has(fecha),
          obra,
          especial: especial ? { hora_entrada: especial.hora_entrada, hora_salida: especial.hora_salida } : null,
          permisos: d.permisos
            .filter((p) => p.empleado_id === e.id && p.fecha_inicio <= fecha && p.fecha_fin >= fecha)
            .map((p) => ({ tipo: p.tipo, hora: p.hora?.slice(0, 5) ?? null })),
          entrada: entrada ? horaBogota(entrada.hora) : undefined,
          salida: salida ? horaBogota(salida.hora) : undefined,
          // Se emite igual para que el cierre revierta lo de un cálculo anterior.
          sinObra: proyecto === null,
        },
      });
    }
  }
  return dias;
};

export const restarDias = (fecha: string, n: number): string =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/** Los últimos 7 días cerrados, de ayer hacia atrás (las marcaciones sin internet llegan hasta 7 días después). */
export const ventanaDeCierre = (hoy: string): string[] => Array.from({ length: 7 }, (_, i) => restarDias(hoy, i + 1));

/**
 * Días que el cierre nocturno debe evaluar: los que aún no se han cerrado,
 * normalmente solo ayer. Si alguna noche falló, recupera los que faltan (máx. 7).
 * No re-puntúa días ya cerrados: así un cambio de horario o de reglas nunca se
 * aplica hacia atrás. Las correcciones de días pasados las hacen la revisión de
 * marcaciones y los permisos, recalculando ese día puntual.
 */
export const fechasPorCerrar = (ultimoCerrado: string | null, hoy: string): string[] => {
  const minimo = restarDias(hoy, 7);
  const desde = ultimoCerrado === null ? restarDias(hoy, 1) : ultimoCerrado >= minimo ? restarDias(ultimoCerrado, -1) : minimo;
  const fechas: string[] = [];
  for (let f = desde; f < hoy; f = restarDias(f, -1)) fechas.push(f);
  return fechas;
};
