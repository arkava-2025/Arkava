'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { obtenerPeriodo, recalcularPeriodo } from '@/lib/db/nomina';
import { borrarDevolucion, programarDevolucion } from '@/lib/db/nomina-cargos';
import { leerMonto } from '@/lib/dinero';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EstadoRetenido {
  error?: string;
  exito?: string;
}

const recalcular = async (periodoId: string, empleadoId: string): Promise<string> => {
  try {
    const periodo = await obtenerPeriodo(periodoId);
    if (periodo) await recalcularPeriodo(periodo, empleadoId);
    return '';
  } catch {
    return ' No se pudo recalcular su colilla: pulsa "Recalcular borradores" en el periodo.';
  }
};

/** `cuenta` = "<empleado>|<obra o vacío>" de la tabla de saldos. */
export const devolver = async (_p: EstadoRetenido, fd: FormData): Promise<EstadoRetenido> => {
  const admin = await requireAdmin();
  const [empleado_id = '', proyecto = ''] = String(fd.get('cuenta') ?? '').split('|');
  const periodo_id = String(fd.get('periodo_id') ?? '');
  const monto = leerMonto(String(fd.get('monto') ?? ''));
  const detalle = String(fd.get('detalle') ?? '').trim().slice(0, 120);
  if (!UUID.test(empleado_id) || (proyecto && !UUID.test(proyecto))) return { error: 'Elige a quién y de qué obra.' };
  if (!UUID.test(periodo_id)) return { error: 'Elige el periodo en que se paga.' };
  if (monto === null) return { error: 'Monto inválido.' };
  const r = await programarDevolucion({ empleado_id, proyecto_id: proyecto || null, periodo_id, monto, detalle }, admin.id);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'devolver_retenido', tabla: 'retenidos_movimientos', registroId: String(r.data), datos: { monto, periodo_id } }).catch(() => {});
  const aviso = await recalcular(periodo_id, empleado_id);
  revalidatePath('/admin/nomina/retenidos');
  return { exito: `Programada: entra como devengo en su colilla de ese periodo.${aviso}` };
};

export const quitarDevolucion = async (id: string, periodoId: string): Promise<EstadoRetenido> => {
  const admin = await requireAdmin();
  if (!UUID.test(id) || !UUID.test(periodoId)) return { error: 'Devolución inválida.' };
  const r = await borrarDevolucion(id);
  if (r.error || !r.data) return { error: r.error ?? 'No se pudo quitar.' };
  await auditar({ actorId: admin.id, accion: 'quitar_devolucion_retenido', tabla: 'retenidos_movimientos', registroId: id }).catch(() => {});
  const aviso = await recalcular(periodoId, r.data);
  revalidatePath('/admin/nomina/retenidos');
  return aviso ? { error: aviso.trim() } : {};
};
