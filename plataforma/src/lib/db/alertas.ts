import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';

/** Alertas por acumulación en el mes: las evalúa el cierre nocturno, admin las revisa. */

export type EstadoAlerta = 'nueva' | 'vista' | 'atendida' | 'retirada';
export const ESTADOS_ALERTA: EstadoAlerta[] = ['nueva', 'vista', 'atendida', 'retirada'];

export const evaluarAlertas = async (mes: string): Promise<void> => {
  revisar(await supabaseAdmin().rpc('evaluar_alertas', { p_mes: mes }));
};

export interface AlertaFila {
  id: string;
  empleado_id: string;
  empleado: string;
  regla: string;
  codigo: string;
  umbral: number;
  periodo: string;
  conteo: number;
  estado: EstadoAlerta;
  nota: string | null;
}

export const listarAlertas = async (estado: EstadoAlerta): Promise<AlertaFila[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('alertas')
      .select('id, empleado_id, periodo, conteo, estado, nota, empleados(nombres, apellidos), alertas_reglas(nombre, codigo, umbral)')
      .eq('estado', estado)
      .order('periodo', { ascending: false })
      .order('actualizado_en', { ascending: false })
      .limit(300),
  ) as unknown as (Omit<AlertaFila, 'empleado' | 'regla' | 'codigo' | 'umbral'> & {
    empleados: { nombres: string; apellidos: string };
    alertas_reglas: { nombre: string; codigo: string; umbral: number };
  })[];
  return filas.map(({ empleados, alertas_reglas, ...a }) => ({
    ...a,
    empleado: `${empleados.nombres} ${empleados.apellidos}`,
    regla: alertas_reglas.nombre,
    codigo: alertas_reglas.codigo,
    umbral: alertas_reglas.umbral,
  }));
};

export const contarAlertas = async (): Promise<Record<EstadoAlerta, number>> => {
  const db = supabaseAdmin();
  const cuentas = await Promise.all(
    ESTADOS_ALERTA.map(async (e) => {
      const { count, error } = await db.from('alertas').select('id', { count: 'exact', head: true }).eq('estado', e);
      if (error) throw new Error(error.message);
      return [e, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(cuentas) as Record<EstadoAlerta, number>;
};

export const marcarVista = async (id: string): Promise<void> => {
  revisar(await supabaseAdmin().from('alertas').update({ estado: 'vista' }).eq('id', id).eq('estado', 'nueva'));
};

export const atenderAlerta = async (id: string, nota: string, adminId: string): Promise<{ error?: string }> => {
  const { error } = await supabaseAdmin().rpc('atender_alerta', { p_id: id, p_nota: nota, p_admin: adminId });
  if (!error) return {};
  if (error.code === 'P0001') return { error: error.message };
  throw new Error(error.message);
};

export interface ReglaAlerta {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  umbral: number;
  activa: boolean;
}

export const reglasDeAlertas = async (): Promise<ReglaAlerta[]> =>
  revisar(await supabaseAdmin().from('alertas_reglas').select('id, codigo, nombre, descripcion, umbral, activa').order('codigo')) as ReglaAlerta[];

export const actualizarReglaAlerta = async (id: string, umbral: number, activa: boolean): Promise<void> => {
  const db = supabaseAdmin();
  revisar(await db.from('alertas_reglas').update({ umbral, activa }).eq('id', id));
  // Una regla desactivada no deja alertas sin atender colgadas en el inicio.
  if (!activa) revisar(await db.from('alertas').update({ estado: 'retirada' }).eq('regla_id', id).in('estado', ['nueva', 'vista']));
};
