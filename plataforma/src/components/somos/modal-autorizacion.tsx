'use client';

import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react';
import { aceptarAutorizacion, type EstadoAutorizacion } from '@/app/somos/(app)/documentos/acciones';
import { DECLARACION_AUTORIZACION_DATOS, TITULO_AUTORIZACION_DATOS } from '@/lib/legal/autorizacion-datos';

/**
 * Modal obligatorio al entrar a Somos mientras el empleado no haya aceptado la
 * versión vigente de la autorización de datos. No se cierra con Escape ni
 * tocando afuera: o acepta, o sale de Somos.
 */
export const ModalAutorizacion = ({ version, texto, salir }: { version: string; texto: ReactNode; salir: () => Promise<void> }) => {
  const [estado, accion, ocupado] = useActionState<EstadoAutorizacion, FormData>(aceptarAutorizacion, {});
  const [leido, setLeido] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titulo.current?.focus();
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = antes;
    };
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="autorizacion-titulo" className="fixed inset-0 z-[60] flex items-end justify-center bg-tinta/80 sm:items-center sm:p-6">
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <header className="border-b border-neutral-200 px-5 pb-3 pt-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-marca">Antes de seguir</p>
          <h2 id="autorizacion-titulo" ref={titulo} tabIndex={-1} className="mt-1 text-lg font-semibold text-tinta outline-none">
            {TITULO_AUTORIZACION_DATOS}
          </h2>
          <p className="mt-1 text-sm text-neutral-600">Léela con calma. La puedes volver a ver cuando quieras en Somos → Documentos.</p>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">{texto}</div>
        <footer className="border-t border-neutral-200 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          <form action={accion} className="flex flex-col gap-3">
            <input type="hidden" name="version" value={version} />
            <label className="flex items-start gap-3 text-sm text-neutral-800">
              <input
                type="checkbox"
                name="leido"
                value="si"
                checked={leido}
                onChange={(e) => setLeido(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-marca"
              />
              <span>{DECLARACION_AUTORIZACION_DATOS}</span>
            </label>
            {estado.error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{estado.error}</p> : null}
            <button
              type="submit"
              disabled={!leido || ocupado}
              className="w-full rounded-xl bg-marca px-4 py-3 text-base font-semibold text-white hover:bg-marca-claro disabled:opacity-50"
            >
              {ocupado ? 'Guardando…' : 'Acepto y autorizo'}
            </button>
          </form>
          <form action={salir} className="mt-2">
            <button type="submit" className="w-full rounded-xl px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100">
              Ahora no, salir de Somos
            </button>
          </form>
          <p className="mt-1 text-center text-xs text-neutral-500">Si tienes dudas, habla con administración antes de aceptar.</p>
        </footer>
      </div>
    </div>
  );
};
