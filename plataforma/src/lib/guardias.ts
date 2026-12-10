import 'server-only';
import { redirect } from 'next/navigation';
import { buscarAdminPorId } from '@/lib/db/identidad';
import type { AdminFila } from '@/lib/login-admin';
import { leerSesion } from '@/lib/sesion';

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
