import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import type { AdminFila } from '@/lib/login-admin';
import type { EmpleadoFila } from '@/lib/login-somos';
import type { DispositivoFila } from '@/lib/emparejar';

/** Única capa que habla con Supabase para el acceso. Los errores de la base se propagan. */

const COLUMNAS_ADMIN = 'id, email, nombre, password_hash, activo, sesion_version';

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

/** Intentos: se reservan antes de verificar (atómico en SQL) y un acierto se confirma. */
const rpcBooleano = async (fn: string, args: Record<string, string>): Promise<boolean> =>
  (await una<boolean>(supabaseAdmin().rpc(fn, args))) === true;

const rpcVacio = async (fn: string, args: Record<string, string>): Promise<void> => {
  await una(supabaseAdmin().rpc(fn, args));
};

export const reservarIntentoAdmin = (id: string) => rpcBooleano('reservar_intento_admin', { p_usuario: id });
export const confirmarIntentoAdmin = (id: string) => rpcVacio('confirmar_intento_admin', { p_usuario: id });

const COLUMNAS_EMPLEADO = 'id, documento, nombres, apellidos, estado, pin_hash, pin_temporal, sesion_version';

export const buscarEmpleadoPorDocumento = (documento: string): Promise<EmpleadoFila | null> =>
  una(supabaseAdmin().from('empleados').select(COLUMNAS_EMPLEADO).eq('documento', documento).maybeSingle<EmpleadoFila>());

export const buscarEmpleadoPorId = (id: string): Promise<EmpleadoFila | null> =>
  una(supabaseAdmin().from('empleados').select(COLUMNAS_EMPLEADO).eq('id', id).maybeSingle<EmpleadoFila>());

export const reservarIntentoPin = (id: string) => rpcBooleano('reservar_intento_pin', { p_empleado: id });
export const confirmarIntentoPin = (id: string) => rpcVacio('confirmar_intento_pin', { p_empleado: id });
export const reservarIntentoIp = (ip: string) => rpcBooleano('reservar_intento_ip', { p_ip: ip });
export const liberarIntentoIp = (ip: string) => rpcVacio('liberar_intento_ip', { p_ip: ip });

const COLUMNAS_DISPOSITIVO = 'id, nombre, proyecto_id, activo, codigo_expira_en';

export const buscarDispositivoPorCodigo = (codigoHash: string): Promise<DispositivoFila | null> =>
  una(
    supabaseAdmin()
      .from('dispositivos')
      .select(COLUMNAS_DISPOSITIVO)
      .eq('codigo_emparejamiento_hash', codigoHash)
      .maybeSingle<DispositivoFila>(),
  );

/** Guarda el token y quema el código: no sirve para emparejar una segunda tablet. */
export const guardarTokenDispositivo = async (id: string, tokenHash: string): Promise<void> => {
  await una(
    supabaseAdmin()
      .from('dispositivos')
      .update({ token_hash: tokenHash, codigo_emparejamiento_hash: null, codigo_expira_en: null })
      .eq('id', id),
  );
};

export type DispositivoConProyecto = DispositivoFila & { proyecto_nombre: string | null };

export const buscarDispositivoPorToken = async (tokenHash: string): Promise<DispositivoConProyecto | null> => {
  const fila = await una(
    supabaseAdmin()
      .from('dispositivos')
      .select(`${COLUMNAS_DISPOSITIVO}, proyectos(nombre)`)
      .eq('token_hash', tokenHash)
      .maybeSingle<DispositivoFila & { proyectos: { nombre: string } | null }>(),
  );
  if (!fila) return null;
  const { proyectos, ...dispositivo } = fila;
  return { ...dispositivo, proyecto_nombre: proyectos?.nombre ?? null };
};

/** Guarda el PIN que eligió el empleado si su versión de sesión no cambió; devuelve la nueva versión. */
export const guardarPinEmpleado = async (id: string, pinHash: string, version: number): Promise<number | null> => {
  const { data, error } = await supabaseAdmin()
    .from('empleados')
    .update({ pin_hash: pinHash, pin_temporal: false, sesion_version: version + 1 })
    .eq('id', id)
    .eq('sesion_version', version)
    .select('sesion_version')
    .maybeSingle<{ sesion_version: number }>();
  if (error) throw new Error(error.message);
  return data?.sesion_version ?? null;
};
