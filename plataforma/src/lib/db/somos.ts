import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { escalaVigente } from '@/lib/db/puntos';
import { leerParametro, reglasVigentes } from '@/lib/db/cierre';
import { hoyBogota } from '@/lib/fechas';
import type { ObraHorario, ReglasPuntos } from '@/lib/reglas/jornada';
import type { MovimientoEmpleado } from '@/lib/somos/puntos';
import type { TramoEscala } from '@/lib/reglas/valor';

/**
 * Lo que ve el empleado en Somos Arkava. Cada función recibe el id de la sesión
 * y filtra por él: nadie ve datos de otra persona.
 */

export interface ResumenEmpleado {
  saldo: number;
  saldoPrueba: number;
  escala: TramoEscala[];
  arranque: string | null;
}

export const resumenEmpleado = async (empleadoId: string): Promise<ResumenEmpleado> => {
  const [fila, escala, arranque] = await Promise.all([
    supabaseAdmin().from('puntos_saldos').select('saldo, saldo_prueba').eq('empleado_id', empleadoId).maybeSingle(),
    escalaVigente(),
    leerParametro<string>('puntos_arranque'),
  ]);
  const s = revisar(fila) as { saldo: number; saldo_prueba: number } | null;
  return { saldo: Number(s?.saldo ?? 0), saldoPrueba: Number(s?.saldo_prueba ?? 0), escala, arranque: typeof arranque === 'string' ? arranque : null };
};

/** Movimientos reales (no de prueba), todos: el historial suma el saldo. */
export const movimientosEmpleado = async (empleadoId: string): Promise<MovimientoEmpleado[]> => {
  const filas: MovimientoEmpleado[] = [];
  for (let desde = 0; ; desde += 1000) {
    const pagina = revisar(
      await supabaseAdmin()
        .from('puntos_movimientos')
        .select('cantidad, solicitado, tipo, referencia, motivo, anulado_por, creado_en, puntos_reglas(codigo)')
        .eq('empleado_id', empleadoId)
        .eq('prueba', false)
        .order('creado_en')
        .order('id')
        .range(desde, desde + 999),
    ) as unknown as (Omit<MovimientoEmpleado, 'regla' | 'anulado'> & { anulado_por: string | null; puntos_reglas: { codigo: string } | null })[];
    filas.push(...pagina.map(({ anulado_por, puntos_reglas, ...m }) => ({ ...m, regla: puntos_reglas?.codigo ?? null, anulado: anulado_por !== null })));
    if (pagina.length < 1000) return filas;
  }
};

export interface JornadaEmpleado {
  fecha: string;
  obra: string | null;
  entrada: string | null;
  salida: string | null;
  enRevision: boolean;
  /** Ausencia registrada (por el sistema o el encargado); 'justificada' si admin la resolvió. */
  ausencia: false | 'sin_justificar' | 'justificada';
}

/** Jornadas desde una fecha: marcaciones (sin las rechazadas) y ausencias no descartadas. */
export const jornadasEmpleado = async (empleadoId: string, desde: string): Promise<JornadaEmpleado[]> => {
  const db = supabaseAdmin();
  const [marcas, ausencias] = await Promise.all([
    db
      .from('marcaciones')
      .select('fecha, tipo, hora, estado, proyectos(nombre)')
      .eq('empleado_id', empleadoId)
      .gte('fecha', desde)
      .neq('estado', 'rechazada')
      .order('hora')
      .limit(500),
    db
      .from('novedades')
      .select('fecha, estado, proyectos(nombre)')
      .eq('empleado_id', empleadoId)
      .eq('tipo', 'ausencia')
      .neq('estado', 'descartada')
      .gte('fecha', desde)
      .limit(200),
  ]);
  const dias = new Map<string, JornadaEmpleado>();
  const dia = (fecha: string, obra: string | null) =>
    dias.get(fecha) ?? dias.set(fecha, { fecha, obra, entrada: null, salida: null, enRevision: false, ausencia: false as JornadaEmpleado['ausencia'] }).get(fecha)!;
  for (const m of revisar(marcas) as unknown as { fecha: string; tipo: 'entrada' | 'salida'; hora: string; estado: string; proyectos: { nombre: string } | null }[]) {
    const d = dia(m.fecha, m.proyectos?.nombre ?? null);
    d[m.tipo] = m.hora;
    if (m.estado === 'en_revision') d.enRevision = true;
  }
  for (const a of revisar(ausencias) as unknown as { fecha: string; estado: string; proyectos: { nombre: string } | null }[]) {
    const d = dia(a.fecha, a.proyectos?.nombre ?? null);
    if (!d.entrada) d.ausencia = a.estado === 'resuelta' ? 'justificada' : d.ausencia || 'sin_justificar';
  }
  return [...dias.values()].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
};

export interface LlamadoEmpleado {
  id: string;
  fecha: string;
  motivo: string;
  descripcion: string;
  estado: 'emitido' | 'firmado';
  documento_path: string | null;
}

/** Solo los que admin emitió (pendientes y anulados no se muestran). */
export const llamadosEmpleado = async (empleadoId: string): Promise<LlamadoEmpleado[]> =>
  revisar(
    await supabaseAdmin()
      .from('llamados_atencion')
      .select('id, fecha, motivo, descripcion, estado, documento_path')
      .eq('empleado_id', empleadoId)
      .in('estado', ['emitido', 'firmado'])
      .order('fecha', { ascending: false })
      .limit(100),
  ) as LlamadoEmpleado[];

const OBRA_POR_DEFECTO: ObraHorario = { hora_entrada: '07:00', hora_salida: '16:30', hora_salida_sabado: '12:00', corte_puntos_min: 10, corte_tarde_min: 20, corte_grave_min: 30 };

/** Horario y cortes de la obra donde está asignado hoy (o los de por defecto) y los valores de las reglas. */
export const reglasDelEmpleado = async (empleadoId: string): Promise<{ obra: ObraHorario; nombreObra: string | null; reglas: ReglasPuntos }> => {
  const hoy = hoyBogota();
  const [asignacion, reglas] = await Promise.all([
    supabaseAdmin()
      .from('asignaciones')
      .select('proyectos(nombre, hora_entrada, hora_salida, hora_salida_sabado, corte_puntos_min, corte_tarde_min, corte_grave_min)')
      .eq('empleado_id', empleadoId)
      .lte('desde', hoy)
      .or(`hasta.is.null,hasta.gte.${hoy}`)
      .limit(1)
      .maybeSingle(),
    reglasVigentes(),
  ]);
  const p = (revisar(asignacion) as unknown as { proyectos: (ObraHorario & { nombre: string }) | null } | null)?.proyectos ?? null;
  return { obra: p ?? OBRA_POR_DEFECTO, nombreObra: p?.nombre ?? null, reglas };
};

export interface ColillaEmpleado {
  id: string;
  periodo_id: string;
  inicio: string;
  fin: string;
  pagado: boolean;
  devengado: number;
  deducciones: number;
  neto: number;
}

/** Colillas cerradas de la persona (las únicas que ve en Somos), la más reciente primero. */
export const colillasEmpleado = async (empleadoId: string): Promise<ColillaEmpleado[]> =>
  (
    revisar(
      await supabaseAdmin()
        .from('nomina_liquidaciones')
        .select('id, periodo_id, devengado, deducciones, neto, nomina_periodos!inner(inicio, fin, estado)')
        .eq('empleado_id', empleadoId)
        .eq('estado', 'cerrada')
        .limit(200),
    ) as unknown as { id: string; periodo_id: string; devengado: number; deducciones: number; neto: number; nomina_periodos: { inicio: string; fin: string; estado: string } }[]
  )
    .map(({ nomina_periodos: p, ...l }) => ({
      ...l,
      inicio: p.inicio,
      fin: p.fin,
      pagado: p.estado === 'pagado',
      devengado: Number(l.devengado),
      deducciones: Number(l.deducciones),
      neto: Number(l.neto),
    }))
    .sort((a, b) => b.inicio.localeCompare(a.inicio));

/** Días que no cortan ni suman la racha: festivos, permisos de día e incapacidades aprobados, ausencias justificadas y días en revisión. */
export const diasNeutrosRacha = async (empleadoId: string, desde: string): Promise<Set<string>> => {
  const db = supabaseAdmin();
  const [festivos, permisos, incapacidades, ausencias, revision] = await Promise.all([
    db.from('festivos').select('fecha').gte('fecha', desde),
    db.from('permisos').select('fecha_inicio, fecha_fin').eq('empleado_id', empleadoId).eq('estado', 'aprobada').eq('tipo', 'dias').gte('fecha_fin', desde),
    db.from('incapacidades').select('fecha_inicio, fecha_fin').eq('empleado_id', empleadoId).eq('estado', 'aprobada').gte('fecha_fin', desde),
    db.from('novedades').select('fecha').eq('empleado_id', empleadoId).eq('tipo', 'ausencia').eq('estado', 'resuelta').gte('fecha', desde),
    db.from('marcaciones').select('fecha').eq('empleado_id', empleadoId).eq('estado', 'en_revision').gte('fecha', desde),
  ]);
  const dias = new Set<string>();
  for (const f of [...(revisar(festivos) as { fecha: string }[]), ...(revisar(ausencias) as { fecha: string }[]), ...(revisar(revision) as { fecha: string }[])]) dias.add(f.fecha);
  for (const r of [...(revisar(permisos) as { fecha_inicio: string; fecha_fin: string }[]), ...(revisar(incapacidades) as { fecha_inicio: string; fecha_fin: string }[])]) {
    for (let t = Date.parse(`${r.fecha_inicio}T12:00:00Z`); t <= Date.parse(`${r.fecha_fin}T12:00:00Z`); t += 86_400_000) dias.add(new Date(t).toISOString().slice(0, 10));
  }
  return dias;
};
