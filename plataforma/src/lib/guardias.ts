import 'server-only';
import { redirect } from 'next/navigation';
import {
  buscarAdminPorId,
  buscarDispositivoPorToken,
  buscarEmpleadoPorId,
  type DispositivoConProyecto,
} from '@/lib/db/identidad';
import { sha256Hex } from '@/lib/dispositivo-token';
import type { AdminFila } from '@/lib/login-admin';
import { validarSesionEmpleado, type EmpleadoFila } from '@/lib/login-somos';
import { leerCookie, leerSesion } from '@/lib/sesion';

/**
 * Autorización real. El proxy solo revisa la firma; aquí se relee el usuario
 * para que desactivarlo o cambiarle la contraseña (sesion_version) cierre sus
 * sesiones al instante. Cada página y server action con datos pasa por aquí.
 */
export const requireAdmin = async (): Promise<AdminFila> => {
  const sesion = await leerSesion('admin');
  const admin = sesion ? await buscarAdminPorId(sesion.sub) : null;
  if (!sesion || !admin || !admin.activo || admin.sesion_version !== sesion.v) redirect('/login');
  return admin;
};

export const requireEmpleado = async (): Promise<EmpleadoFila> => {
  const sesion = await leerSesion('somos');
  const empleado = sesion ? await buscarEmpleadoPorId(sesion.sub) : null;
  if (!validarSesionEmpleado(sesion, empleado)) redirect('/login');
  return empleado as EmpleadoFila;
};

/** La tablet se identifica por su token; desactivarla en admin la saca al instante. */
export const requireDispositivo = async (): Promise<DispositivoConProyecto> => {
  const token = await leerCookie('obra');
  const dispositivo = token ? await buscarDispositivoPorToken(sha256Hex(token)) : null;
  if (!dispositivo || !dispositivo.activo) redirect('/emparejar');
  return dispositivo;
};
