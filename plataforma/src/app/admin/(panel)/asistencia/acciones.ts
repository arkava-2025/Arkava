'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { revisarMarcacion } from '@/lib/db/asistencia';
import { recalcularJornada } from '@/lib/db/cierre';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const revisar = async (id: string, estado: 'valida' | 'rechazada'): Promise<{ error?: string }> => {
  const admin = await requireAdmin();
  if (!UUID.test(id) || !['valida', 'rechazada'].includes(estado)) return { error: 'Marcación inválida.' };
  const error = await revisarMarcacion(id, estado, admin.id);
  if (error) return { error };
  await auditar({ actorId: admin.id, accion: estado === 'valida' ? 'aprobar_marcacion' : 'rechazar_marcacion', tabla: 'marcaciones', registroId: id });
  // El día de esa persona se recalcula de inmediato (puntos y novedades).
  const { data } = await supabaseAdmin().from('marcaciones').select('empleado_id, fecha').eq('id', id).maybeSingle();
  if (data) await recalcularJornada(data.empleado_id, data.fecha);
  revalidatePath('/admin/asistencia');
  return {};
};
