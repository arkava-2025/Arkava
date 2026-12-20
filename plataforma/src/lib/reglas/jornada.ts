/**
 * Motor de jornada: qué pasó un día con un empleado y qué consecuencias tiene
 * (puntos, novedades del sistema y llamados de atención propuestos).
 * Reglas en docs/VISION-2027.md (decisiones del 2026-12-07 y 2026-12-11).
 * Puro: sin base de datos ni reloj, para poder probar cada caso.
 */
import { clasificarLlegada, type EstadoLlegada } from '@/lib/asistencia/llegada';

export interface ObraHorario {
  hora_entrada: string;
  hora_salida: string;
  hora_salida_sabado: string;
  corte_puntos_min: number;
  corte_tarde_min: number;
  corte_grave_min: number;
}

export type TipoPermiso = 'dias' | 'salida_temprana' | 'llegada_tarde';

export interface EntradaDia {
  fecha: string;
  /** ISO: 1 = lunes … 7 = domingo. */
  diaSemana: number;
  festivo: boolean;
  obra: ObraHorario;
  /** Horario especial vigente ese día (reemplaza entrada y/o salida). */
  especial: { hora_entrada?: string | null; hora_salida?: string | null } | null;
  /**
   * Permisos aprobados que cubren el día. Con hora, la hora del permiso pasa a ser
   * la entrada (llegada tarde) o la salida (salida temprana) de ese día; sin hora
   * (o de día completo) exime del todo.
   */
  permisos: { tipo: TipoPermiso; hora?: string | null }[];
  /** Horas 'HH:MM' de Bogotá de la entrada y la salida válidas. */
  entrada?: string;
  salida?: string;
  /** Sin marcar y sin obra asignada ese día: no hay ausencia que reportar. */
  sinObra?: boolean;
}

export interface ReglasPuntos {
  puntualidad: number;
  tardanzaPorMinuto: number;
  tardanzaTope: number;
  salidaPorMinuto: number;
  salidaTope: number;
}

export const REGLAS_POR_DEFECTO: ReglasPuntos = { puntualidad: 10, tardanzaPorMinuto: 1, tardanzaTope: 10, salidaPorMinuto: 1, salidaTope: 10 };

export type ReglaJornada = 'puntualidad_diaria' | 'tardanza_minuto' | 'salida_temprana_minuto';
export type TipoNovedadSistema = 'ausencia' | 'tardanza' | 'sin_salida';
export type MotivoLlamado = 'tardanza_grave' | 'sin_salida' | 'salida_temprana' | 'ausencia';

export interface ResultadoDia {
  llegada: EstadoLlegada | null;
  movimientos: { regla: ReglaJornada; cantidad: number }[];
  novedades: { tipo: TipoNovedadSistema; descripcion: string }[];
  llamados: { motivo: MotivoLlamado; descripcion: string }[];
}

const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const horaPermiso = (e: Pick<EntradaDia, 'permisos'>, tipo: TipoPermiso) => e.permisos.find((p) => p.tipo === tipo && p.hora)?.hora ?? null;

/** Hora de entrada y salida que aplican ese día: permiso con hora > horario especial > obra (sábado aparte). */
export const horarioDelDia = (e: Pick<EntradaDia, 'diaSemana' | 'obra' | 'especial' | 'permisos'>) => ({
  entrada: (horaPermiso(e, 'llegada_tarde') ?? e.especial?.hora_entrada ?? e.obra.hora_entrada).slice(0, 5),
  salida: (horaPermiso(e, 'salida_temprana') ?? e.especial?.hora_salida ?? (e.diaSemana === 6 ? e.obra.hora_salida_sabado : e.obra.hora_salida)).slice(0, 5),
});

export const evaluarDia = (e: EntradaDia, r: ReglasPuntos): ResultadoDia => {
  const resultado: ResultadoDia = { llegada: null, movimientos: [], novedades: [], llamados: [] };
  // Domingos y festivos son opcionales: suman si se trabaja a tiempo, nunca restan.
  const opcional = e.diaSemana === 7 || e.festivo;
  // Exime del todo: permiso de día completo o permiso del tipo sin hora.
  const permiso = (t: TipoPermiso) => e.permisos.some((p) => p.tipo === 'dias' || (p.tipo === t && !p.hora));
  const horario = horarioDelDia(e);

  if (!e.entrada) {
    if (!e.sinObra && !opcional && !e.permisos.some((p) => p.tipo === 'dias')) {
      resultado.novedades.push({ tipo: 'ausencia', descripcion: 'Asignado a la obra y sin marcación este día.' });
      resultado.llamados.push({ motivo: 'ausencia', descripcion: 'No se presentó a trabajar sin permiso registrado.' });
    }
    return resultado;
  }

  const cortes = { ...e.obra, hora_entrada: horario.entrada };
  const minutosTarde = Math.max(0, minutos(e.entrada) - minutos(horario.entrada));
  resultado.llegada = clasificarLlegada(e.entrada, cortes);

  if (minutosTarde <= e.obra.corte_puntos_min && e.salida) {
    resultado.movimientos.push({ regla: 'puntualidad_diaria', cantidad: r.puntualidad });
  }

  if (!opcional && !permiso('llegada_tarde') && minutosTarde > e.obra.corte_tarde_min) {
    const resta = Math.min((minutosTarde - e.obra.corte_tarde_min) * r.tardanzaPorMinuto, r.tardanzaTope);
    resultado.movimientos.push({ regla: 'tardanza_minuto', cantidad: -resta });
    resultado.novedades.push({ tipo: 'tardanza', descripcion: `Entró a las ${e.entrada} (${minutosTarde} min después de las ${horario.entrada}).` });
    if (minutosTarde > e.obra.corte_grave_min) {
      const limite = minutos(horario.entrada) + e.obra.corte_grave_min;
      const hhmm = `${String(Math.floor(limite / 60)).padStart(2, '0')}:${String(limite % 60).padStart(2, '0')}`;
      resultado.llamados.push({
        motivo: 'tardanza_grave',
        descripcion: `Llegó a las ${e.entrada}. La hora de entrada era las ${horario.entrada} y el límite sin llamado de atención, las ${hhmm}.`,
      });
    }
  }

  if (!e.salida) {
    if (!opcional) {
      resultado.novedades.push({ tipo: 'sin_salida', descripcion: 'Marcó entrada y no marcó salida.' });
      resultado.llamados.push({ motivo: 'sin_salida', descripcion: 'No registró la salida de la jornada.' });
    }
    return resultado;
  }

  const minutosTemprano = Math.max(0, minutos(horario.salida) - minutos(e.salida));
  if (minutosTemprano > 0 && !opcional && !permiso('salida_temprana')) {
    resultado.movimientos.push({ regla: 'salida_temprana_minuto', cantidad: -Math.min(minutosTemprano * r.salidaPorMinuto, r.salidaTope) });
    resultado.llamados.push({ motivo: 'salida_temprana', descripcion: `Salió a las ${e.salida}, antes de las ${horario.salida}, sin permiso.` });
  }
  return resultado;
};
