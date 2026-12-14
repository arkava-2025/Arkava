import type { ReactNode } from 'react';
import { BarraLateral } from '@/components/panel/barra-lateral';
import { requireAdmin } from '@/lib/guardias';
import { cerrarSesion } from '../login/acciones';

export default async function LayoutPanel({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-dvh bg-white">
      <BarraLateral
        nombre={admin.nombre}
        salir={
          <form action={cerrarSesion}>
            <button type="submit" className="rounded-md px-2 py-1 text-xs font-medium text-white/80 ring-1 ring-white/30 hover:bg-white/10">
              Salir
            </button>
          </form>
        }
      />
      <main className="px-4 py-6 lg:ml-60 lg:px-10 lg:py-8 print:m-0 print:p-0">{children}</main>
    </div>
  );
}
