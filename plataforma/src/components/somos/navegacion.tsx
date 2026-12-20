'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ENLACES: [string, string][] = [
  ['/', 'Inicio'],
  ['/puntos', 'Puntos'],
  ['/jornadas', 'Jornadas'],
  ['/pagos', 'Pagos'],
  ['/llamados', 'Llamados'],
  ['/solicitudes', 'Permisos'],
];

/** Barra inferior para el celular (en pantallas grandes va arriba). */
export const Navegacion = () => {
  const ruta = usePathname();
  const activa = (href: string) => (href === '/' ? ruta === '/' : ruta.startsWith(href));
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:bg-transparent sm:pb-0"
    >
      <ul className="mx-auto flex max-w-2xl justify-around sm:justify-start sm:gap-2 sm:px-4">
        {ENLACES.map(([href, texto]) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={activa(href) ? 'page' : undefined}
              className={`block px-2 py-3 text-sm font-medium sm:px-4 sm:rounded-lg sm:py-2 ${activa(href) ? 'text-marca sm:bg-marca sm:text-white' : 'text-neutral-500 hover:text-tinta'}`}
            >
              {texto}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};
