import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import type { AdminFila } from '@/lib/login-admin';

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
