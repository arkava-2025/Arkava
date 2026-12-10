'use client';

import type { InputHTMLAttributes, ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

/** Piezas compartidas por las pantallas de acceso de los tres portales. */
export const MarcoAcceso = ({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children: ReactNode }) => (
  <main className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4 py-10">
    <div className="w-full max-w-sm">
      <div className="mb-8 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-neutral-500">Arkava</p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-neutral-900">{titulo}</h1>
        <p className="mt-1 text-sm text-neutral-500">{subtitulo}</p>
      </div>
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">{children}</div>
    </div>
  </main>
);

export const Campo = ({ etiqueta, ...props }: { etiqueta: string } & InputHTMLAttributes<HTMLInputElement>) => (
  <label className="flex flex-col gap-1.5 text-sm font-medium text-neutral-700">
    {etiqueta}
    <input
      {...props}
      className="rounded-lg border border-neutral-300 px-3 py-2.5 text-base text-neutral-900 outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
    />
  </label>
);

export const AlertaError = ({ mensaje }: { mensaje?: string }) =>
  mensaje ? (
    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
      {mensaje}
    </p>
  ) : null;

export const BotonEnviar = ({ texto, pendiente }: { texto: string; pendiente: string }) => {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-neutral-900 px-4 py-2.5 text-base font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-60"
    >
      {pending ? pendiente : texto}
    </button>
  );
};

export const BotonSalir = () => (
  <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100">
    Salir
  </button>
);
