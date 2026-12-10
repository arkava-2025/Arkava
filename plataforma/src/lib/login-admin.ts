/**
 * Reglas del login de admin, sin Next ni Supabase para poder probarlas.
 * Correo + contraseña; 5 fallos → 15 minutos (lo cuenta registrar_intento_admin en SQL).
 */
export interface AdminFila {
  id: string;
  email: string;
  nombre: string;
  password_hash: string;
  activo: boolean;
  sesion_version: number;
  bloqueado_hasta: string | null;
}

export const MENSAJE_BLOQUEO = 'Demasiados intentos. Intenta de nuevo más tarde.';
const MENSAJE_GENERICO = 'Correo o contraseña incorrectos.';

export type ResultadoLogin<T> = { ok: true } & T | { ok: false; error: string };

/** Postgres devuelve 'infinity' para el bloqueo diario del PIN; en JS eso sería NaN. */
export const estaBloqueado = (hasta: string | null, ahora: Date): boolean =>
  hasta === 'infinity' || (hasta !== null && new Date(hasta).getTime() > ahora.getTime());

export const resolverLoginAdmin = async (
  entrada: { email: string; password: string },
  deps: {
    buscar: (email: string) => Promise<AdminFila | null>;
    verificar: (password: string, hash: string | null) => Promise<boolean>;
    registrarIntento: (id: string, ok: boolean) => Promise<string | null>;
    ahora: Date;
  },
): Promise<ResultadoLogin<{ admin: AdminFila }>> => {
  const email = entrada.email.trim().toLowerCase();
  if (!email || !entrada.password) return { ok: false, error: 'Escribe tu correo y tu contraseña.' };

  const admin = await deps.buscar(email);
  if (admin && estaBloqueado(admin.bloqueado_hasta, deps.ahora)) {
    return { ok: false, error: MENSAJE_BLOQUEO };
  }

  // Se verifica aunque el admin no exista o esté inactivo: mismo tiempo de respuesta.
  const ok = await deps.verificar(entrada.password, admin?.password_hash ?? null);
  if (!admin || !admin.activo) return { ok: false, error: MENSAJE_GENERICO };

  const bloqueadoHasta = await deps.registrarIntento(admin.id, ok);
  if (!ok) {
    return { ok: false, error: estaBloqueado(bloqueadoHasta, deps.ahora) ? MENSAJE_BLOQUEO : MENSAJE_GENERICO };
  }
  return { ok: true, admin };
};
