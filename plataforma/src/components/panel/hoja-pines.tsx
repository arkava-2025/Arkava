'use client';

import { Logo } from '@/components/marca';

export interface PinEntregado {
  nombre: string;
  documento: string;
  pin: string;
}

/**
 * Tarjetas para imprimir y recortar, una por persona. Los PIN solo existen en esta
 * pantalla (en la base quedan cifrados): imprímela antes de salir.
 */
export const HojaPines = ({ pines }: { pines: PinEntregado[] }) => (
  <div>
    <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
      <button type="button" onClick={() => window.print()} className="rounded-lg bg-marca px-4 py-2 text-sm font-semibold text-white hover:bg-marca-claro">
        Imprimir hoja de PIN
      </button>
      <p className="text-sm text-red-700">Imprímela ahora: los PIN no se vuelven a mostrar. Si se pierde, genera uno nuevo desde la ficha.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 print:grid-cols-2 print:gap-0">
      {pines.map((p) => (
        <article key={p.documento} className="break-inside-avoid rounded-xl border border-dashed border-neutral-400 p-4 print:rounded-none">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-base font-semibold text-tinta">{p.nombre}</p>
              <p className="text-sm text-neutral-600">C.C. {p.documento}</p>
            </div>
            <Logo className="h-8 w-auto" />
          </div>
          <p className="mt-3 text-sm text-neutral-700">Tu PIN temporal:</p>
          <p className="font-mono text-3xl font-bold tracking-[0.4em] text-marca">{p.pin}</p>
          <ol className="mt-3 list-decimal space-y-0.5 pl-4 text-xs text-neutral-700">
            <li>En la tablet de la obra toca tu nombre y escribe este PIN para marcar entrada y salida.</li>
            <li>En tu celular entra a <strong>somos.arkava.com.co</strong> con tu cédula y este PIN, y elige uno propio.</li>
            <li>No compartas tu PIN con nadie.</li>
          </ol>
        </article>
      ))}
    </div>
  </div>
);
