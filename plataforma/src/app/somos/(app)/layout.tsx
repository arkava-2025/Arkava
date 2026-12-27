import type { ReactNode } from 'react';
import Link from 'next/link';
import { BotonSalir } from '@/components/acceso';
import { TextoAutorizacionDatos } from '@/components/somos/autorizacion-datos';
import { ModalAutorizacion } from '@/components/somos/modal-autorizacion';
import { autorizacionDatosVigente } from '@/lib/db/consentimientos';
import { VERSION_AUTORIZACION_DATOS } from '@/lib/legal/autorizacion-datos';
import { Logo } from '@/components/marca';
import { Navegacion } from '@/components/somos/navegacion';
import { requireEmpleado, vistaAdmin } from '@/lib/guardias';
import { cerrarSesion } from '../login/acciones';

export default async function LayoutSomos({ children }: { children: ReactNode }) {
  const empleado = await requireEmpleado();
  const comoAdmin = await vistaAdmin();
  // La vista de admin es solo lectura: no pide la autorización en nombre del empleado.
  const pideAutorizacion = !comoAdmin && !(await autorizacionDatosVigente(empleado.id));
  return (
    <div className="min-h-dvh bg-white pb-28 sm:pb-8">
      {comoAdmin ? (
        <div role="status" className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-amber-400 px-4 py-2 text-sm font-medium text-amber-950">
          <span>
            Estás viendo Somos como <strong>{empleado.nombres} {empleado.apellidos}</strong> (administración). Solo lectura.
          </span>
          <form action={cerrarSesion}>
            <button type="submit" className="shrink-0 rounded-md bg-amber-950/10 px-2 py-1 font-semibold hover:bg-amber-950/20">
              Terminar
            </button>
          </form>
        </div>
      ) : null}
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo className="h-9 w-auto" prioridad />
            <div className="border-l border-neutral-200 pl-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-marca">Somos Arkava</p>
              <p className="text-sm font-semibold text-tinta">¡Hola, {empleado.nombres}!</p>
              <p className="text-xs text-neutral-500">Qué bueno verte hoy</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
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
      <footer className="mx-auto max-w-2xl px-4 pb-4 text-center text-xs text-neutral-500">
        <Link href="/documentos" className="underline hover:text-marca">
          Documentos · Tratamiento de datos personales
        </Link>
      </footer>
      {pideAutorizacion ? (
        <ModalAutorizacion version={VERSION_AUTORIZACION_DATOS} texto={<TextoAutorizacionDatos conTitulo={false} />} salir={cerrarSesion} />
      ) : null}
    </div>
  );
}
