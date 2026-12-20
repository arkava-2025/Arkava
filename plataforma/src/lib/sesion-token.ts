import { SignJWT, jwtVerify } from 'jose';

/**
 * JWT de sesión de admin y somos. Separado de sesion.ts (que usa cookies() y
 * env) para poder probarlo sin Next. La tablet no usa JWT: ver dispositivo-token.ts.
 */
/** 'encargado' = modo encargado en la tablet de obra (sesión corta). */
export type PortalSesion = 'admin' | 'somos' | 'encargado';

export interface CargaSesion {
  sub: string;
  portal: PortalSesion;
  /** sesion_version del usuario al iniciar sesión; si cambia, la sesión muere. */
  v: number;
  /** Dispositivo donde se abrió (solo encargado). */
  d?: string;
  /** Admin que mira Somos como el empleado (solo lectura, sesión de 1 hora). */
  a?: string;
}

/** Sesión de Somos abierta por un admin para ver como el empleado. */
export const DURACION_VISTA_ADMIN = 60 * 60;

/** Admin 8 horas (una jornada); somos 30 días en el celular; encargado 10 minutos (se renueva con cada acción). */
export const DURACION_SEGUNDOS: Record<PortalSesion, number> = {
  admin: 60 * 60 * 8,
  somos: 60 * 60 * 24 * 30,
  encargado: 60 * 10,
};

const llave = (secreto: string) => new TextEncoder().encode(secreto);

export const firmarSesion = (c: CargaSesion, secreto: string): Promise<string> =>
  new SignJWT({ portal: c.portal, v: c.v, ...(c.d ? { d: c.d } : {}), ...(c.a ? { a: c.a } : {}) })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(c.sub)
    .setIssuedAt()
    .setExpirationTime(`${c.a ? DURACION_VISTA_ADMIN : DURACION_SEGUNDOS[c.portal]}s`)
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
    return { sub: payload.sub, portal, v: payload.v, ...(typeof payload.d === 'string' ? { d: payload.d } : {}), ...(typeof payload.a === 'string' ? { a: payload.a } : {}) };
  } catch {
    return null;
  }
};

/**
 * Pase de un solo minuto con el que admin abre Somos como un empleado: admin y Somos
 * están en subdominios distintos y no comparten cookies.
 */
export const firmarPaseVista = (p: { empleado: string; admin: string }, secreto: string): Promise<string> =>
  new SignJWT({ tipo: 'vista_somos', a: p.admin }).setProtectedHeader({ alg: 'HS256' }).setSubject(p.empleado).setIssuedAt().setExpirationTime('60s').sign(llave(secreto));

export const verificarPaseVista = async (token: string | null, secreto: string): Promise<{ empleado: string; admin: string } | null> => {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, llave(secreto), { algorithms: ['HS256'] });
    if (payload.tipo !== 'vista_somos' || typeof payload.sub !== 'string' || typeof payload.a !== 'string') return null;
    return { empleado: payload.sub, admin: payload.a };
  } catch {
    return null;
  }
};
