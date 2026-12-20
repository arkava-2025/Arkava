'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ICONOS: Record<string, string> = {
  '/': 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  '/puntos': 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  '/jornadas': 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  '/pagos': 'M3 7h18v10H3zM3 10h18M7 14h3',
  '/llamados': 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  '/solicitudes': 'M8 3v3M16 3v3M4 8h16M5 5h14v15H5zM9 14l2 2 4-4',
};

const ENLACES: [string, string][] = [
  ['/', 'Inicio'],
  ['/puntos', 'Puntos'],
  ['/jornadas', 'Jornadas'],
  ['/pagos', 'Pagos'],
  ['/llamados', 'Llamados'],
  ['/solicitudes', 'Permisos'],
];

/** Barra inferior para el celular, con íconos y botones grandes; en pantallas grandes va arriba. */
export const Navegacion = () => {
  const ruta = usePathname();
  const activa = (href: string) => (href === '/' ? ruta === '/' : ruta.startsWith(href));
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:pb-0 sm:shadow-none"
    >
      <ul className="mx-auto flex max-w-2xl px-1 sm:gap-2 sm:px-4">
        {ENLACES.map(([href, texto]) => {
          const es = activa(href);
          return (
            <li key={href} className="flex-1 sm:flex-none">
              <Link
                href={href}
                aria-current={es ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors sm:min-h-0 sm:flex-row sm:rounded-lg sm:px-4 sm:py-2 sm:text-sm ${
                  es ? 'text-marca sm:bg-marca sm:text-white' : 'text-neutral-500 hover:text-tinta'
                }`}
              >
                <span className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors sm:hidden ${es ? 'bg-suave' : ''}`}>
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={es ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={ICONOS[href]} />
                  </svg>
                </span>
                {texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
