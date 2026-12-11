'use server';

import { revalidatePath } from 'next/cache';
import { leerCantidad } from '@/lib/asistencia/reportes';
import { auditar } from '@/lib/db/auditoria';
import { medirAvance, rechazarAvance } from '@/lib/db/revision';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EstadoMedicion {
  error?: string;
  exito?: string;
}

export const medir = async (id: string, _p: EstadoMedicion, fd: FormData): Promise<EstadoMedicion> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Avance inválido.' };
  const crudo = String(fd.get('cantidad') ?? '').trim();
  // Medir 0 es válido (no se hizo nada de lo reportado); leerCantidad exige > 0.
  const cantidad = crudo === '0' ? 0 : leerCantidad(crudo);
  if (cantidad === null) return { error: 'Escribe la cantidad medida, por ejemplo 40 o 40,5.' };
  const nota = String(fd.get('nota') ?? '').trim() || null;
  const error = await medirAvance(id, cantidad, nota, admin.id);
  if (error) return { error };
  await auditar({ actorId: admin.id, accion: 'medir_avance', tabla: 'avances', registroId: id, datos: { cantidad } });
  revalidatePath('/admin/avances');
  return { exito: 'Medición guardada.' };
};

export const rechazar = async (id: string, _p: EstadoMedicion, fd: FormData): Promise<EstadoMedicion> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Avance inválido.' };
  const nota = String(fd.get('nota') ?? '').trim();
  const error = await rechazarAvance(id, nota, admin.id);
  if (error) return { error };
  await auditar({ actorId: admin.id, accion: 'rechazar_avance', tabla: 'avances', registroId: id });
  revalidatePath('/admin/avances');
  return { exito: 'Avance rechazado.' };
};
