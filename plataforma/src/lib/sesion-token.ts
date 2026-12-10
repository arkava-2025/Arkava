import { SignJWT, jwtVerify } from 'jose';

/**
 * JWT de sesión de admin y somos. Separado de sesion.ts (que usa cookies() y
 * env) para poder probarlo sin Next. La tablet no usa JWT: ver dispositivo-token.ts.
 */
export type PortalSesion = 'admin' | 'somos';

export interface CargaSesion {
  sub: string;
  portal: PortalSesion;
  /** sesion_version del usuario al iniciar sesión; si cambia, la sesión muere. */
  v: number;
}

/** Admin 8 horas (una jornada); somos 30 días en el celular del empleado. */
export const DURACION_SEGUNDOS: Record<PortalSesion, number> = {
  admin: 60 * 60 * 8,
  somos: 60 * 60 * 24 * 30,
};

const llave = (secreto: string) => new TextEncoder().encode(secreto);

export const firmarSesion = (c: CargaSesion, secreto: string): Promise<string> =>
  new SignJWT({ portal: c.portal, v: c.v })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(c.sub)
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SEGUNDOS[c.portal]}s`)
    .sign(llave(secreto));

export const verificarSesion = async (
  token: string | undefined,
  portal: PortalSesion,
  secreto: string,
): Promise<CargaSesion | null> => {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, llave(secreto), { algorithms: ['HS256'] });
    if (payload.portal !== portal || typeof payload.sub !== 'string' || typeof payload.v !== 'number') {
      return null;
    }
    return { sub: payload.sub, portal, v: payload.v };
  } catch {
    return null;
  }
};
