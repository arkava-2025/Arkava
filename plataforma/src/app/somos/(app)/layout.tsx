import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { BotonSalir } from '@/components/acceso';
import { Navegacion } from '@/components/somos/navegacion';
import { requireEmpleado } from '@/lib/guardias';
import { cerrarSesion } from '../login/acciones';

export default async function LayoutSomos({ children }: { children: ReactNode }) {
  const empleado = await requireEmpleado();
  // Con el PIN temporal que entregó admin, lo primero es elegir uno propio.
  if (empleado.pin_temporal) redirect('/pin');
  return (
    <div className="min-h-dvh bg-crema pb-20 sm:pb-8">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-neutral-500">Somos Arkava</p>
            <p className="font-semibold text-tinta">{empleado.nombres}</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/pin" className="rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100">
              Mi PIN
            </Link>
            <form action={cerrarSesion}>
              <BotonSalir />
            </form>
          </div>
        </div>
      </header>
      <div className="sm:pt-4">
        <Navegacion />
      </div>
      <main className="mx-auto max-w-2xl px-4 py-5">{children}</main>
    </div>
  );
}
