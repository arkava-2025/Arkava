import 'server-only';

/**
 * Lectura de variables de entorno con fallo temprano y mensaje claro.
 * Ninguna lleva prefijo NEXT_PUBLIC_: todas son de servidor.
 */
const leer = (nombre: string): string => {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(
      `Falta la variable de entorno ${nombre}. Revisa plataforma/.env.local (o las env vars del proyecto en Vercel).`,
    );
  }
  return valor;
};

export const env = {
  get supabaseUrl() {
    return leer('SUPABASE_URL');
  },
  get supabaseServiceRoleKey() {
    return leer('SUPABASE_SERVICE_ROLE_KEY');
  },
  get authSecret() {
    const secreto = leer('AUTH_SECRET');
    if (secreto.length < 32) throw new Error('AUTH_SECRET debe tener al menos 32 caracteres.');
    return secreto;
  },
};
