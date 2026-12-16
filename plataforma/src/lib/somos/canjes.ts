/** Reglas del canje de puntos (parametros.canjes) y si hoy se puede canjear. Puro, para probarlo. */

export interface VentanaCanje {
  /** 'MM-DD' */
  desde: string;
  hasta: string;
}

export interface ReglasCanjes {
  habilitados: boolean;
  ventanas: VentanaCanje[];
  /** Con el saldo en el tope (2.400) se canjea en cualquier momento. */
  libre_en_tope: boolean;
  /** Puntos mínimos para canjear; null = sin mínimo. */
  minimo: number | null;
}

export const TOPE_PUNTOS = 2400;
const MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const normalizarReglasCanjes = (v: unknown): ReglasCanjes => {
  const r = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const ventanas = Array.isArray(r.ventanas)
    ? r.ventanas.filter((x): x is VentanaCanje => !!x && typeof x === 'object' && MMDD.test(String((x as VentanaCanje).desde)) && MMDD.test(String((x as VentanaCanje).hasta)))
    : [];
  return {
    habilitados: r.habilitados === true,
    ventanas,
    libre_en_tope: r.libre_en_tope === true,
    minimo: typeof r.minimo === 'number' && r.minimo > 0 ? r.minimo : null,
  };
};

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const textoDia = (mmdd: string) => `${Number(mmdd.slice(3))} de ${MESES[Number(mmdd.slice(0, 2)) - 1]}`;
export const textoVentana = (v: VentanaCanje) => `${textoDia(v.desde)} al ${textoDia(v.hasta)}`;

/** Ventanas escritas en admin, una por línea: "18/03 - 31/03" (día/mes). */
export const leerVentanas = (texto: string): { ventanas: VentanaCanje[] } | { error: string } => {
  const ventanas: VentanaCanje[] = [];
  for (const linea of texto.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = linea.match(/^(\d{1,2})\/(\d{1,2})\s*(?:-|al|a)\s*(\d{1,2})\/(\d{1,2})$/i);
    const fecha = (d?: string, mes?: string) => `${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (!m) return { error: `No entiendo "${linea}". Escribe cada ventana como 18/03 - 31/03.` };
    const v = { desde: fecha(m[1], m[2]), hasta: fecha(m[3], m[4]) };
    const valida = (x: string) => MMDD.test(x) && !Number.isNaN(Date.parse(`2028-${x}T12:00:00Z`)) && new Date(`2028-${x}T12:00:00Z`).toISOString().slice(5, 10) === x;
    if (!valida(v.desde) || !valida(v.hasta)) return { error: `Fecha inválida en "${linea}".` };
    if (v.hasta < v.desde) return { error: `En "${linea}" la ventana termina antes de empezar (no puede pasar de un año al otro).` };
    ventanas.push(v);
  }
  return { ventanas: ventanas.sort((a, b) => a.desde.localeCompare(b.desde)) };
};

export type EstadoCanje =
  | { puede: true; porTope: boolean; ventana: VentanaCanje | null }
  | { puede: false; razon: 'apagado' | 'sin_saldo' | 'minimo' | 'fuera'; proxima: VentanaCanje | null };

/** Misma regla que puede_canjear en la base. `hoy` es 'YYYY-MM-DD' de Bogotá. */
export const estadoCanje = (r: ReglasCanjes, saldo: number, hoy: string): EstadoCanje => {
  const dia = hoy.slice(5, 10);
  const ventana = r.ventanas.find((v) => dia >= v.desde && dia <= v.hasta) ?? null;
  const proxima = r.ventanas.find((v) => v.desde > dia) ?? r.ventanas[0] ?? null;
  if (!r.habilitados) return { puede: false, razon: 'apagado', proxima: null };
  if (saldo <= 0) return { puede: false, razon: 'sin_saldo', proxima };
  if (r.minimo && saldo < r.minimo) return { puede: false, razon: 'minimo', proxima };
  if (ventana) return { puede: true, porTope: false, ventana };
  if (r.libre_en_tope && saldo >= TOPE_PUNTOS) return { puede: true, porTope: true, ventana: null };
  return { puede: false, razon: 'fuera', proxima };
};
