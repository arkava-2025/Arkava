'use server';

import { revalidatePath } from 'next/cache';
import { actualizarReglaAlerta, atenderAlerta, marcarVista } from '@/lib/db/alertas';
import { auditar } from '@/lib/db/auditoria';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EstadoAlerta {
  error?: string;
  exito?: string;
}

export const vista = async (id: string): Promise<void> => {
  await requireAdmin();
  if (!UUID.test(id)) return;
  await marcarVista(id);
  revalidatePath('/admin/alertas');
};

export const atender = async (id: string, _p: EstadoAlerta, fd: FormData): Promise<EstadoAlerta> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Alerta inválida.' };
  const nota = String(fd.get('nota') ?? '').trim().slice(0, 500);
  const r = await atenderAlerta(id, nota, admin.id);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'atender_alerta', tabla: 'alertas', registroId: id, datos: { nota } });
  revalidatePath('/admin/alertas');
  return { exito: 'Atendida.' };
};

export const guardarRegla = async (id: string, _p: EstadoAlerta, fd: FormData): Promise<EstadoAlerta> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Regla inválida.' };
  const umbral = Number(fd.get('umbral'));
  if (!Number.isInteger(umbral) || umbral < 1 || umbral > 31) return { error: 'Umbral: entero entre 1 y 31.' };
  const activa = fd.get('activa') === 'on';
  await actualizarReglaAlerta(id, umbral, activa);
  await auditar({ actorId: admin.id, accion: 'regla_alerta', tabla: 'alertas_reglas', registroId: id, datos: { umbral, activa } });
  revalidatePath('/admin/alertas');
  return { exito: 'Regla guardada. Aplica desde el próximo cierre.' };
};
