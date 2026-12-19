'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export interface ItemIndice {
  id: string;
  texto: string;
  /** Cuántos artículos tiene (opcional). */
  n?: number;
}

/**
 * Barra fija de la guía: cambio de vista y accesos a cada portal o tema. Resalta
 * dónde va la lectura y lleva a cada parte sin tener que volver arriba.
 */
export const IndiceGuia = ({ items, porPortal }: { items: ItemIndice[]; porPortal: boolean }) => {
  const [activo, setActivo] = useState<string | null>(null);
  const fila = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cuadro = 0;
    const medir = () => {
      cuadro = 0;
      // Una sección cuenta como "en lectura" cuando su título pasa justo debajo de la barra.
      const limite = (barra.current?.offsetHeight ?? 100) + 64;
      let actual: string | null = null;
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top <= limite) actual = it.id;
      }
      // Al final de la página, el último aunque no llegue arriba.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) actual = items.at(-1)?.id ?? actual;
      setActivo(actual);
    };
    const programar = () => {
      if (!cuadro) cuadro = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener('scroll', programar, { passive: true });
    window.addEventListener('resize', programar);
    return () => {
      window.removeEventListener('scroll', programar);
      window.removeEventListener('resize', programar);
      if (cuadro) cancelAnimationFrame(cuadro);
    };
  }, [items]);

  // El acceso activo siempre visible en la fila (en el celular se desliza de lado).
  useEffect(() => {
    const cont = fila.current;
    const chip = activo ? cont?.querySelector<HTMLElement>(`[data-id="${activo}"]`) : null;
    if (!cont || !chip) return;
    const izq = chip.offsetLeft - cont.offsetLeft;
    if (izq < cont.scrollLeft || izq + chip.offsetWidth > cont.scrollLeft + cont.clientWidth) cont.scrollTo({ left: izq - 16, behavior: 'smooth' });
  }, [activo]);

  const ir = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
    history.replaceState(null, '', `#${id}`);
  };

  const pestana = (activa: boolean) =>
    `rounded-md px-2.5 py-1 text-[13px] font-medium leading-5 ${activa ? 'bg-marca text-white' : 'text-neutral-600 hover:bg-white hover:text-tinta'}`;

  return (
    <div ref={barra} className="sticky top-0 z-20 -mx-4 mt-6 border-b border-neutral-200 bg-white/95 px-4 py-2 backdrop-blur lg:-mx-10 lg:px-10 print:hidden">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
        <div className="flex items-center justify-between gap-2">
          <nav aria-label="Cómo ver la guía" className="flex shrink-0 gap-0.5 rounded-lg bg-neutral-100 p-0.5">
            <Link href="/guia" className={pestana(!porPortal)} aria-current={!porPortal ? 'page' : undefined}>
              Por tema
            </Link>
            <Link href="/guia?vista=portal" className={pestana(porPortal)} aria-current={porPortal ? 'page' : undefined}>
              Por portal
            </Link>
          </nav>
          <BotonArriba className="sm:hidden" />
        </div>
        <nav aria-label={porPortal ? 'Portales' : 'Temas'} className="min-w-0 flex-1">
          <div ref={fila} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
            {items.map((it) => {
              const es = activo === it.id;
              return (
                <a
                  key={it.id}
                  href={`#${it.id}`}
                  data-id={it.id}
                  onClick={(e) => ir(e, it.id)}
                  aria-current={es ? 'location' : undefined}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[13px] leading-5 transition ${
                    es ? 'border-marca bg-marca text-white' : 'border-neutral-200 bg-white text-neutral-700 hover:border-marca-pastel hover:text-marca'
                  }`}
                >
                  {it.texto}
                  {it.n !== undefined ? <span className={`ml-1 text-xs ${es ? 'text-white/75' : 'text-neutral-400'}`}>{it.n}</span> : null}
                </a>
              );
            })}
          </div>
        </nav>
        <BotonArriba className="hidden sm:block" />
      </div>
    </div>
  );
};

const BotonArriba = ({ className }: { className: string }) => (
  <button
    type="button"
    onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
    className={`shrink-0 rounded-lg px-2.5 py-1 text-[13px] font-medium text-neutral-600 hover:bg-neutral-100 hover:text-tinta ${className}`}
  >
    ↑ Arriba
  </button>
);
