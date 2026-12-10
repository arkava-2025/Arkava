import type { ReactNode } from 'react';
import { BotonSalir } from '@/components/acceso';
import { requireEmpleado } from '@/lib/guardias';
import { cerrarSesion } from '../login/acciones';

export default async function LayoutSomos({ children }: { children: ReactNode }) {
  await requireEmpleado();
  return (
    <div className="min-h-dvh bg-neutral-50">
      <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3">
        <p className="font-semibold text-neutral-900">Somos Arkava</p>
        <form action={cerrarSesion}>
          <BotonSalir />
        </form>
      </header>
      <main className="p-4">{children}</main>
    </div>
  );
}
