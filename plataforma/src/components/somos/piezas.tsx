import type { ReactNode } from 'react';
import { formatoCOP } from '@/lib/dinero';
import type { Progreso } from '@/lib/somos/puntos';

/** Piezas de Somos Arkava (pantallas del empleado, pensadas para el celular). */

export const Tarjeta = ({ titulo, accion, children }: { titulo?: string; accion?: ReactNode; children: ReactNode }) => (
  <section className="rounded-2xl border border-neutral-200 bg-white p-4">
    {titulo ? (
      <header className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-tinta">{titulo}</h2>
        {accion}
      </header>
    ) : null}
    {children}
  </section>
);

export const Aviso = ({ tono = 'ambar', children }: { tono?: 'ambar' | 'verde'; children: ReactNode }) => (
  <p className={`rounded-xl px-4 py-3 text-sm ${tono === 'verde' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>{children}</p>
);

export const Puntos = ({ n }: { n: number }) => (
  <span className={`font-semibold tabular-nums ${n > 0 ? 'text-emerald-700' : n < 0 ? 'text-red-700' : 'text-neutral-500'}`}>{n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0'}</span>
);

/** Barra de 0 a 2.400 dividida en los tres tramos de la escala. */
export const BarraTramos = ({ p }: { p: Progreso }) => (
  <div>
    <div className="relative h-3 overflow-hidden rounded-full bg-neutral-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.porcentaje} aria-label="Avance hacia el tope de 2.400 puntos">
      <div className="h-full rounded-full bg-marca" style={{ width: `${p.porcentaje}%` }} />
      <span className="absolute inset-y-0 left-1/3 w-px bg-white" />
      <span className="absolute inset-y-0 left-2/3 w-px bg-white" />
    </div>
    <div className="mt-1 grid grid-cols-3 text-center text-[11px] text-neutral-500">
      <span className={p.tramo === 1 ? 'font-semibold text-marca' : ''}>{formatoCOP(150)} c/u</span>
      <span className={p.tramo === 2 ? 'font-semibold text-marca' : ''}>{formatoCOP(300)} c/u</span>
      <span className={p.tramo === 3 ? 'font-semibold text-marca' : ''}>{formatoCOP(500)} c/u</span>
    </div>
  </div>
);

export const textoTramo = (saldo: number, p: Progreso): string => {
  if (saldo < 0) return `Tu saldo está en negativo. Con ${p.faltan} puntos vuelves a sumar.`;
  if (p.siguienteValor === null) return 'Llegaste al tope de 2.400: los puntos nuevos no suman hasta que canjees.';
  if (p.tramo === 0) return 'Llega a tiempo y marca tu salida para empezar a sumar: cada punto vale $150.';
  return `Cada punto que ganas vale ${formatoCOP(p.valorPunto)}. Te faltan ${p.faltan} para que valgan ${formatoCOP(p.siguienteValor)}.`;
};
