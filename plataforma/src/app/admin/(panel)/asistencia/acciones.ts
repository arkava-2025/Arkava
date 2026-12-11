'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { revisarMarcacion } from '@/lib/db/asistencia';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const revisar = async (id: string, estado: 'valida' | 'rechazada'): Promise<{ error?: string }> => {
  const admin = await requireAdmin();
  if (!UUID.test(id) || !['valida', 'rechazada'].includes(estado)) return { error: 'Marcación inválida.' };
  const error = await revisarMarcacion(id, estado, admin.id);
  if (error) return { error };
  await auditar({ actorId: admin.id, accion: estado === 'valida' ? 'aprobar_marcacion' : 'rechazar_marcacion', tabla: 'marcaciones', registroId: id });
  revalidatePath('/admin/asistencia');
  return {};
};
