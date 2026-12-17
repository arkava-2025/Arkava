import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { rpc, todas } from '@/lib/db/nomina';

/** Caspete por periodo y retenidos (saldo, saldo inicial y devoluciones). */

export interface CargoCaspete {
  id: string;
  empleado_id: string;
  empleado: string;
  documento: string;
  monto: number;
  detalle: string;
}

export const cargosCaspete = async (periodoId: string): Promise<CargoCaspete[]> =>
  (
    revisar(await supabaseAdmin().from('caspete_cargos').select('id, empleado_id, monto, detalle, empleados(nombres, apellidos, documento)').eq('periodo_id', periodoId).order('creado_en')) as unknown as (Omit<
      CargoCaspete,
      'empleado' | 'documento'
    > & { empleados: { nombres: string; apellidos: string; documento: string } })[]
  )
    .map(({ empleados, ...c }) => ({ ...c, monto: Number(c.monto), empleado: `${empleados.nombres} ${empleados.apellidos}`, documento: empleados.documento }))
    .sort((a, b) => a.empleado.localeCompare(b.empleado, 'es'));

export const cargarCaspete = (periodoId: string, filas: { empleado_id: string; monto: number; detalle: string }[], adminId: string) =>
  rpc('cargar_caspete', { p_periodo: periodoId, p_filas: filas, p_admin: adminId });

/** Devuelve el empleado del cargo borrado. */
export const borrarCaspete = (id: string) => rpc('borrar_caspete', { p_cargo: id }) as Promise<{ data?: string; error?: string }>;

export interface SaldoRetenido {
  empleado_id: string;
  empleado: string;
  proyecto_id: string | null;
  obra: string;
  retenido: number;
  inicial: number;
  devuelto: number;
  saldo: number;
}

export const saldosRetenidos = async (empleadoId?: string): Promise<SaldoRetenido[]> => {
  const db = supabaseAdmin();
  const filas = await todas<{ empleado_id: string; proyecto_id: string | null; retenido: number; inicial: number; devuelto: number; saldo: number }>((a, b) => {
    const q = db.from('retenidos_saldos').select('empleado_id, proyecto_id, retenido, inicial, devuelto, saldo');
    return (empleadoId ? q.eq('empleado_id', empleadoId) : q).order('empleado_id').order('proyecto_id').range(a, b);
  });
  const empleados = [...new Set(filas.map((f) => f.empleado_id))];
  const proyectos = [...new Set(filas.map((f) => f.proyecto_id).filter((p): p is string => p !== null))];
  const nombres = new Map<string, string>();
  const obras = new Map<string, string>();
  for (let i = 0; i < empleados.length; i += 100) {
    for (const e of revisar(await db.from('empleados').select('id, nombres, apellidos').in('id', empleados.slice(i, i + 100))) as { id: string; nombres: string; apellidos: string }[]) {
      nombres.set(e.id, `${e.nombres} ${e.apellidos}`);
    }
  }
  if (proyectos.length) for (const p of revisar(await db.from('proyectos').select('id, nombre').in('id', proyectos)) as { id: string; nombre: string }[]) obras.set(p.id, p.nombre);
  return filas
    .map((f) => ({
      ...f,
      empleado: nombres.get(f.empleado_id) ?? '',
      obra: f.proyecto_id ? (obras.get(f.proyecto_id) ?? '') : 'Sin obra (saldo del Excel)',
      retenido: Number(f.retenido),
      inicial: Number(f.inicial),
      devuelto: Number(f.devuelto),
      saldo: Number(f.saldo),
    }))
    .sort((a, b) => a.empleado.localeCompare(b.empleado, 'es') || a.obra.localeCompare(b.obra, 'es'));
};

export interface Devolucion {
  id: string;
  empleado_id: string;
  empleado: string;
  obra: string;
  monto: number;
  detalle: string | null;
  periodo: { id: string; inicio: string; fin: string; estado: string };
}

/** Devoluciones programadas en periodos abiertos o en revisión. */
export const devolucionesPendientes = async (): Promise<Devolucion[]> =>
  (
    revisar(
      await supabaseAdmin()
        .from('retenidos_movimientos')
        .select('id, empleado_id, monto, detalle, empleados(nombres, apellidos), proyectos(nombre), nomina_periodos!inner(id, inicio, fin, estado)')
        .eq('tipo', 'devolucion')
        .in('nomina_periodos.estado', ['abierto', 'en_revision'])
        .order('creado_en', { ascending: false }),
    ) as unknown as {
      id: string;
      empleado_id: string;
      monto: number;
      detalle: string | null;
      empleados: { nombres: string; apellidos: string };
      proyectos: { nombre: string } | null;
      nomina_periodos: Devolucion['periodo'];
    }[]
  ).map((d) => ({
    id: d.id,
    empleado_id: d.empleado_id,
    empleado: `${d.empleados.nombres} ${d.empleados.apellidos}`,
    obra: d.proyectos?.nombre ?? 'Sin obra',
    monto: Number(d.monto),
    detalle: d.detalle,
    periodo: d.nomina_periodos,
  }));

export const programarDevolucion = (d: { empleado_id: string; proyecto_id: string | null; periodo_id: string; monto: number; detalle: string }, adminId: string) =>
  rpc('programar_devolucion', { p_empleado: d.empleado_id, p_proyecto: d.proyecto_id, p_periodo: d.periodo_id, p_monto: d.monto, p_detalle: d.detalle, p_admin: adminId });

/** Devuelve el empleado de la devolución borrada. */
export const borrarDevolucion = (id: string) => rpc('borrar_devolucion', { p_movimiento: id }) as Promise<{ data?: string; error?: string }>;

export const registrarRetenidosIniciales = async (filas: { empleado_id: string; monto: number; detalle: string }[], adminId: string): Promise<void> => {
  if (!filas.length) return;
  revisar(await supabaseAdmin().from('retenidos_movimientos').insert(filas.map((f) => ({ ...f, detalle: f.detalle || 'Saldo inicial del Excel', tipo: 'saldo_inicial', creado_por: adminId }))));
};
