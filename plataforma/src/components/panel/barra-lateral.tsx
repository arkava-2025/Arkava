'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

const ENLACES: [string, string][] = [
  ['/', 'Inicio'],
  ['/empleados', 'Empleados'],
  ['/proyectos', 'Obras'],
  ['/asistencia', 'Asistencia'],
  ['/avances', 'Avances'],
  ['/novedades', 'Novedades'],
  ['/puntos', 'Puntos'],
  ['/permisos', 'Permisos'],
  ['/llamados', 'Llamados'],
  ['/alertas', 'Alertas'],
  ['/actividades', 'Actividades'],
  ['/festivos', 'Festivos'],
  ['/tablets', 'Tablets'],
  ['/guia', 'Guía'],
];

/**
 * Navegación del panel. En escritorio es una barra fija; en el celular se
 * despliega con el botón "Menú". Las rutas son las visibles (sin /admin):
 * el proxy reescribe por subdominio.
 */
export const BarraLateral = ({ nombre, salir }: { nombre: string; salir: ReactNode }) => {
  const ruta = usePathname();
  const [abierta, setAbierta] = useState(false);
  const activa = (href: string) => (href === '/' ? ruta === '/' : ruta.startsWith(href));

  return (
    <>
      <div className="flex items-center justify-between bg-marca px-4 py-3 text-white lg:hidden">
        <p className="font-semibold tracking-wide">Arkava · Admin</p>
        <button type="button" onClick={() => setAbierta(!abierta)} className="rounded-md px-2 py-1 text-sm ring-1 ring-white/30">
          {abierta ? 'Cerrar' : 'Menú'}
        </button>
      </div>
      <aside
        className={`${abierta ? 'flex' : 'hidden'} flex-col bg-marca text-white lg:fixed lg:inset-y-0 lg:flex lg:w-60`}
      >
        <p className="hidden px-6 pb-6 pt-7 text-sm font-semibold uppercase tracking-[0.25em] text-marca-pastel lg:block">
          Arkava
        </p>
        <nav className="flex flex-1 flex-col gap-1 px-3 py-3 lg:py-0">
          {ENLACES.map(([href, texto]) => (
            <Link
              key={href}
              href={href}
              onClick={() => setAbierta(false)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                activa(href) ? 'bg-white/15 text-white' : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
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
