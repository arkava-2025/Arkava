'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DiaEvidencia, EstadoEvidencia, FotoEvidencia } from '@/lib/proyectos/evidencia';

const ESTADO: Record<EstadoEvidencia, { texto: string; clase: string }> = {
  reportado: { texto: 'Por medir', clase: 'bg-info-fondo text-info-tinta' },
  medido: { texto: 'Medido', clase: 'bg-exito-fondo text-exito-tinta' },
  con_diferencia: { texto: 'Con diferencia', clase: 'bg-alerta-fondo text-alerta-tinta' },
  rechazado: { texto: 'Rechazado', clase: 'bg-neutral-200 text-neutral-700' },
  liquidado: { texto: 'Pagado', clase: 'bg-marca/15 text-marca' },
  abierta: { texto: 'Abierta', clase: 'bg-atencion-fondo text-atencion-tinta' },
  en_revision: { texto: 'En revisión', clase: 'bg-info-fondo text-info-tinta' },
  resuelta: { texto: 'Resuelta', clase: 'bg-exito-fondo text-exito-tinta' },
  descartada: { texto: 'Descartada', clase: 'bg-neutral-200 text-neutral-700' },
};

const fechaLarga = (fecha: string, hoy: string) =>
  fecha === hoy
    ? 'Hoy'
    : new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

const Estado = ({ estado }: { estado: EstadoEvidencia }) => (
  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADO[estado].clase}`}>{ESTADO[estado].texto}</span>
);

/** Foto en grande con su reporte; flechas o teclado para pasar entre todas las fotos de la página. */
const Visor = ({
  fotos,
  indice,
  urls,
  hoy,
  obraId,
  mover,
  cerrar,
}: {
  fotos: FotoEvidencia[];
  indice: number;
  urls: Record<string, string>;
  hoy: string;
  obraId: string;
  mover: (d: number) => void;
  cerrar: () => void;
}) => {
  const boton = useRef<HTMLButtonElement>(null);
  const f = fotos[indice];
  const r = f.reporte;
  useEffect(() => {
    boton.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar();
      if (e.key === 'ArrowLeft') mover(-1);
      if (e.key === 'ArrowRight') mover(1);
    };
    const desborde = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', tecla);
    return () => {
      document.body.style.overflow = desborde;
      window.removeEventListener('keydown', tecla);
    };
  }, [cerrar, mover]);
  const flecha = 'absolute top-1/2 -translate-y-1/2 rounded-full bg-white/15 px-4 py-3 text-2xl text-white hover:bg-white/25 disabled:opacity-30';
  return (
    <div role="dialog" aria-modal="true" aria-label={`Foto ${indice + 1} de ${fotos.length}`} className="fixed inset-0 z-50 flex flex-col bg-black/90" onClick={cerrar}>
      <div className="flex items-center justify-between px-4 py-3 text-sm text-white/80">
        <span className="tabular-nums">{indice + 1} / {fotos.length}</span>
        <button ref={boton} type="button" onClick={cerrar} className="rounded-lg px-3 py-1.5 text-white ring-1 ring-white/30 hover:bg-white/10">
          Cerrar
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-16">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={urls[f.ruta]} alt={`Foto ${f.n} de ${r.titulo}`} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
        <button type="button" aria-label="Foto anterior" disabled={indice === 0} onClick={(e) => (e.stopPropagation(), mover(-1))} className={`${flecha} left-3`}>‹</button>
        <button type="button" aria-label="Foto siguiente" disabled={indice === fotos.length - 1} onClick={(e) => (e.stopPropagation(), mover(1))} className={`${flecha} right-3`}>›</button>
      </div>
      <div className="mx-auto w-full max-w-3xl px-4 py-4 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-lg font-semibold">{r.titulo}</p>
          <Estado estado={r.estado} />
        </div>
        <p className="text-white/80">{r.detalle}</p>
        <p className="mt-1 text-sm text-white/60">
          <span className="first-letter:uppercase">{fechaLarga(r.fecha, hoy)}</span> · reportó {r.reportante} · foto {f.n} de {r.fotos.length}
        </p>
        <Link href={r.tipo === 'avance' ? `/avances?ver=todos&obra=${obraId}` : '/novedades?ver=todas'} className="mt-2 inline-block text-sm text-marca-pastel underline">
          {r.tipo === 'avance' ? 'Ir a Avances' : 'Ir a Novedades'}
        </Link>
      </div>
    </div>
  );
};

export const Galeria = ({ dias, urls, hoy, obraId }: { dias: DiaEvidencia[]; urls: Record<string, string>; hoy: string; obraId: string }) => {
  const todas = dias.flatMap((d) => d.fotos);
  const [abierta, setAbierta] = useState<number | null>(null);
  const mover = useCallback((d: number) => setAbierta((i) => (i === null ? i : Math.min(Math.max(i + d, 0), todas.length - 1))), [todas.length]);
  const cerrar = useCallback(() => setAbierta(null), []);
  let indice = 0;
  return (
    <>
      <div className="mt-4 flex flex-col gap-6">
        {dias.map((d) => (
          <section key={d.fecha}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-[0.12em] text-neutral-500">
              <span className="inline-block first-letter:uppercase">{fechaLarga(d.fecha, hoy)}</span>
              <span className="ml-2 font-normal normal-case tracking-normal text-neutral-400">{d.fotos.length} {d.fotos.length === 1 ? 'foto' : 'fotos'}</span>
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {d.fotos.map((f) => {
                const i = indice++;
                return (
                  <li key={f.ruta} className="overflow-hidden rounded-xl bg-white ring-1 ring-neutral-200">
                    <button type="button" onClick={() => setAbierta(i)} className="block w-full" aria-label={`Ver foto ${f.n} de ${f.reporte.titulo}`}>
                      {urls[f.ruta] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={urls[f.ruta]} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover transition-opacity hover:opacity-90" />
                      ) : (
                        <span className="flex aspect-[4/3] w-full items-center justify-center bg-neutral-100 text-xs text-neutral-400">Sin vista previa</span>
                      )}
                    </button>
                    <div className="p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate text-sm font-medium text-tinta" title={f.reporte.titulo}>{f.reporte.titulo}</p>
                        <Estado estado={f.reporte.estado} />
                      </div>
                      <p className="truncate text-xs text-neutral-500" title={f.reporte.detalle}>{f.reporte.detalle}</p>
                      <p className="truncate text-xs text-neutral-400">{f.reporte.reportante}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {abierta !== null && todas[abierta] ? <Visor fotos={todas} indice={abierta} urls={urls} hoy={hoy} obraId={obraId} mover={mover} cerrar={cerrar} /> : null}
    </>
  );
};
