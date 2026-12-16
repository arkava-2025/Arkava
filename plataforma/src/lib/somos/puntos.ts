/** Cómo ve el empleado sus puntos: en qué tramo va y su historial explicado. */
import { hoyBogota } from '@/lib/fechas';
import type { ObraHorario, ReglasPuntos } from '@/lib/reglas/jornada';
import type { TramoEscala } from '@/lib/reglas/valor';


export interface Progreso {
  /** 0 = sin puntos; 1…3 = tramo de la escala. */
  tramo: number;
  /** Cuánto vale en pesos el último punto ganado (o el primero, si no hay). */
  valorPunto: number;
  /** Puntos que faltan para el siguiente tramo (0 en el tope). */
  faltan: number;
  /** Valor por punto del siguiente tramo; null en el tope. */
  siguienteValor: number | null;
  /** Porcentaje del tope de 2.400. */
  porcentaje: number;
}

export const progresoTramos = (saldo: number, escala: TramoEscala[]): Progreso => {
  const tramos = [...escala].sort((a, b) => a.desde - b.desde);
  if (tramos.length === 0) return { tramo: 0, valorPunto: 0, faltan: 0, siguienteValor: null, porcentaje: 0 };
  const i = tramos.findIndex((t) => saldo >= t.desde && saldo <= t.hasta);
  const tramo = saldo <= 0 ? 0 : i === -1 ? tramos.length : i + 1;
  const siguiente = tramos[tramo] ?? null;
  const tope = tramos[tramos.length - 1].hasta;
  return {
    tramo,
    valorPunto: tramos[Math.max(tramo - 1, 0)].valor_por_punto,
    faltan: siguiente ? siguiente.desde - saldo : 0,
    siguienteValor: siguiente ? siguiente.valor_por_punto : null,
    porcentaje: Math.round((Math.min(Math.max(saldo, 0), tope) / tope) * 100),
  };
};

export interface MovimientoEmpleado {
  cantidad: number;
  /** Lo que pidió la regla antes del tope de 2.400. */
  solicitado: number | null;
  tipo: string;
  /** Código de la regla (puntualidad_diaria, tardanza_minuto…). */
  regla: string | null;
  referencia: string | null;
  motivo: string | null;
  anulado: boolean;
  creado_en: string;
}

export interface RenglonHistorial {
  fecha: string;
  puntos: number;
  detalle: string[];
}

const conSigno = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

const explicar = (m: MovimientoEmpleado): string => {
  switch (m.regla) {
    case 'puntualidad_diaria':
      if (m.cantidad === 0) return 'Llegaste a tiempo y marcaste la salida, pero estás en el tope de 2.400: ese día no suma';
      if (m.solicitado !== null && m.cantidad < m.solicitado) return `Llegaste a tiempo y marcaste la salida: ${conSigno(m.cantidad)} (llegaste al tope de 2.400)`;
      return `Llegaste a tiempo y marcaste la salida: ${conSigno(m.cantidad)}`;
    case 'tardanza_minuto':
      return `Llegaste tarde: ${conSigno(m.cantidad)}`;
    case 'salida_temprana_minuto':
      return `Saliste antes de la hora sin permiso: ${conSigno(m.cantidad)}`;
  }
  switch (m.tipo) {
    case 'ajuste':
      return `Ajuste de administración: ${m.motivo ?? ''}`.trim();
    case 'vencimiento':
      return `Vencieron los puntos de ${m.referencia?.slice(12, 16) ?? ''}`.trim();
    case 'liquidacion_retiro':
      return 'Liquidación de tus puntos por retiro';
    case 'canje':
      return `Canje${m.motivo ? `: ${m.motivo}` : ''}`;
    case 'reverso':
      if (m.referencia?.startsWith('canje:')) return `Te devolvimos los puntos${m.motivo ? `: ${m.motivo.toLowerCase()}` : ''}`;
      return `Corrección${m.motivo ? `: ${m.motivo}` : ''}`;
    default:
      return `Corrección${m.motivo ? `: ${m.motivo}` : ''}`;
  }
};

/**
 * Un renglón por jornada con el neto del día (las correcciones se compensan y no
 * se muestran) y uno por cada ajuste, vencimiento, liquidación o canje. La suma
 * de los renglones es el saldo. Más reciente primero.
 */
export const historialEmpleado = (movimientos: MovimientoEmpleado[]): RenglonHistorial[] => {
  const dias = new Map<string, MovimientoEmpleado[]>();
  const otros: RenglonHistorial[] = [];
  for (const m of movimientos) {
    if (m.referencia?.startsWith('jornada:')) {
      const fecha = m.referencia.slice(8);
      dias.set(fecha, [...(dias.get(fecha) ?? []), m]);
    } else {
      otros.push({ fecha: hoyBogota(new Date(m.creado_en)), puntos: m.cantidad, detalle: [explicar(m)] });
    }
  }
  const jornadas: RenglonHistorial[] = [];
  for (const [fecha, ms] of dias) {
    const vigentes = ms.filter((m) => !m.anulado && m.tipo !== 'reverso').sort((a, b) => b.cantidad - a.cantidad);
    const puntos = ms.reduce((t, m) => t + m.cantidad, 0);
    if (puntos === 0 && vigentes.length === 0) continue;
    jornadas.push({ fecha, puntos, detalle: vigentes.map(explicar) });
  }
  return [...jornadas, ...otros].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
};

const mas = (hhmm: string, min: number) => {
  const [h, m] = hhmm.split(':').map(Number);
  const t = h * 60 + m + min;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

/** Las reglas de puntos con la hora y los cortes de la obra del empleado. */
export const reglasEnPalabras = (obra: ObraHorario, r: ReglasPuntos): string[] => {
  const puntos = mas(obra.hora_entrada.slice(0, 5), obra.corte_puntos_min);
  const tarde = mas(obra.hora_entrada.slice(0, 5), obra.corte_tarde_min);
  return [
    `Llegar hasta las ${puntos} y marcar la salida: +${r.puntualidad} por día.`,
    `Llegar entre las ${puntos} y las ${tarde}: no suma ni resta.`,
    `Después de las ${tarde} resta ${r.tardanzaPorMinuto} punto por cada minuto (máximo ${r.tardanzaTope}). Ejemplo: llegar a las ${mas(tarde, 5)} resta ${Math.min(5 * r.tardanzaPorMinuto, r.tardanzaTope)}.`,
    `Salir antes de la hora sin permiso resta ${r.salidaPorMinuto} punto por minuto (máximo ${r.salidaTope}).`,
    'Con un permiso aprobado no se resta.',
  ];
};
