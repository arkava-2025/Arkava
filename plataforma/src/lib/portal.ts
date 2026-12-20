/**
 * Enrutamiento por subdominio. Una sola app sirve los tres portales:
 * admin.arkava.com.co → app/admin, somos.… → app/somos, obra.… → app/obra.
 * Lógica pura (sin Next) para poder probarla; proxy.ts solo la traduce.
 */
export type Portal = 'admin' | 'somos' | 'obra';

export const PORTALES: readonly Portal[] = ['admin', 'somos', 'obra'];

export const COOKIE_PORTAL: Record<Portal, string> = {
  admin: 'ark_admin',
  somos: 'ark_somos',
  obra: 'ark_obra',
};

export const RUTA_LOGIN: Record<Portal, string> = {
  admin: '/login',
  somos: '/login',
  obra: '/emparejar',
};

export type Decision = { tipo: 'reescribir' | 'redirigir'; destino: string } | { tipo: '404' };

const esPortal = (valor: string): valor is Portal => (PORTALES as readonly string[]).includes(valor);

export const portalDesdeHost = (host: string | null): Portal | null => {
  if (!host) return null;
  const label = host.split(':')[0].split('.')[0].toLowerCase();
  return esPortal(label) ? label : null;
};

export const decidirRuta = (i: {
  host: string | null;
  pathname: string;
  search: string;
  tieneCookie: boolean;
}): Decision => {
  const portal = portalDesdeHost(i.host);
  if (!portal) return { tipo: '404' };

  // Las carpetas internas solo se alcanzan por reescritura: así un portal
  // nunca sirve páginas de otro (somos.…/admin/empleados).
  const primerSegmento = i.pathname.split('/')[1] ?? '';
  if (esPortal(primerSegmento)) return { tipo: '404' };

  // La pantalla de acceso se sirve siempre, con o sin cookie. Una cookie con
  // firma válida puede ser de una sesión revocada (PIN cambiado, usuario
  // desactivado, tablet re-emparejada): el guard la manda aquí y devolverla al
  // inicio dejaría al navegador en un bucle de redirecciones.
  const login = RUTA_LOGIN[portal];
  if (i.pathname === login) return { tipo: 'reescribir', destino: `/${portal}${login}` };
  // Somos recibe aquí el pase con el que admin abre el portal como un empleado.
  if (portal === 'somos' && i.pathname === '/ver') return { tipo: 'reescribir', destino: `/somos/ver${i.search}` };

  if (!i.tieneCookie) {
    // La tablet no vuelve a una ruta concreta: tras emparejar siempre va al inicio.
    if (portal === 'obra' || i.pathname === '/') return { tipo: 'redirigir', destino: login };
    const next = new URLSearchParams({ next: `${i.pathname}${i.search}` });
    return { tipo: 'redirigir', destino: `${login}?${next}` };
  }

  const interna = i.pathname === '/' ? `/${portal}` : `/${portal}${i.pathname}`;
  return { tipo: 'reescribir', destino: `${interna}${i.search}` };
};
