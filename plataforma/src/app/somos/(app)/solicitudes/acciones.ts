'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { cancelarSolicitud, pedirPermiso, reportarIncapacidad } from '@/lib/db/solicitudes';
import { hoyBogota } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { contenidoCoincide, validarArchivoFirma } from '@/lib/llamados/validar';
import { validarIncapacidad, validarSolicitudPermiso } from '@/lib/somos/solicitudes';

export interface EstadoSolicitud {
  error?: string;
  errores?: Record<string, string>;
  exito?: string;
}

export const pedir = async (_p: EstadoSolicitud, fd: FormData): Promise<EstadoSolicitud> => {
  const empleado = await requireEmpleado();
  const r = validarSolicitudPermiso(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores };
  const id = await pedirPermiso(empleado.id, r.datos);
  await auditar({ actorId: empleado.id, accion: 'pedir_permiso', tabla: 'permisos', registroId: id, datos: { tipo: r.datos.tipo } }).catch(() => {});
  revalidatePath('/somos/solicitudes');
  return { exito: 'Listo, tu solicitud quedó enviada. Administración te responde aquí mismo.' };
};

export const reportar = async (_p: EstadoSolicitud, fd: FormData): Promise<EstadoSolicitud> => {
  const empleado = await requireEmpleado();
  const r = validarIncapacidad(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores };
  const soporte = validarArchivoFirma(fd.get('soporte'));
  if (!soporte.ok) return { errores: { soporte: soporte.error } };
  if (!soporte.archivo) return { errores: { soporte: 'Toma una foto de la incapacidad o sube el PDF.' } };
  if (!contenidoCoincide(new Uint8Array(await soporte.archivo.slice(0, 8).arrayBuffer()), soporte.tipo)) return { errores: { soporte: 'El archivo no es una foto o un PDF válido.' } };
  const id = await reportarIncapacidad(empleado.id, r.datos, soporte);
  await auditar({ actorId: empleado.id, accion: 'reportar_incapacidad', tabla: 'incapacidades', registroId: id, datos: { tipo: r.datos.tipo } }).catch(() => {});
  revalidatePath('/somos/solicitudes');
  return { exito: 'Listo, tu incapacidad quedó reportada. Administración la revisa y te responde aquí mismo.' };
};

export const cancelar = async (clase: 'permiso' | 'incapacidad', id: string): Promise<void> => {
  const empleado = await requireEmpleado();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return;
  await cancelarSolicitud(clase, id, empleado.id);
  revalidatePath('/somos/solicitudes');
};
