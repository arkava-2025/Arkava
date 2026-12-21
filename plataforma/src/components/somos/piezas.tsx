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

const TONOS_AVISO = {
  ambar: 'border border-marca-pastel/40 bg-suave text-marca',
  verde: 'bg-emerald-50 text-emerald-900',
  arena: 'border border-[#E4D8C6] bg-[#F6F1E9] text-[#5C4A37]',
} as const;

export const Aviso = ({ tono = 'ambar', children }: { tono?: keyof typeof TONOS_AVISO; children: ReactNode }) => (
  <p className={`rounded-xl px-4 py-3 text-sm ${TONOS_AVISO[tono]}`}>{children}</p>
);

export const Puntos = ({ n }: { n: number }) => (
  <span className={`font-semibold tabular-nums ${n > 0 ? 'text-emerald-700' : n < 0 ? 'text-red-700' : 'text-neutral-500'}`}>{n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0'}</span>
);
