import { describe, expect, it } from 'vitest';
import { decidirRuta, portalDesdeHost } from './portal';

const ruta = (host: string | null, url: string, tieneCookie: boolean) => {
  const [pathname, query] = url.split('?');
  return decidirRuta({ host, pathname, search: query ? `?${query}` : '', tieneCookie });
};

describe('portalDesdeHost', () => {
  it('lee el primer label del host sin puerto y en minúsculas', () => {
    expect(portalDesdeHost('admin.localhost:3000')).toBe('admin');
    expect(portalDesdeHost('somos.arkava.com.co')).toBe('somos');
    expect(portalDesdeHost('OBRA.arkava.com.co')).toBe('obra');
  });

  it('devuelve null con un host desconocido o vacío', () => {
    expect(portalDesdeHost('arkava.com.co')).toBeNull();
    expect(portalDesdeHost('www.arkava.com.co')).toBeNull();
    expect(portalDesdeHost(null)).toBeNull();
  });
});

describe('decidirRuta', () => {
  it('sin cookie en la raíz redirige al login sin next', () => {
    expect(ruta('admin.localhost:3000', '/', false)).toEqual({ tipo: 'redirigir', destino: '/login' });
  });

  it('sin cookie en una ruta interna redirige al login con next', () => {
    expect(ruta('somos.arkava.com.co', '/puntos?x=1', false)).toEqual({
      tipo: 'redirigir',
      destino: '/login?next=%2Fpuntos%3Fx%3D1',
    });
  });

  it('/ver de Somos se sirve sin cookie (pase de admin); en otro portal no', () => {
    expect(ruta('somos.arkava.com.co', '/ver?t=abc', false)).toEqual({ tipo: 'reescribir', destino: '/somos/ver?t=abc' });
    expect(ruta('admin.arkava.com.co', '/ver', false)).toEqual({ tipo: 'redirigir', destino: '/login?next=%2Fver' });
  });

  it('con cookie reescribe a la carpeta del portal', () => {
    expect(ruta('somos.arkava.com.co', '/puntos', true)).toEqual({ tipo: 'reescribir', destino: '/somos/puntos' });
    expect(ruta('ADMIN.arkava.com.co', '/', true)).toEqual({ tipo: 'reescribir', destino: '/admin' });
  });

  it('la reescritura conserva la query', () => {
    expect(ruta('admin.arkava.com.co', '/empleados?q=ana', true)).toEqual({
      tipo: 'reescribir',
      destino: '/admin/empleados?q=ana',
    });
  });

  it('obra sin cookie va a emparejar y sin next', () => {
    expect(ruta('obra.arkava.com.co', '/', false)).toEqual({ tipo: 'redirigir', destino: '/emparejar' });
    expect(ruta('obra.arkava.com.co', '/avances', false)).toEqual({ tipo: 'redirigir', destino: '/emparejar' });
  });

  it('la pantalla de login sin cookie se reescribe al portal', () => {
    expect(ruta('admin.arkava.com.co', '/login', false)).toEqual({ tipo: 'reescribir', destino: '/admin/login' });
    expect(ruta('obra.arkava.com.co', '/emparejar', false)).toEqual({ tipo: 'reescribir', destino: '/obra/emparejar' });
  });

  it('la pantalla de login siempre se sirve aunque haya cookie (sesión revocada no hace bucle)', () => {
    // Una cookie con firma válida puede pertenecer a una sesión revocada (PIN cambiado,
    // usuario desactivado, tablet re-emparejada): el guard la manda al login y el
    // login no puede devolverla al inicio, o el navegador entra en bucle.
    expect(ruta('admin.arkava.com.co', '/login', true)).toEqual({ tipo: 'reescribir', destino: '/admin/login' });
    expect(ruta('somos.arkava.com.co', '/login', true)).toEqual({ tipo: 'reescribir', destino: '/somos/login' });
    expect(ruta('obra.arkava.com.co', '/emparejar', true)).toEqual({ tipo: 'reescribir', destino: '/obra/emparejar' });
  });

  it('las carpetas internas nunca se sirven directo', () => {
    expect(ruta('somos.arkava.com.co', '/admin/empleados', true)).toEqual({ tipo: '404' });
    expect(ruta('admin.arkava.com.co', '/somos', true)).toEqual({ tipo: '404' });
    expect(ruta('admin.arkava.com.co', '/obra/emparejar', false)).toEqual({ tipo: '404' });
  });

  it('host desconocido da 404', () => {
    expect(ruta('arkava.com.co', '/', true)).toEqual({ tipo: '404' });
    expect(ruta(null, '/', true)).toEqual({ tipo: '404' });
  });
});
