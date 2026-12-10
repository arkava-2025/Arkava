import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import type { AdminFila } from '@/lib/login-admin';
import type { EmpleadoFila } from '@/lib/login-somos';

/** Única capa que habla con Supabase para el acceso. Los errores de la base se propagan. */

const COLUMNAS_ADMIN = 'id, email, nombre, password_hash, activo, sesion_version, bloqueado_hasta';

const una = async <T>(consulta: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T | null> => {
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  return data;
};

export const buscarAdminPorEmail = (email: string): Promise<AdminFila | null> =>
  // El índice único es sobre lower(email); los correos se guardan en minúsculas (crear-admin).
  una(supabaseAdmin().from('usuarios_admin').select(COLUMNAS_ADMIN).eq('email', email).maybeSingle<AdminFila>());

export const buscarAdminPorId = (id: string): Promise<AdminFila | null> =>
  una(supabaseAdmin().from('usuarios_admin').select(COLUMNAS_ADMIN).eq('id', id).maybeSingle<AdminFila>());

export const registrarIntentoAdmin = (id: string, ok: boolean): Promise<string | null> =>
  una(supabaseAdmin().rpc('registrar_intento_admin', { p_usuario: id, p_ok: ok }));

const COLUMNAS_EMPLEADO = 'id, documento, nombres, apellidos, estado, pin_hash, sesion_version, pin_bloqueado_hasta';

export const buscarEmpleadoPorDocumento = (documento: string): Promise<EmpleadoFila | null> =>
  una(supabaseAdmin().from('empleados').select(COLUMNAS_EMPLEADO).eq('documento', documento).maybeSingle<EmpleadoFila>());

export const buscarEmpleadoPorId = (id: string): Promise<EmpleadoFila | null> =>
  una(supabaseAdmin().from('empleados').select(COLUMNAS_EMPLEADO).eq('id', id).maybeSingle<EmpleadoFila>());

export const registrarIntentoPin = (id: string, ok: boolean): Promise<string | null> =>
  una(supabaseAdmin().rpc('registrar_intento_pin', { p_empleado: id, p_ok: ok }));

export const ipPermitida = async (ip: string): Promise<boolean> =>
  (await una<boolean>(supabaseAdmin().rpc('ip_permitida', { p_ip: ip }))) ?? false;

export const registrarFalloIp = async (ip: string): Promise<void> => {
  await una(supabaseAdmin().rpc('registrar_fallo_ip', { p_ip: ip }));
};
