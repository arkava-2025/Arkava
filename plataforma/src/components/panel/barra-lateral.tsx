'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from '@/components/marca';
import { useEffect, useState, type ReactNode } from 'react';

const ENLACES: [string, string][] = [
  ['/', 'Inicio'],
  ['/tablero', 'Tablero'],
  ['/empleados', 'Empleados'],
  ['/proyectos', 'Obras'],
  ['/asistencia', 'Asistencia'],
  ['/avances', 'Avances'],
  ['/novedades', 'Novedades'],
  ['/nomina', 'Nómina'],
  ['/puntos', 'Puntos'],
  ['/solicitudes', 'Solicitudes'],
  ['/permisos', 'Permisos'],
  ['/llamados', 'Llamados'],
  ['/alertas', 'Alertas'],
  ['/actividades', 'Actividades'],
  ['/festivos', 'Festivos'],
  ['/tablets', 'Tablets'],
  ['/guia', 'Guía'],
];

/**
 * Navegación del panel. En escritorio es una barra fija; en el celular es un panel
 * que entra desde la izquierda con el botón del menú. Las rutas son las visibles
 * (sin /admin): el proxy reescribe por subdominio.
 */
export const BarraLateral = ({ nombre, salir }: { nombre: string; salir: ReactNode }) => {
  const ruta = usePathname();
  const [abierta, setAbierta] = useState(false);
  const activa = (href: string) => (href === '/' ? ruta === '/' : ruta.startsWith(href));

  // Abierto en el celular: la página de atrás no se desplaza y Escape lo cierra.
  useEffect(() => {
    if (!abierta) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAbierta(false);
    window.addEventListener('keydown', tecla);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener('keydown', tecla);
    };
  }, [abierta]);

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between bg-marca px-4 py-2.5 text-white shadow-sm lg:hidden print:hidden">
        <p className="flex items-center gap-3">
          <Logo variante="blanco" className="h-7 w-auto" prioridad />
          <span className="text-sm font-medium text-white/80">Admin</span>
        </p>
        <button
          type="button"
          onClick={() => setAbierta(true)}
          aria-expanded={abierta}
          aria-controls="menu-panel"
          aria-label="Abrir el menú"
          className="flex h-11 w-11 items-center justify-center rounded-lg ring-1 ring-white/30 hover:bg-white/10"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>

      {/* Fondo oscuro detrás del panel en el celular: tocarlo cierra el menú. */}
      <div
        aria-hidden
        onClick={() => setAbierta(false)}
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity duration-[400ms] ease-out motion-reduce:transition-none lg:hidden print:hidden ${abierta ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />

      <aside
        id="menu-panel"
        aria-label="Menú del panel"
        className={`fixed inset-y-0 left-0 z-50 flex w-[82%] max-w-xs flex-col bg-marca text-white shadow-2xl transition-[translate,visibility] duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none lg:z-auto lg:w-60 lg:max-w-none lg:translate-x-0 lg:shadow-none print:hidden ${
          abierta ? 'visible translate-x-0' : 'max-lg:invisible -translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 pb-4 pt-5 lg:block lg:px-6 lg:pb-7 lg:pt-7">
          <div>
            <Logo variante="blanco" className="h-9 w-auto lg:h-11" />
            <p className="mt-2 text-xs font-medium uppercase tracking-[0.25em] text-marca-pastel">Administración</p>
          </div>
          <button
            type="button"
            onClick={() => setAbierta(false)}
            aria-label="Cerrar el menú"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-white/80 ring-1 ring-white/25 hover:bg-white/10 lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3">
          {ENLACES.map(([href, texto], i) => (
            <Link
              key={href}
              href={href}
              onClick={() => setAbierta(false)}
              aria-current={activa(href) ? 'page' : undefined}
              // En el celular las opciones entran escalonadas detrás del panel.
              style={{ transitionDelay: abierta ? `${120 + i * 25}ms` : '0ms' }}
              className={`flex min-h-12 items-center rounded-xl px-4 text-base font-medium transition-[background-color,color,opacity,translate] duration-300 ease-out motion-reduce:transition-none lg:min-h-0 lg:rounded-lg lg:px-3 lg:py-2 lg:text-sm lg:opacity-100 lg:translate-x-0 ${
                abierta ? 'translate-x-0 opacity-100' : 'max-lg:-translate-x-3 max-lg:opacity-0'
              } ${activa(href) ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
            >
              {texto}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-between gap-2 border-t border-white/15 px-5 py-4 text-sm">
          <span className="truncate text-white/80">{nombre}</span>
          {salir}
        </div>
      </aside>
    </>
  );
};
