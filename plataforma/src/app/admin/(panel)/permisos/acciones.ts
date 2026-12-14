'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { recalcularRango } from '@/lib/db/cierre';
import { anularPermiso, crearPermiso } from '@/lib/db/permisos';
import { requireAdmin } from '@/lib/guardias';
import { validarPermiso } from '@/lib/reglas/permisos';

export interface EstadoPermiso {
  error?: string;
  errores?: Record<string, string>;
  exito?: string;
}

export const registrar = async (_p: EstadoPermiso, fd: FormData): Promise<EstadoPermiso> => {
  const admin = await requireAdmin();
  const r = validarPermiso(fd);
  if (!r.ok) return { errores: r.errores };
  const id = await crearPermiso(r.datos, admin.id);
  await auditar({ actorId: admin.id, accion: 'registrar_permiso', tabla: 'permisos', registroId: id, datos: { ...r.datos } });
  // Si el permiso cubre días ya cerrados, se corrigen ahora.
  await recalcularRango(r.datos.empleado_id, r.datos.fecha_inicio, r.datos.fecha_fin);
  revalidatePath('/admin/permisos');
  return { exito: 'Permiso registrado.' };
};

export const anular = async (id: string): Promise<void> => {
  const admin = await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const p = await anularPermiso(id, admin.id);
  if (!p) return;
  await auditar({ actorId: admin.id, accion: 'anular_permiso', tabla: 'permisos', registroId: id });
  await recalcularRango(p.empleado_id, p.fecha_inicio, p.fecha_fin);
  revalidatePath('/admin/permisos');
  revalidatePath('/admin/solicitudes');
};
