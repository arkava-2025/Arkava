import type { ReactNode } from 'react';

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
  <p className={`rounded-xl px-4 py-3 text-sm ${tono === 'verde' ? 'bg-emerald-50 text-emerald-900' : 'border border-marca-pastel/40 bg-suave text-marca'}`}>{children}</p>
);

export const Puntos = ({ n }: { n: number }) => (
  <span className={`font-semibold tabular-nums ${n > 0 ? 'text-emerald-700' : n < 0 ? 'text-red-700' : 'text-neutral-500'}`}>{n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0'}</span>
);
