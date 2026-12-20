import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { armarDias, restarDias, type DatosCierre } from '@/lib/reglas/dias';
export { fechasPorCerrar } from '@/lib/reglas/dias';
import { evaluarDia, REGLAS_POR_DEFECTO, type ObraHorario, type ReglasPuntos } from '@/lib/reglas/jornada';
import { hoyBogota } from '@/lib/fechas';

/**
 * Cierre de jornadas: carga los datos de un rango de fechas, evalúa cada día con
 * el motor y lo aplica en la base (idempotente). Solo días ya cerrados (< hoy).
 */


export const reglasVigentes = async (): Promise<ReglasPuntos> => {
  const filas = revisar(await supabaseAdmin().from('puntos_reglas').select('codigo, puntos, tope, activa')) as {
    codigo: string;
    puntos: number;
    tope: number | null;
    activa: boolean;
  }[];
  const r = (c: string) => filas.find((f) => f.codigo === c && f.activa);
  return {
    puntualidad: r('puntualidad_diaria')?.puntos ?? 0,
    tardanzaPorMinuto: Math.abs(r('tardanza_minuto')?.puntos ?? 0),
    tardanzaTope: r('tardanza_minuto')?.tope ?? REGLAS_POR_DEFECTO.tardanzaTope,
    salidaPorMinuto: Math.abs(r('salida_temprana_minuto')?.puntos ?? 0),
    salidaTope: r('salida_temprana_minuto')?.tope ?? REGLAS_POR_DEFECTO.salidaTope,
  };
};

export const leerParametro = async <T>(clave: string): Promise<T | null> => {
  const fila = revisar(await supabaseAdmin().from('parametros').select('valor').eq('clave', clave).maybeSingle()) as { valor: T } | null;
  return fila?.valor ?? null;
};

/** Trae todas las filas de una consulta en páginas de 1.000 (el límite por defecto de Supabase). */
const todas = async <T>(consulta: (desde: number, hasta: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> => {
  const filas: T[] = [];
  for (let desde = 0; ; desde += 1000) {
    const pagina = revisar(await consulta(desde, desde + 999)) as T[];
    filas.push(...pagina);
    if (pagina.length < 1000) return filas;
  }
};

const cargarDatos = async (desde: string, hasta: string, empleadoId?: string): Promise<DatosCierre> => {
  const db = supabaseAdmin();
  const empleados = () => {
    let q = db.from('empleados').select('id, fecha_ingreso, fecha_retiro').neq('estado', 'inactivo').or(`fecha_retiro.is.null,fecha_retiro.gte.${desde}`);
    if (empleadoId) q = q.eq('id', empleadoId);
    return q.order('id');
  };
  const marcaciones = () => {
    let q = db.from('marcaciones').select('empleado_id, proyecto_id, fecha, tipo, hora, estado').gte('fecha', desde).lte('fecha', hasta).neq('estado', 'rechazada');
    if (empleadoId) q = q.eq('empleado_id', empleadoId);
    return q.order('id');
  };
  let qEsp = db.from('horarios_especiales').select('empleado_id, dias_semana, hora_entrada, hora_salida, desde, hasta').lte('desde', hasta);
  let qPerm = db.from('permisos').select('empleado_id, tipo, fecha_inicio, fecha_fin, hora').eq('estado', 'aprobada').lte('fecha_inicio', hasta).gte('fecha_fin', desde);
  // Una incapacidad aprobada cuenta como permiso de día completo.
  let qInc = db.from('incapacidades').select('empleado_id, fecha_inicio, fecha_fin').eq('estado', 'aprobada').lte('fecha_inicio', hasta).gte('fecha_fin', desde);
  const asignaciones = () => {
    let q = db.from('asignaciones').select('id, empleado_id, proyecto_id, desde, hasta').lte('desde', hasta).or(`hasta.is.null,hasta.gte.${desde}`);
    if (empleadoId) q = q.eq('empleado_id', empleadoId);
    return q.order('id');
  };
  if (empleadoId) {
    qEsp = qEsp.eq('empleado_id', empleadoId);
    qPerm = qPerm.eq('empleado_id', empleadoId);
    qInc = qInc.eq('empleado_id', empleadoId);
  }
  const [emps, asig, marc, festivos, especiales, permisos, incapacidades, obras, arranque] = await Promise.all([
    todas<DatosCierre['empleados'][number]>((a, b) => empleados().range(a, b)),
    todas<DatosCierre['asignaciones'][number]>((a, b) => asignaciones().range(a, b)),
    todas<DatosCierre['marcaciones'][number]>((a, b) => marcaciones().range(a, b)),
    db.from('festivos').select('fecha').gte('fecha', desde).lte('fecha', hasta),
    qEsp,
    qPerm,
    qInc,
    db.from('proyectos').select('id, hora_entrada, hora_salida, hora_salida_sabado, corte_puntos_min, corte_tarde_min, corte_grave_min'),
    leerParametro<string>('puntos_arranque'),
  ]);
  const obrasMap: Record<string, ObraHorario> = {};
  for (const o of revisar(obras) as (ObraHorario & { id: string })[]) {
    obrasMap[o.id] = { ...o, hora_entrada: o.hora_entrada.slice(0, 5), hora_salida: o.hora_salida.slice(0, 5), hora_salida_sabado: o.hora_salida_sabado.slice(0, 5) };
  }
  return {
    empleados: emps,
    asignaciones: asig,
    marcaciones: marc,
    festivos: (revisar(festivos) as { fecha: string }[]).map((f) => f.fecha),
    especiales: (revisar(especiales) as DatosCierre['especiales']).map((h) => ({
      ...h,
      hora_entrada: h.hora_entrada?.slice(0, 5) ?? null,
      hora_salida: h.hora_salida?.slice(0, 5) ?? null,
    })),
    permisos: [
      ...(revisar(permisos) as DatosCierre['permisos']).map((p) => ({ ...p, hora: p.hora?.slice(0, 5) ?? null })),
      ...(revisar(incapacidades) as { empleado_id: string; fecha_inicio: string; fecha_fin: string }[]).map((i) => ({ ...i, tipo: 'dias' as const, hora: null })),
    ],
    obras: obrasMap,
    arranque: typeof arranque === 'string' ? arranque : null,
  };
};

/** Evalúa y aplica un conjunto de días. Devuelve cuántas jornadas se aplicaron. */
export const ejecutarCierre = async (fechas: string[], empleadoId?: string): Promise<number> => {
  const hoy = hoyBogota();
  const cerradas = fechas.filter((f) => f < hoy).sort();
  if (cerradas.length === 0) return 0;
  const [datos, reglas] = await Promise.all([cargarDatos(cerradas[0], cerradas[cerradas.length - 1], empleadoId), reglasVigentes()]);
  const dias = armarDias(cerradas, datos).filter((d) => !empleadoId || d.empleado === empleadoId);
  const lote = dias.map((d) => {
    const r = evaluarDia(d.entrada, reglas);
    return { empleado: d.empleado, fecha: d.fecha, proyecto: d.proyecto, prueba: d.prueba, movimientos: r.movimientos, novedades: r.novedades, llamados: r.llamados };
  });
  for (let i = 0; i < lote.length; i += 100) {
    revisar(await supabaseAdmin().rpc('aplicar_jornadas', { p: lote.slice(i, i + 100) }));
  }
  return lote.length;
};

/** Recalcula un día de un empleado (tras revisar una marcación o registrar un permiso). */
export const recalcularJornada = (empleadoId: string, fecha: string) => ejecutarCierre([fecha], empleadoId);

/**
 * Recalcula un rango de días de un empleado (permisos e incapacidades). Solo días ya
 * cerrados y, si el rango es largo, los 62 más recientes (los que más importan).
 */
export const recalcularRango = (empleadoId: string, desde: string, hasta: string) => {
  const ayer = restarDias(hoyBogota(), 1);
  const fin = hasta < ayer ? hasta : ayer;
  const inicio = desde > restarDias(fin, 61) ? desde : restarDias(fin, 61);
  const fechas: string[] = [];
  for (let f = inicio; f <= fin; f = restarDias(f, -1)) fechas.push(f);
  return ejecutarCierre(fechas, empleadoId);
};

/** Última corrida del cierre nocturno registrada en auditoría (para el aviso de salud). */
export const ultimaCorridaCierre = async (): Promise<{ en: string; errores: Record<string, string> } | null> => {
  const fila = revisar(
    await supabaseAdmin().from('auditoria').select('en, datos').eq('accion', 'cierre_diario').order('en', { ascending: false }).limit(1).maybeSingle(),
  ) as { en: string; datos: { errores?: Record<string, string> } | null } | null;
  return fila ? { en: fila.en, errores: fila.datos?.errores ?? {} } : null;
};

/** Fecha de la primera marcación registrada (desde cuándo se usa la plataforma). */
export const primeraMarcacion = async (): Promise<string | null> =>
  (revisar(await supabaseAdmin().from('marcaciones').select('fecha').order('fecha').limit(1).maybeSingle()) as { fecha: string } | null)?.fecha ?? null;
