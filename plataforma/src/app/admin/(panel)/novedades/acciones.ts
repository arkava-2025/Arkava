'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { resolverNovedad } from '@/lib/db/revision';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const resolver = async (id: string, _p: { error?: string; exito?: string }, fd: FormData) => {
  const admin = await requireAdmin();
  const estado = String(fd.get('estado') ?? '') as 'resuelta' | 'descartada';
  if (!UUID.test(id) || !['resuelta', 'descartada'].includes(estado)) return { error: 'Novedad inválida.' };
  const resolucion = String(fd.get('resolucion') ?? '').trim();
  const error = await resolverNovedad(id, estado, resolucion, admin.id);
  if (error) return { error };
  await auditar({ actorId: admin.id, accion: `novedad_${estado}`, tabla: 'novedades', registroId: id });
  revalidatePath('/admin/novedades');
  return { exito: estado === 'resuelta' ? 'Novedad resuelta.' : 'Novedad descartada.' };
};
