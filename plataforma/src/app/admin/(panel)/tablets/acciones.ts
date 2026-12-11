'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { cambiarObraTablet, crearTablet, desactivarTablet, regenerarCodigo } from '@/lib/db/dispositivos';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EstadoTablets {
  error?: string;
  /** Código en claro: se muestra una sola vez. */
  codigo?: string;
  tablet?: string;
}

const formatear = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

export const crear = async (_p: EstadoTablets, fd: FormData): Promise<EstadoTablets> => {
  const admin = await requireAdmin();
  const nombre = String(fd.get('nombre') ?? '').trim();
  const proyectoId = String(fd.get('proyecto_id') ?? '');
  if (!nombre) return { error: 'Escribe un nombre para la tablet (ej. Tablet 01).' };
  if (!UUID.test(proyectoId)) return { error: 'Elige la obra.' };
  const { id, codigo } = await crearTablet(nombre, proyectoId);
  await auditar({ actorId: admin.id, accion: 'crear_tablet', tabla: 'dispositivos', registroId: id, datos: { nombre, proyecto_id: proyectoId } });
  revalidatePath('/admin/tablets');
  return { codigo: formatear(codigo), tablet: nombre };
};

export const nuevoCodigo = async (id: string, nombre: string): Promise<EstadoTablets> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Tablet inválida.' };
  const codigo = await regenerarCodigo(id);
  await auditar({ actorId: admin.id, accion: 'nuevo_codigo_tablet', tabla: 'dispositivos', registroId: id });
  revalidatePath('/admin/tablets');
  return { codigo: formatear(codigo), tablet: nombre };
};

export const cambiarObra = async (id: string, fd: FormData): Promise<void> => {
  const admin = await requireAdmin();
  const proyectoId = String(fd.get('proyecto_id') ?? '');
  if (!UUID.test(id) || !UUID.test(proyectoId)) return;
  await cambiarObraTablet(id, proyectoId);
  await auditar({ actorId: admin.id, accion: 'cambiar_obra_tablet', tabla: 'dispositivos', registroId: id, datos: { proyecto_id: proyectoId } });
  revalidatePath('/admin/tablets');
};

export const desactivar = async (id: string): Promise<void> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return;
  await desactivarTablet(id);
  await auditar({ actorId: admin.id, accion: 'desactivar_tablet', tabla: 'dispositivos', registroId: id });
  revalidatePath('/admin/tablets');
};
