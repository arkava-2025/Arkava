import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { COOKIE_PORTAL, decidirRuta, portalDesdeHost, type Portal } from '@/lib/portal';

/**
 * Chequeo optimista: firma del JWT para admin y somos, presencia del token
 * para la tablet. La autorización real se repite en cada página y acción con
 * requireAdmin / requireEmpleado / requireDispositivo, que además consultan
 * la base (usuario activo, sesion_version, dispositivo activo).
 */
const cookieValida = async (portal: Portal, token: string | undefined): Promise<boolean> => {
  if (!token) return false;
  if (portal === 'obra') return true;
  const secreto = process.env.AUTH_SECRET;
  if (!secreto) return false;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secreto), {
      algorithms: ['HS256'],
    });
    return payload.portal === portal;
  } catch {
    return false;
  }
};

export async function proxy(request: NextRequest) {
  const host = request.headers.get('host');
  const portal = portalDesdeHost(host);
  const tieneCookie = portal
    ? await cookieValida(portal, request.cookies.get(COOKIE_PORTAL[portal])?.value)
    : false;

  const decision = decidirRuta({
    host,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    tieneCookie,
  });

  if (decision.tipo === '404') return new NextResponse(null, { status: 404 });
  const destino = new URL(decision.destino, request.url);
  return decision.tipo === 'redirigir' ? NextResponse.redirect(destino) : NextResponse.rewrite(destino);
}

export const config = {
  /**
   * Todo pasa por aquí menos los assets con extensión y /api: las rutas de
   * /api las llaman crons sin cookie y se protegen solas (CRON_SECRET).
   * Nada de lo que viva en public/ queda detrás de la sesión.
   */
  matcher: ['/((?!api/|_next/static|_next/image|.*\\..+$).*)'],
};
