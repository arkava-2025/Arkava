/**
 * Reglas del login de admin, sin Next ni Supabase para poder probarlas.
 * Correo + contraseña; 5 intentos → 15 minutos (reservar_intento_admin en SQL).
 */
export interface AdminFila {
  id: string;
  email: string;
  nombre: string;
  password_hash: string;
  activo: boolean;
  sesion_version: number;
}

/**
 * Un solo mensaje para correo inexistente, contraseña mala y cuenta bloqueada:
 * si el bloqueo tuviera mensaje propio, delataría qué correos existen.
 */
export const MENSAJE_ADMIN =
  'Correo o contraseña incorrectos. Tras varios intentos fallidos el acceso se bloquea por unos minutos.';

/** El límite por IP no delata ninguna cuenta: puede decirlo claro. */
export const MENSAJE_BLOQUEO_IP = 'Demasiados intentos desde esta conexión. Intenta de nuevo en 15 minutos.';

export type ResultadoLogin<T> = ({ ok: true } & T) | { ok: false; error: string };

export const resolverLoginAdmin = async (
  entrada: { email: string; password: string },
  deps: {
    buscar: (email: string) => Promise<AdminFila | null>;
    verificar: (password: string, hash: string | null) => Promise<boolean>;
    /** Cuenta el intento y dice si cabe; atómico en SQL, antes de bcrypt. */
    reservarIntento: (id: string) => Promise<boolean>;
    confirmarIntento: (id: string) => Promise<void>;
  },
): Promise<ResultadoLogin<{ admin: AdminFila }>> => {
  const email = entrada.email.trim().toLowerCase();
  if (!email || !entrada.password) return { ok: false, error: 'Escribe tu correo y tu contraseña.' };

  const admin = await deps.buscar(email);
  const candidato = admin?.activo ? admin : null;
  const permitido = candidato ? await deps.reservarIntento(candidato.id) : false;

  // Siempre corre bcrypt (contra el hash falso si no hay candidato): mismo tiempo de respuesta.
  const ok = await deps.verificar(entrada.password, permitido && candidato ? candidato.password_hash : null);
  if (!candidato || !ok) return { ok: false, error: MENSAJE_ADMIN };

  await deps.confirmarIntento(candidato.id);
  return { ok: true, admin: candidato };
};
