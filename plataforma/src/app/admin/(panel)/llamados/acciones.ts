'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auditar } from '@/lib/db/auditoria';
import { leerParametro } from '@/lib/db/cierre';
import { anularLlamado, crearLlamado, emitirLlamado, firmarLlamado, obtenerLlamado } from '@/lib/db/llamados';
import { guardarParametro } from '@/lib/db/puntos';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { pdfMemorando } from '@/lib/llamados/memorando';
import { validarArchivoFirma, validarLlamado } from '@/lib/llamados/validar';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EstadoLlamado {
  error?: string;
  errores?: Record<string, string>;
  exito?: string;
}

export const crear = async (_p: EstadoLlamado, fd: FormData): Promise<EstadoLlamado> => {
  const admin = await requireAdmin();
  const r = validarLlamado(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores };
  const res = await crearLlamado(r.datos, admin.id);
  if (res.error || !res.data) return { error: res.error ?? 'No se pudo crear.' };
  await auditar({ actorId: admin.id, accion: 'crear_llamado', tabla: 'llamados_atencion', registroId: res.data, datos: { ...r.datos } });
  redirect(`/llamados/${res.data}`);
};

export const emitir = async (id: string): Promise<EstadoLlamado> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Llamado inválido.' };
  const l = await obtenerLlamado(id);
  if (!l) return { error: 'El llamado no existe.' };
  if (l.estado !== 'pendiente') return { error: 'Solo se emite un llamado pendiente.' };
  const firmante = (await leerParametro<string>('firmante_memorando')) ?? '';
  const pdf = await pdfMemorando({
    empleado: { nombre: l.empleado, documento: l.documento, cargo: l.cargo },
    fechaHecho: l.fecha,
    fechaEmision: hoyBogota(),
    motivo: l.motivo,
    descripcion: l.descripcion,
    firmante: typeof firmante === 'string' ? firmante : '',
    referencia: id.slice(0, 8),
  });
  const res = await emitirLlamado(id, pdf, admin.id);
  if (res.error) return { error: res.error };
  await auditar({ actorId: admin.id, accion: 'emitir_llamado', tabla: 'llamados_atencion', registroId: id });
  revalidatePath(`/admin/llamados/${id}`);
  return { exito: 'Memorando generado. Imprímelo, hazlo firmar y márcalo como firmado.' };
};

export const firmar = async (id: string, _p: EstadoLlamado, fd: FormData): Promise<EstadoLlamado> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Llamado inválido.' };
  const archivo = validarArchivoFirma(fd.get('firma'));
  if (!archivo.ok) return { error: archivo.error };
  const res = await firmarLlamado(id, archivo.archivo ? archivo : null, admin.id);
  if (res.error) return { error: res.error };
  await auditar({ actorId: admin.id, accion: 'firmar_llamado', tabla: 'llamados_atencion', registroId: id, datos: { con_archivo: Boolean(archivo.archivo) } });
  revalidatePath(`/admin/llamados/${id}`);
  return { exito: 'Marcado como firmado.' };
};

export const anular = async (id: string, _p: EstadoLlamado, fd: FormData): Promise<EstadoLlamado> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Llamado inválido.' };
  const motivo = String(fd.get('motivo') ?? '').trim();
  const res = await anularLlamado(id, motivo, admin.id);
  if (res.error) return { error: res.error };
  await auditar({ actorId: admin.id, accion: 'anular_llamado', tabla: 'llamados_atencion', registroId: id, datos: { motivo } });
  revalidatePath(`/admin/llamados/${id}`);
  return { exito: 'Llamado anulado.' };
};

export const guardarFirmante = async (_p: EstadoLlamado, fd: FormData): Promise<EstadoLlamado> => {
  const admin = await requireAdmin();
  const firmante = String(fd.get('firmante') ?? '').trim().slice(0, 120);
  await guardarParametro('firmante_memorando', firmante);
  await auditar({ actorId: admin.id, accion: 'firmante_memorando', tabla: 'parametros', registroId: admin.id, datos: { firmante } });
  revalidatePath('/admin/llamados');
  return { exito: 'Firmante guardado.' };
};
