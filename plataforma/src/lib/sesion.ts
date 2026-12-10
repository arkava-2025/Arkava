import 'server-only';
import { cookies } from 'next/headers';
import { env } from './env';
import { COOKIE_PORTAL, type Portal } from './portal';
import { DURACION_SEGUNDOS, firmarSesion, verificarSesion, type CargaSesion, type PortalSesion } from './sesion-token';

const opcionesCookie = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge,
});

/** Cada portal tiene su cookie, sin `domain`: la sesión de un subdominio no sirve en otro. */
export const guardarCookieSesion = async (c: CargaSesion): Promise<void> => {
  const token = await firmarSesion(c, env.authSecret);
  (await cookies()).set(COOKIE_PORTAL[c.portal], token, opcionesCookie(DURACION_SEGUNDOS[c.portal]));
};

/** Cookie de la tablet: el token en claro, un año. */
export const guardarCookieDispositivo = async (token: string): Promise<void> => {
  (await cookies()).set(COOKIE_PORTAL.obra, token, opcionesCookie(60 * 60 * 24 * 365));
};

export const leerSesion = async (portal: PortalSesion): Promise<CargaSesion | null> =>
  verificarSesion((await cookies()).get(COOKIE_PORTAL[portal])?.value, portal, env.authSecret);

export const leerCookie = async (portal: Portal): Promise<string | undefined> =>
  (await cookies()).get(COOKIE_PORTAL[portal])?.value;

export const borrarCookie = async (portal: Portal): Promise<void> => {
  (await cookies()).delete(COOKIE_PORTAL[portal]);
};
