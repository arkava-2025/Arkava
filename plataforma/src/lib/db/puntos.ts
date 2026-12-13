import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { valorPuntos, type TramoEscala } from '@/lib/reglas/valor';

/** Puntos vistos desde admin: saldos, valor con la escala, pasivo, movimientos y ajustes. */

export const escalaVigente = async (): Promise<TramoEscala[]> =>
  (revisar(await supabaseAdmin().from('puntos_escala').select('desde, hasta, valor_por_punto').order('desde')) as TramoEscala[]).map((t) => ({
    ...t,
    valor_por_punto: Number(t.valor_por_punto),
  }));

export interface SaldoEmpleado {
  id: string;
  nombre: string;
  saldo: number;
  saldoPrueba: number;
  valor: number;
}

export const saldosDeEmpleados = async (): Promise<{ saldos: SaldoEmpleado[]; pasivo: number }> => {
  const db = supabaseAdmin();
  const [empleados, saldos, escala] = await Promise.all([
    db.from('empleados').select('id, nombres, apellidos').eq('estado', 'activo').order('apellidos'),
    db.from('puntos_saldos').select('empleado_id, saldo, saldo_prueba'),
    escalaVigente(),
  ]);
  const porEmpleado = new Map((revisar(saldos) as { empleado_id: string; saldo: number; saldo_prueba: number }[]).map((s) => [s.empleado_id, s]));
  const lista = (revisar(empleados) as { id: string; nombres: string; apellidos: string }[]).map((e) => {
    const s = porEmpleado.get(e.id);
    const saldo = Number(s?.saldo ?? 0);
    return { id: e.id, nombre: `${e.nombres} ${e.apellidos}`, saldo, saldoPrueba: Number(s?.saldo_prueba ?? 0), valor: valorPuntos(saldo, escala) };
  });
  return { saldos: lista, pasivo: lista.reduce((t, s) => t + s.valor, 0) };
};

export interface MovimientoPuntos {
  id: string;
  cantidad: number;
  tipo: string;
  regla: string | null;
  referencia: string | null;
  motivo: string | null;
  prueba: boolean;
  anulado: boolean;
  valor_pesos: number | null;
  creado_en: string;
}

export const movimientosDe = async (empleadoId: string): Promise<MovimientoPuntos[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('puntos_movimientos')
      .select('id, cantidad, tipo, referencia, motivo, prueba, anulado_por, valor_pesos, creado_en, puntos_reglas(nombre)')
      .eq('empleado_id', empleadoId)
      .order('creado_en', { ascending: false })
      .limit(500),
  ) as unknown as (Omit<MovimientoPuntos, 'regla' | 'anulado' | 'valor_pesos'> & { valor_pesos: string | number | null; anulado_por: string | null; puntos_reglas: { nombre: string } | null })[];
  return filas.map((f) => ({
    id: f.id,
    cantidad: f.cantidad,
    tipo: f.tipo,
    regla: f.puntos_reglas?.nombre ?? null,
    referencia: f.referencia,
    motivo: f.motivo,
    prueba: f.prueba,
    anulado: f.anulado_por !== null,
    valor_pesos: f.valor_pesos === null ? null : Number(f.valor_pesos),
    creado_en: f.creado_en,
  }));
};

export const ajustarPuntos = async (empleadoId: string, cantidad: number, motivo: string, adminId: string): Promise<{ aplicado?: number; error?: string }> => {
  const { data, error } = await supabaseAdmin().rpc('ajustar_puntos', { p_empleado: empleadoId, p_cantidad: cantidad, p_motivo: motivo, p_admin: adminId });
  if (!error) return { aplicado: data as number };
  if (error.code === 'P0001') return { error: error.message };
  throw new Error(error.message);
};

export interface ReglaPuntos {
  id: string;
  codigo: string;
  nombre: string;
  puntos: number;
  tope: number | null;
  tipo: string;
}

export const reglasDePuntos = async (): Promise<ReglaPuntos[]> =>
  revisar(await supabaseAdmin().from('puntos_reglas').select('id, codigo, nombre, puntos, tope, tipo').eq('tipo', 'automatica').order('codigo')) as ReglaPuntos[];

export const actualizarRegla = async (id: string, puntos: number, tope: number | null): Promise<void> => {
  revisar(await supabaseAdmin().from('puntos_reglas').update({ puntos, tope }).eq('id', id));
};

export const guardarParametro = async (clave: string, valor: unknown): Promise<void> => {
  revisar(await supabaseAdmin().from('parametros').upsert({ clave, valor, actualizado_en: new Date().toISOString() }));
};

export const saldoReal = async (empleadoId: string): Promise<number> => {
  const fila = revisar(await supabaseAdmin().from('puntos_saldos').select('saldo').eq('empleado_id', empleadoId).maybeSingle()) as { saldo: number } | null;
  return Number(fila?.saldo ?? 0);
};
