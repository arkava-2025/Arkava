'use client';

import { useState, useTransition } from 'react';
import { revisar } from './acciones';

/** Aprobar / Rechazar una marcación hecha sin internet (rechazar pide confirmación). */
export const BotonesRevision = ({ id }: { id: string }) => {
  const [pendiente, iniciar] = useTransition();
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ejecutar = (estado: 'valida' | 'rechazada') =>
    iniciar(async () => {
      const r = await revisar(id, estado);
      setError(r.error ?? null);
      setConfirmar(false);
    });
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      <button type="button" disabled={pendiente} onClick={() => ejecutar('valida')} className="rounded-md bg-exito px-2 py-1 font-medium text-white disabled:opacity-50">
        Aprobar
      </button>
      {confirmar ? (
        <>
          <button type="button" disabled={pendiente} onClick={() => ejecutar('rechazada')} className="rounded-md bg-alerta px-2 py-1 font-medium text-white">
            Sí, rechazar
          </button>
          <button type="button" onClick={() => setConfirmar(false)} className="underline">
            No
          </button>
        </>
      ) : (
        <button type="button" disabled={pendiente} onClick={() => setConfirmar(true)} className="rounded-md px-2 py-1 font-medium text-alerta-tinta ring-1 ring-alerta-borde">
          Rechazar
        </button>
      )}
      {error ? <span role="alert" className="text-alerta-tinta">{error}</span> : null}
    </span>
  );
};

/** Miniatura que se amplía al tocarla. */
export const Foto = ({ url, alt, clase = 'h-10 w-10' }: { url: string | undefined; alt: string; clase?: string }) => {
  const [grande, setGrande] = useState(false);
  if (!url) return <span className={`inline-block rounded bg-neutral-100 ${clase}`} aria-label="Sin foto" />;
  return (
    <>
      <button type="button" onClick={() => setGrande(true)} aria-label={`Ver foto: ${alt}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt} className={`rounded object-cover ${clase}`} />
      </button>
      {grande ? (
        <button type="button" onClick={() => setGrande(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" aria-label="Cerrar foto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={alt} className="max-h-full max-w-full rounded-xl" />
        </button>
      ) : null}
    </>
  );
};
