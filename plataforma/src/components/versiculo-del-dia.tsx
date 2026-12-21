import { ETIQUETA_TEMA, type Versiculo } from '@/lib/versiculos';

/** Tarjeta del versículo del día. Sin dependencias del servidor: sirve también dentro de la tablet. */
export const VersiculoDelDia = ({ v, className = '' }: { v: Versiculo; className?: string }) => (
  <section
    aria-label="Versículo del día"
    className={`relative overflow-hidden rounded-2xl border border-marca-pastel/40 bg-gradient-to-br from-suave via-white to-suave p-4 pl-5 shadow-[0_14px_34px_-14px_rgba(84,103,88,0.45),0_2px_6px_-2px_rgba(84,103,88,0.15)] ring-1 ring-white/70 transition duration-300 motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-[0_20px_44px_-16px_rgba(84,103,88,0.5),0_2px_6px_-2px_rgba(84,103,88,0.15)] sm:p-5 sm:pl-6 ${className}`}
  >
    <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-marca via-marca-claro to-marca-pastel" />
    <span aria-hidden="true" className="pointer-events-none absolute right-4 top-2 select-none font-serif text-[6rem] leading-[0.8] text-marca/10">
      ”
    </span>
    <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-marca">
      <span aria-hidden="true">✦</span>
      Versículo del día
      <span className="rounded-full bg-marca/10 px-2 py-0.5 text-[0.65rem] normal-case tracking-normal text-marca">{ETIQUETA_TEMA[v.tema]}</span>
    </p>
    <blockquote className="relative mt-3">
      <p className="font-serif text-lg italic leading-snug text-tinta sm:text-xl">“{v.texto}”</p>
      <footer className="mt-2 text-sm font-semibold text-marca">
        {v.cita} <span className="font-normal text-neutral-500">· RVR1960</span>
      </footer>
    </blockquote>
    <p className="relative mt-3 border-t border-marca-pastel/30 pt-3 text-sm text-neutral-700">{v.mensaje}</p>
  </section>
);
