import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { escalaVigente } from '@/lib/db/puntos';
import { leerParametro } from '@/lib/db/cierre';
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
        .select('cantidad, tipo, referencia, motivo, anulado_por, creado_en, puntos_reglas(codigo)')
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
  ausencia: boolean;
}

/** Jornadas desde una fecha: marcaciones (sin las rechazadas) y ausencias que registró el sistema. */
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
      .select('fecha, proyectos(nombre)')
      .eq('empleado_id', empleadoId)
      .eq('tipo', 'ausencia')
      .neq('estado', 'descartada')
      .gte('fecha', desde)
      .limit(200),
  ]);
  const dias = new Map<string, JornadaEmpleado>();
  const dia = (fecha: string, obra: string | null) =>
    dias.get(fecha) ?? dias.set(fecha, { fecha, obra, entrada: null, salida: null, enRevision: false, ausencia: false }).get(fecha)!;
  for (const m of revisar(marcas) as unknown as { fecha: string; tipo: 'entrada' | 'salida'; hora: string; estado: string; proyectos: { nombre: string } | null }[]) {
    const d = dia(m.fecha, m.proyectos?.nombre ?? null);
    d[m.tipo] = m.hora;
    if (m.estado === 'en_revision') d.enRevision = true;
  }
  for (const a of revisar(ausencias) as unknown as { fecha: string; proyectos: { nombre: string } | null }[]) {
    const d = dia(a.fecha, a.proyectos?.nombre ?? null);
    if (!d.entrada) d.ausencia = true;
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
