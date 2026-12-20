/** Cómo ve el empleado sus puntos: en qué tramo va y su historial explicado. */
import { hoyBogota } from '@/lib/fechas';
import type { ObraHorario, ReglasPuntos } from '@/lib/reglas/jornada';
import type { TramoEscala } from '@/lib/reglas/valor';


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

export interface ReglaVisible {
  tono: 'suma' | 'neutro' | 'resta';
  /** Lo que se gana o se pierde, corto: "+10", "0", "−1 por minuto". */
  valor: string;
  titulo: string;
  detalle: string;
}

/** Las reglas de puntos como tarjetas, con la hora y los cortes de la obra del empleado. */
export const reglasVisibles = (obra: ObraHorario, r: ReglasPuntos): ReglaVisible[] => {
  const puntos = mas(obra.hora_entrada.slice(0, 5), obra.corte_puntos_min);
  const tarde = mas(obra.hora_entrada.slice(0, 5), obra.corte_tarde_min);
  return [
    { tono: 'suma', valor: `+${r.puntualidad}`, titulo: 'Llega a tiempo y marca tu salida', detalle: `Entrada hasta las ${puntos}. Cada día que cumplas.` },
    { tono: 'neutro', valor: '0', titulo: `Llegas entre las ${puntos} y las ${tarde}`, detalle: 'Ese día no suma ni resta.' },
    {
      tono: 'resta',
      valor: `−${r.tardanzaPorMinuto} / min`,
      titulo: `Llegas después de las ${tarde}`,
      detalle: `Máximo −${r.tardanzaTope} al día. Ejemplo: a las ${mas(tarde, 5)} pierdes ${Math.min(5 * r.tardanzaPorMinuto, r.tardanzaTope)}.`,
    },
    { tono: 'resta', valor: `−${r.salidaPorMinuto} / min`, titulo: 'Sales antes de la hora sin permiso', detalle: `Máximo −${r.salidaTope} al día.` },
    { tono: 'suma', valor: 'Suma', titulo: 'Domingos y festivos', detalle: 'Si trabajas y llegas a tiempo suman; nunca restan.' },
    { tono: 'neutro', valor: 'Sin resta', titulo: 'Con un permiso aprobado', detalle: 'Pídelo en Permisos y ese día no pierdes puntos.' },
  ];
};

export interface MetaPuntos {
  /** Puntos de la meta (el final de cada tramo). */
  puntos: number;
  /** Cuánto valen en pesos los puntos al llegar a la meta. */
  valor: number;
  estado: 'lograda' | 'en_curso' | 'pendiente';
  /** Puntos que faltan (0 si ya se logró). */
  faltan: number;
  /** Avance de 0 a 100 dentro de esta meta (desde la anterior). */
  avance: number;
}

/** Las metas son el final de cada tramo: 800, 1.600 y 2.400 puntos con su valor. */
export const metasPuntos = (saldo: number, escala: TramoEscala[]): MetaPuntos[] => {
  const tramos = [...escala].sort((a, b) => a.desde - b.desde);
  let anterior = 0;
  let enCurso = false;
  return tramos.map((t) => {
    const valor = tramos.reduce((v, x) => v + Math.max(0, Math.min(t.hasta, x.hasta) - (x.desde - 1)) * x.valor_por_punto, 0);
    const lograda = saldo >= t.hasta;
    const estado: MetaPuntos['estado'] = lograda ? 'lograda' : enCurso ? 'pendiente' : 'en_curso';
    if (!lograda) enCurso = true;
    const avance = lograda ? 100 : estado === 'en_curso' ? Math.round((Math.max(0, saldo - anterior) / (t.hasta - anterior)) * 100) : 0;
    const meta = { puntos: t.hasta, valor, estado, faltan: lograda ? 0 : t.hasta - Math.max(saldo, 0), avance };
    anterior = t.hasta;
    return meta;
  });
};
