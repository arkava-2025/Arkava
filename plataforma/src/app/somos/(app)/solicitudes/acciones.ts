'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { cancelarSolicitud, chequeoSolicitud, MAX_PENDIENTES, pedirPermiso, reportarIncapacidad } from '@/lib/db/solicitudes';
import { cancelarAdelanto, pedirAdelanto } from '@/lib/db/prestamos';
import { cancelarCanje, solicitarCanje } from '@/lib/db/canjes';
import { leerMonto } from '@/lib/dinero';
import { hoyBogota } from '@/lib/fechas';
import { bloqueoVistaAdmin, requireEmpleado } from '@/lib/guardias';
import { contenidoCoincide, validarArchivoFirma } from '@/lib/llamados/validar';
import { validarIncapacidad, validarSolicitudPermiso } from '@/lib/somos/solicitudes';

export interface EstadoSolicitud {
  error?: string;
  errores?: Record<string, string>;
  exito?: string;
  /** Cambia en cada envío exitoso para limpiar el formulario. */
  enviados?: number;
}

const revisarCruce = async (empleadoId: string, desde: string, hasta: string): Promise<string | null> => {
  const c = await chequeoSolicitud(empleadoId, desde, hasta);
  if (c.pendientes >= MAX_PENDIENTES) return `Ya tienes ${c.pendientes} solicitudes en revisión. Espera la respuesta de administración antes de enviar otra.`;
  if (c.cruce) return 'Ya tienes un permiso o una incapacidad (en revisión o aprobado) en esas fechas. Míralo abajo en "Mis solicitudes".';
  return null;
};

export const pedir = async (_p: EstadoSolicitud, fd: FormData): Promise<EstadoSolicitud> => {
  const empleado = await requireEmpleado();
  const bloqueo = await bloqueoVistaAdmin();
  if (bloqueo) return { error: bloqueo, enviados: _p.enviados };
  const r = validarSolicitudPermiso(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores, enviados: _p.enviados };
  const cruce = await revisarCruce(empleado.id, r.datos.fecha_inicio, r.datos.fecha_fin);
  if (cruce) return { error: cruce, enviados: _p.enviados };
  const id = await pedirPermiso(empleado.id, r.datos);
  await auditar({ actorId: empleado.id, accion: 'pedir_permiso', tabla: 'permisos', registroId: id, datos: { portal: 'somos', tipo: r.datos.tipo } }).catch(() => {});
  revalidatePath('/somos/solicitudes');
  return { exito: 'Listo, tu solicitud quedó enviada. Administración te responde aquí mismo.', enviados: (_p.enviados ?? 0) + 1 };
};

export const reportar = async (_p: EstadoSolicitud, fd: FormData): Promise<EstadoSolicitud> => {
  const empleado = await requireEmpleado();
  const bloqueo = await bloqueoVistaAdmin();
  if (bloqueo) return { error: bloqueo, enviados: _p.enviados };
  const n = _p.enviados;
  const r = validarIncapacidad(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores, enviados: n };
  const soporte = validarArchivoFirma(fd.get('soporte'));
  if (!soporte.ok) return { errores: { soporte: soporte.error }, enviados: n };
  if (!soporte.archivo) return { errores: { soporte: 'Toma una foto de la incapacidad o sube el PDF.' }, enviados: n };
  if (!contenidoCoincide(new Uint8Array(await soporte.archivo.slice(0, 8).arrayBuffer()), soporte.tipo)) return { errores: { soporte: 'El archivo no es una foto o un PDF válido.' }, enviados: n };
  const cruce = await revisarCruce(empleado.id, r.datos.fecha_inicio, r.datos.fecha_fin);
  if (cruce) return { error: cruce, enviados: n };
  const id = await reportarIncapacidad(empleado.id, r.datos, soporte);
  await auditar({ actorId: empleado.id, accion: 'reportar_incapacidad', tabla: 'incapacidades', registroId: id, datos: { portal: 'somos', tipo: r.datos.tipo } }).catch(() => {});
  revalidatePath('/somos/solicitudes');
  return { exito: 'Listo, tu incapacidad quedó reportada. Administración la revisa y te responde aquí mismo.', enviados: (n ?? 0) + 1 };
};

export const cancelar = async (clase: 'permiso' | 'incapacidad' | 'adelanto' | 'canje', id: string): Promise<{ error?: string }> => {
  const empleado = await requireEmpleado();
  const bloqueo = await bloqueoVistaAdmin();
  if (bloqueo) return { error: bloqueo };
  if (!['permiso', 'incapacidad', 'adelanto', 'canje'].includes(clase) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return { error: 'Solicitud inválida.' };
  const r =
    clase === 'adelanto' ? await cancelarAdelanto(id, empleado.id) : clase === 'canje' ? await cancelarCanje(id, empleado.id) : await cancelarSolicitud(clase, id, empleado.id);
  revalidatePath(clase === 'canje' ? '/somos/puntos' : clase === 'adelanto' ? '/somos/pagos' : '/somos/solicitudes');
  if (r.error) return { error: r.error };
  await auditar({ actorId: empleado.id, accion: 'cancelar_solicitud', tabla: { permiso: 'permisos', incapacidad: 'incapacidades', adelanto: 'prestamos', canje: 'canjes' }[clase], registroId: id, datos: { portal: 'somos' } }).catch(() => {});
  return {};
};

export const pedirAdelantoAccion = async (_p: EstadoSolicitud, fd: FormData): Promise<EstadoSolicitud> => {
  const empleado = await requireEmpleado();
  const bloqueo = await bloqueoVistaAdmin();
  if (bloqueo) return { error: bloqueo, enviados: _p.enviados };
  const n = _p.enviados;
  const monto = leerMonto(String(fd.get('monto') ?? ''));
  const motivo = String(fd.get('motivo') ?? '').trim().slice(0, 200);
  const errores: Record<string, string> = {};
  if (monto === null || monto > 100_000_000) errores.monto = 'Escribe el valor en pesos, por ejemplo 200.000.';
  if (!motivo) errores.motivo = 'Escribe una nota corta, por ejemplo: mercado.';
  if (Object.keys(errores).length) return { errores, enviados: n };
  const r = await pedirAdelanto(empleado.id, monto!, motivo, hoyBogota());
  if (r.error || !r.data) return { error: r.error ?? 'No se pudo enviar.', enviados: n };
  await auditar({ actorId: empleado.id, accion: 'pedir_adelanto', tabla: 'prestamos', registroId: r.data, datos: { portal: 'somos', monto } }).catch(() => {});
  revalidatePath('/somos/pagos');
  return { exito: 'Listo, tu préstamo quedó en revisión. Si lo aprueban, se descuenta completo en tu siguiente pago.', enviados: (n ?? 0) + 1 };
};

/** Canjea todo el saldo por un bono en dinero; los puntos quedan reservados hasta que admin responda. */
export const canjearAccion = async (_p: EstadoSolicitud): Promise<EstadoSolicitud> => {
  const empleado = await requireEmpleado();
  const bloqueo = await bloqueoVistaAdmin();
  if (bloqueo) return { error: bloqueo };
  const r = await solicitarCanje(empleado.id, hoyBogota());
  if (r.error || !r.data) return { error: r.error ?? 'No se pudo enviar.' };
  await auditar({ actorId: empleado.id, accion: 'solicitar_canje', tabla: 'canjes', registroId: r.data, datos: { portal: 'somos' } }).catch(() => {});
  revalidatePath('/somos/puntos');
  return { exito: 'Listo, tu canje quedó en revisión. Si lo aprueban, el bono llega en la siguiente nómina.' };
};
