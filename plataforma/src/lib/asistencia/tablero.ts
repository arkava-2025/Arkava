/**
 * Tablero de admin: resumen de asistencia de un mes y destajo por obra. Puro, a partir
 * de las filas del tablero semanal (las mismas reglas de llegada que la tablet y el
 * cierre), para probar cada caso.
 */
import type { Celda, FilaSemana } from './semana';

export interface ResumenDia {
  fecha: string;
  laborable: boolean;
  conEntrada: number;
  aTiempo: number;
  tardes: number;
  ausentes: number;
  /** % a tiempo entre quienes llegaron (sin las de revisión); null sin llegadas. */
  puntualidad: number | null;
}

export interface ResumenObra {
  obra: string;
  personas: number;
  jornadas: number;
  aTiempo: number;
  tardes: number;
  sinSalida: number;
  puntualidad: number | null;
}

export interface ResumenPersona {
  empleado_id: string;
  nombre: string;
  trabajados: number;
  tardes: number;
  ausencias: number;
  sinSalida: number;
}

export interface ResumenMes {
  trabajados: number;
  aTiempo: number;
  tardes: number;
  muyTarde: number;
  ausencias: number;
  permisos: number;
  sinSalida: number;
  enRevision: number;
  /** % de días laborales con entrada entre los que debía venir (sin permisos). */
  asistencia: number | null;
  /** % de llegadas a tiempo en días laborales. */
  puntualidad: number | null;
  porDia: ResumenDia[];
  porObra: ResumenObra[];
  /** Con tardanzas, ausencias o salidas sin marcar, de más a menos. */
  aAtender: ResumenPersona[];
  /** Trabajaron en el mes sin tardanzas, ausencias ni salidas sin marcar. */
  puntuales: ResumenPersona[];
}

const porcentaje = (parte: number, total: number) => (total ? Math.round((parte / total) * 1000) / 10 : null);
const esTarde = (c: Celda) => c.estado === 'tarde' || c.estado === 'muy_tarde';

export const resumenMes = (filas: FilaSemana[], festivos: string[]): ResumenMes => {
  const fest = new Set(festivos);
  const laborable = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay() !== 0 && !fest.has(fecha);
  const celdas = filas.flatMap((f) => f.celdas.map((c) => ({ ...c, empleado_id: f.empleado_id })));
  const enLaboral = celdas.filter((c) => laborable(c.fecha));
  const cuenta = (lista: typeof celdas, f: (c: Celda) => boolean) => lista.filter(f).length;

  const trabajadosLaborales = cuenta(enLaboral, (c) => !!c.entrada);
  const aTiempo = cuenta(enLaboral, (c) => c.estado === 'a_tiempo');
  const tardes = cuenta(enLaboral, esTarde);
  const ausencias = cuenta(enLaboral, (c) => c.estado === 'ausente');

  const fechas = [...new Set(celdas.map((c) => c.fecha))].sort();
  const porDia = fechas.map((fecha): ResumenDia => {
    const delDia = celdas.filter((c) => c.fecha === fecha);
    const at = cuenta(delDia, (c) => c.estado === 'a_tiempo');
    const ta = cuenta(delDia, esTarde);
    return {
      fecha,
      laborable: laborable(fecha),
      conEntrada: cuenta(delDia, (c) => !!c.entrada),
      aTiempo: at,
      tardes: ta,
      ausentes: cuenta(delDia, (c) => c.estado === 'ausente'),
      puntualidad: laborable(fecha) ? porcentaje(at, at + ta) : null,
    };
  });

  const obras = new Map<string, { personas: Set<string>; jornadas: number; aTiempo: number; tardes: number; sinSalida: number }>();
  for (const c of celdas.filter((x) => x.entrada && x.obra)) {
    const o = obras.get(c.obra!) ?? { personas: new Set(), jornadas: 0, aTiempo: 0, tardes: 0, sinSalida: 0 };
    o.personas.add(c.empleado_id);
    o.jornadas++;
    if (c.sinSalida) o.sinSalida++;
    if (laborable(c.fecha)) {
      if (c.estado === 'a_tiempo') o.aTiempo++;
      if (esTarde(c)) o.tardes++;
    }
    obras.set(c.obra!, o);
  }

  const personas = filas.map((f): ResumenPersona => {
    const lab = f.celdas.filter((c) => laborable(c.fecha));
    return {
      empleado_id: f.empleado_id,
      nombre: f.nombre,
      trabajados: f.celdas.filter((c) => c.entrada).length,
      tardes: lab.filter(esTarde).length,
      ausencias: lab.filter((c) => c.estado === 'ausente').length,
      sinSalida: f.celdas.filter((c) => c.sinSalida).length,
    };
  });
  const problemas = (p: ResumenPersona) => p.tardes + p.ausencias + p.sinSalida;

  return {
    trabajados: cuenta(celdas, (c) => !!c.entrada),
    aTiempo,
    tardes,
    muyTarde: cuenta(enLaboral, (c) => c.estado === 'muy_tarde'),
    ausencias,
    permisos: cuenta(celdas, (c) => c.estado === 'permiso'),
    sinSalida: cuenta(celdas, (c) => c.sinSalida),
    enRevision: cuenta(celdas, (c) => c.estado === 'revision'),
    asistencia: porcentaje(trabajadosLaborales, trabajadosLaborales + ausencias),
    puntualidad: porcentaje(aTiempo, aTiempo + tardes),
    porDia,
    porObra: [...obras]
      .map(([obra, o]) => ({ obra, personas: o.personas.size, jornadas: o.jornadas, aTiempo: o.aTiempo, tardes: o.tardes, sinSalida: o.sinSalida, puntualidad: porcentaje(o.aTiempo, o.aTiempo + o.tardes) }))
      .sort((a, b) => b.jornadas - a.jornadas || a.obra.localeCompare(b.obra, 'es')),
    aAtender: personas
      .filter((p) => problemas(p) > 0)
      .sort((a, b) => problemas(b) - problemas(a) || b.ausencias - a.ausencias || a.nombre.localeCompare(b.nombre, 'es')),
    puntuales: personas.filter((p) => p.trabajados > 0 && problemas(p) === 0).sort((a, b) => b.trabajados - a.trabajados || a.nombre.localeCompare(b.nombre, 'es')),
  };
};

export interface ActividadObra {
  proyecto_id: string;
  obra: string;
  cantidad_meta: number | null;
  valor_unitario: number | null;
}

export interface AvanceObra {
  proyecto_id: string;
  estado: 'reportado' | 'medido' | 'con_diferencia' | 'rechazado' | 'liquidado';
  cantidad_medida: number | null;
  valor_unitario: number | null;
}

export interface DestajoObra {
  proyecto_id: string;
  obra: string;
  /** Meta × valor de las actividades con ambos datos. */
  presupuesto: number;
  /** Lo medido valorizado (medido, con diferencia o ya pagado). */
  medido: number;
  ejecutado: number | null;
  porMedir: number;
  /** Actividades sin meta o sin valor: no entran al presupuesto. */
  sinPresupuesto: number;
}

export const destajoPorObra = (actividades: ActividadObra[], avances: AvanceObra[]): DestajoObra[] => {
  const obras = new Map<string, DestajoObra>();
  const de = (proyecto_id: string, obra = '') =>
    obras.get(proyecto_id) ?? obras.set(proyecto_id, { proyecto_id, obra, presupuesto: 0, medido: 0, ejecutado: null, porMedir: 0, sinPresupuesto: 0 }).get(proyecto_id)!;
  for (const a of actividades) {
    const o = de(a.proyecto_id, a.obra);
    if (a.cantidad_meta && a.valor_unitario) o.presupuesto += a.cantidad_meta * a.valor_unitario;
    else o.sinPresupuesto++;
  }
  for (const a of avances) {
    if (!obras.has(a.proyecto_id)) continue;
    const o = de(a.proyecto_id);
    if (a.estado === 'reportado') o.porMedir++;
    else if (a.estado !== 'rechazado' && a.cantidad_medida !== null && a.valor_unitario !== null) o.medido += a.cantidad_medida * a.valor_unitario;
  }
  return [...obras.values()]
    .map((o) => ({ ...o, presupuesto: Math.round(o.presupuesto), medido: Math.round(o.medido), ejecutado: porcentaje(o.medido, o.presupuesto) }))
    .sort((a, b) => a.obra.localeCompare(b.obra, 'es'));
};

/** Días de un mes 'YYYY-MM'. */
export const diasDelMes = (mes: string): string[] => {
  const [a, m] = mes.split('-').map(Number);
  const n = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`);
};

export const mesVecino = (mes: string, delta: number): string => {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
};
