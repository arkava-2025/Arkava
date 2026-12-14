'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { recalcularRango } from '@/lib/db/cierre';
import { resolverSolicitud, solicitudPorId } from '@/lib/db/solicitudes';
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
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: aprobar ? `aprobar_${clase}` : `rechazar_${clase}`, tabla: clase === 'permiso' ? 'permisos' : 'incapacidades', registroId: id, datos: { comentario } }).catch(() => {});
  // Aprobada: los días ya cerrados se corrigen (no resta puntos, no es ausencia ni llamado).
  if (aprobar) {
    const s = await solicitudPorId(clase, id);
    if (s) await recalcularRango(s.empleado_id, s.fecha_inicio, s.fecha_fin);
  }
  revalidatePath('/admin/solicitudes');
  return { exito: aprobar ? 'Aprobada.' : 'Rechazada. El empleado verá tu comentario.' };
};
