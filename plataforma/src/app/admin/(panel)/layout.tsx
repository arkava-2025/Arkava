import type { ReactNode } from 'react';
import { BotonSalir } from '@/components/acceso';
import { requireAdmin } from '@/lib/guardias';
import { cerrarSesion } from '../login/acciones';

export default async function LayoutPanel({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-dvh bg-neutral-50">
      <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-6 py-3">
        <p className="font-semibold text-neutral-900">Arkava · Admin</p>
        <div className="flex items-center gap-3 text-sm text-neutral-600">
          {admin.nombre}
          <form action={cerrarSesion}>
            <BotonSalir />
          </form>
        </div>
      </header>
      <main className="p-6">{children}</main>
    </div>
  );
}
