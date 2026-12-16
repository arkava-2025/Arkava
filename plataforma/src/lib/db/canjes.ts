import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { rpc } from '@/lib/db/nomina';
import { normalizarReglasCanjes, type ReglasCanjes } from '@/lib/somos/canjes';

/** Canjes de puntos por bono en dinero: los pide el empleado, los aprueba admin y se pagan en la nómina siguiente. */

export type EstadoCanjeFila = 'solicitado' | 'aprobado' | 'rechazado' | 'cancelado';

export interface CanjeFila {
  id: string;
  empleado_id: string;
  empleado: string;
  puntos: number;
  valor: number;
  estado: EstadoCanjeFila;
  comentario_admin: string | null;
  creado_en: string;
  /** Aprobado: la nómina donde se paga (o null si aún no entra en ninguna). */
  nomina: { periodo_id: string; inicio: string; fin: string; cerrada: boolean } | null;
}

export const listarCanjes = async (filtro: { empleadoId?: string; estados?: EstadoCanjeFila[]; limite?: number } = {}): Promise<CanjeFila[]> => {
  const db = supabaseAdmin();
  let q = db
    .from('canjes')
    .select('id, empleado_id, puntos, valor, estado, comentario_admin, creado_en, empleados(nombres, apellidos)')
    .order('creado_en', { ascending: false })
    .limit(filtro.limite ?? 100);
  if (filtro.empleadoId) q = q.eq('empleado_id', filtro.empleadoId);
  if (filtro.estados) q = q.in('estado', filtro.estados);
  const filas = revisar(await q) as unknown as (Omit<CanjeFila, 'empleado' | 'nomina'> & { empleados: { nombres: string; apellidos: string } })[];
  const refs = filas.filter((f) => f.estado === 'aprobado').map((f) => `canje:${f.id}`);
  const lineas = refs.length
    ? (revisar(
        await db.from('nomina_lineas').select('referencia, nomina_liquidaciones!inner(estado, periodo_id, nomina_periodos!inner(inicio, fin))').in('referencia', refs),
      ) as unknown as { referencia: string; nomina_liquidaciones: { estado: string; periodo_id: string; nomina_periodos: { inicio: string; fin: string } } }[])
    : [];
  return filas.map(({ empleados, ...f }) => {
    const l = lineas.find((x) => x.referencia === `canje:${f.id}`);
    return {
      ...f,
      valor: Number(f.valor),
      empleado: `${empleados.nombres} ${empleados.apellidos}`,
      nomina: l ? { periodo_id: l.nomina_liquidaciones.periodo_id, ...l.nomina_liquidaciones.nomina_periodos, cerrada: l.nomina_liquidaciones.estado === 'cerrada' } : null,
    };
  });
};

export const leerReglasCanjes = async (): Promise<ReglasCanjes> =>
  normalizarReglasCanjes((revisar(await supabaseAdmin().from('parametros').select('valor').eq('clave', 'canjes').maybeSingle()) as { valor: unknown } | null)?.valor);

export const guardarReglasCanjes = async (r: ReglasCanjes): Promise<void> => {
  revisar(await supabaseAdmin().from('parametros').upsert({ clave: 'canjes', valor: r, actualizado_en: new Date().toISOString() }));
};

export const solicitarCanje = (empleadoId: string, hoy: string) => rpc('solicitar_canje', { p_empleado: empleadoId, p_hoy: hoy }) as Promise<{ data?: string; error?: string }>;

export const resolverCanje = (id: string, aprobar: boolean, comentario: string, adminId: string) =>
  rpc('resolver_canje', { p_canje: id, p_aprobar: aprobar, p_comentario: comentario, p_admin: adminId });

export const cancelarCanje = (id: string, empleadoId: string) => rpc('cancelar_canje', { p_canje: id, p_empleado: empleadoId });

export const empleadoDeCanje = async (id: string): Promise<string | null> =>
  (revisar(await supabaseAdmin().from('canjes').select('empleado_id').eq('id', id).maybeSingle()) as { empleado_id: string } | null)?.empleado_id ?? null;
