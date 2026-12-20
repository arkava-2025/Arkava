import { cache } from 'react';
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
import { destinoSomos } from '@/lib/somos/acceso';
import { guardarCookieSesion, leerCookie, leerSesion } from '@/lib/sesion';
import { encargadoHoy } from '@/lib/db/encargado';
import { validarSesionEncargado } from '@/lib/asistencia/encargado';
import { hoyBogota } from '@/lib/fechas';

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

/** Una sola consulta por petición aunque la pidan el layout y la página. */
const empleadoDeSesion = cache(async (): Promise<EmpleadoFila | null> => {
  const sesion = await leerSesion('somos');
  const empleado = sesion ? await buscarEmpleadoPorId(sesion.sub) : null;
  return validarSesionEmpleado(sesion, empleado) ? empleado : null;
});

/**
 * Sesión de Somos Arkava (cada página, ruta y acción la valida: el layout no es
 * frontera de seguridad). Con el PIN inicial se puede entrar; cambiarlo es opcional.
 */
export const requireEmpleado = async (): Promise<EmpleadoFila> => {
  const empleado = await empleadoDeSesion();
  const destino = destinoSomos(empleado);
  if (destino) redirect(destino);
  return empleado as EmpleadoFila;
};

/** Id del admin si esta sesión de Somos es una vista de admin (solo lectura); null si es el empleado. */
export const vistaAdmin = cache(async (): Promise<string | null> => (await leerSesion('somos'))?.a ?? null);

/** Para las acciones de Somos: en la vista de admin no se cambia nada. */
export const bloqueoVistaAdmin = async (): Promise<string | null> =>
  (await vistaAdmin()) ? 'Estás viendo Somos como administración: solo lectura. Esta acción la hace el empleado.' : null;

/** La tablet se identifica por su token; desactivarla en admin la saca al instante. */
export const requireDispositivo = async (): Promise<DispositivoConProyecto> => {
  const token = await leerCookie('obra');
  const dispositivo = token ? await buscarDispositivoPorToken(sha256Hex(token)) : null;
  if (!dispositivo || !dispositivo.activo) redirect('/emparejar');
  return dispositivo;
};

/**
 * Modo encargado: tablet válida + sesión corta del encargado que sigue siendo
 * el encargado vigente de la obra, con el mismo PIN. Cada uso renueva los 10 minutos.
 * Sin sesión válida devuelve null (la página muestra el teclado de PIN).
 */
export const sesionEncargado = async (): Promise<{ dispositivo: DispositivoConProyecto; encargadoId: string } | null> => {
  const dispositivo = await requireDispositivo();
  if (!dispositivo.proyecto_id) return null;
  const carga = await leerSesion('encargado');
  if (!carga) return null;
  const actual = await encargadoHoy(dispositivo.proyecto_id, hoyBogota());
  if (!validarSesionEncargado(carga, actual, dispositivo.id)) return null;
  await guardarCookieSesion({ sub: carga.sub, portal: 'encargado', v: carga.v, d: dispositivo.id }).catch(() => {});
  return { dispositivo, encargadoId: carga.sub };
};
