'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { recalcularRango } from '@/lib/db/cierre';
import { anularSolicitud, resolverSolicitud, solicitudPorId } from '@/lib/db/solicitudes';
import { recalcularEmpleado } from '@/lib/db/nomina';
import { empleadoDePrestamo, resolverAdelanto } from '@/lib/db/prestamos';
import { empleadoDeCanje, resolverCanje } from '@/lib/db/canjes';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EstadoResolver {
  error?: string;
  exito?: string;
}

export const resolver = async (clase: 'permiso' | 'incapacidad', id: string, _p: EstadoResolver, fd: FormData): Promise<EstadoResolver> => {
  const admin = await requireAdmin();
  if (!UUID.test(id) || (clase !== 'permiso' && clase !== 'incapacidad')) return { error: 'Solicitud inválida.' };
  const aprobar = fd.get('decision') === 'aprobar';
  const comentario = String(fd.get('comentario') ?? '').trim().slice(0, 300);
  const r = await resolverSolicitud(clase, id, aprobar, comentario, admin.id);
  if (r.error) {
    // Pudo haberla cancelado el empleado o resuelto otra persona: se refresca la bandeja.
    revalidatePath('/admin/solicitudes');
    return { error: r.error };
  }
  await auditar({ actorId: admin.id, accion: aprobar ? `aprobar_${clase}` : `rechazar_${clase}`, tabla: clase === 'permiso' ? 'permisos' : 'incapacidades', registroId: id, datos: { comentario } }).catch(() => {});
  // Aprobada: los días ya cerrados se corrigen (no resta puntos, no es ausencia ni llamado).
  if (aprobar && !(await recalcular(clase, id))) {
    revalidatePath('/admin/solicitudes');
    return { exito: 'Aprobada, pero no se pudieron corregir los días ya cerrados. Esta noche el cierre corrige los últimos 7; si es más antiguo, anúlala y apruébala de nuevo.' };
  }
  revalidatePath('/admin/solicitudes');
  return { exito: aprobar ? 'Aprobada.' : 'Rechazada. El empleado verá tu comentario.' };
};

const recalcular = async (clase: 'permiso' | 'incapacidad', id: string): Promise<boolean> => {
  try {
    const s = await solicitudPorId(clase, id);
    if (s) await recalcularRango(s.empleado_id, s.fecha_inicio, s.fecha_fin);
    return true;
  } catch {
    return false;
  }
};

/** Anula una ya aprobada (aprobada por error, soporte falso): los días vuelven a evaluarse sin ella. */
export const anular = async (clase: 'permiso' | 'incapacidad', id: string, _p: EstadoResolver, fd: FormData): Promise<EstadoResolver> => {
  const admin = await requireAdmin();
  if (!UUID.test(id) || (clase !== 'permiso' && clase !== 'incapacidad')) return { error: 'Solicitud inválida.' };
  const comentario = String(fd.get('comentario') ?? '').trim().slice(0, 300);
  const r = await anularSolicitud(clase, id, comentario, admin.id);
  revalidatePath('/admin/solicitudes');
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: `anular_${clase}`, tabla: clase === 'permiso' ? 'permisos' : 'incapacidades', registroId: id, datos: { comentario } }).catch(() => {});
  return (await recalcular(clase, id)) ? { exito: 'Anulada. Los días se recalcularon sin ella.' } : { exito: 'Anulada, pero no se pudieron recalcular los días ya cerrados.' };
};

/** Adelanto pedido desde Somos: aprobado queda activo y se descuenta en la siguiente nómina. */
export const resolverAdelantoAccion = async (id: string, _p: EstadoResolver, fd: FormData): Promise<EstadoResolver> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Solicitud inválida.' };
  const aprobar = fd.get('decision') === 'aprobar';
  const comentario = String(fd.get('comentario') ?? '').trim().slice(0, 300);
  const r = await resolverAdelanto(id, aprobar, comentario, hoyBogota(), admin.id);
  revalidatePath('/admin/solicitudes');
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: aprobar ? 'aprobar_adelanto' : 'rechazar_adelanto', tabla: 'prestamos', registroId: id, datos: { comentario } }).catch(() => {});
  if (!aprobar) return { exito: 'Rechazado. El empleado verá tu comentario.' };
  try {
    const empleado = await empleadoDePrestamo(id);
    if (empleado) await recalcularEmpleado(empleado);
  } catch {
    return { exito: 'Aprobado. No se pudo recalcular su colilla abierta: pulsa "Recalcular borradores" en Nómina.' };
  }
  return { exito: 'Aprobado. Entrégale el dinero; se descuenta solo en la siguiente nómina.' };
};

/** Canje de puntos: aprobado se paga solo en la siguiente nómina; rechazado devuelve los puntos. */
export const resolverCanjeAccion = async (id: string, _p: EstadoResolver, fd: FormData): Promise<EstadoResolver> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Solicitud inválida.' };
  const aprobar = fd.get('decision') === 'aprobar';
  const comentario = String(fd.get('comentario') ?? '').trim().slice(0, 300);
  const r = await resolverCanje(id, aprobar, comentario, admin.id);
  revalidatePath('/admin/solicitudes');
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: aprobar ? 'aprobar_canje' : 'rechazar_canje', tabla: 'canjes', registroId: id, datos: { comentario } }).catch(() => {});
  if (!aprobar) return { exito: 'Rechazado. Los puntos volvieron a su saldo y el empleado verá tu comentario.' };
  try {
    const empleado = await empleadoDeCanje(id);
    if (empleado) await recalcularEmpleado(empleado);
  } catch {
    return { exito: 'Aprobado. No se pudo recalcular su colilla abierta: pulsa "Recalcular borradores" en Nómina.' };
  }
  return { exito: 'Aprobado. Se paga en la siguiente nómina.' };
};
