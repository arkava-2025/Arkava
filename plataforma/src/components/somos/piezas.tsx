import type { ReactNode } from 'react';
import { formatoCOP } from '@/lib/dinero';
import type { TramoEscala } from '@/lib/reglas/valor';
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
  <p className={`rounded-xl px-4 py-3 text-sm ${tono === 'verde' ? 'bg-emerald-50 text-emerald-900' : 'border border-marca-pastel/40 bg-suave text-marca'}`}>{children}</p>
);

export const Puntos = ({ n }: { n: number }) => (
  <span className={`font-semibold tabular-nums ${n > 0 ? 'text-emerald-700' : n < 0 ? 'text-red-700' : 'text-neutral-500'}`}>{n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0'}</span>
);

/** Barra de 0 al tope dividida en los tramos de la escala vigente. */
export const BarraTramos = ({ p, escala }: { p: Progreso; escala: TramoEscala[] }) => {
  const tope = Math.max(...escala.map((t) => t.hasta), 1);
  return (
    <div>
      <div className="relative h-3 overflow-hidden rounded-full bg-neutral-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.porcentaje} aria-label={`Avance hacia el tope de ${tope.toLocaleString('es-CO')} puntos`}>
        <div className="h-full rounded-full bg-marca" style={{ width: `${p.porcentaje}%` }} />
        {escala.slice(0, -1).map((t) => (
          <span key={t.hasta} className="absolute inset-y-0 w-px bg-white" style={{ left: `${(t.hasta / tope) * 100}%` }} />
        ))}
      </div>
      <div className="mt-1 flex text-center text-xs text-neutral-500">
        {escala.map((t, i) => (
          <span key={t.desde} style={{ width: `${((t.hasta - t.desde + 1) / tope) * 100}%` }} className={p.tramo === i + 1 ? 'font-semibold text-marca' : ''}>
            {formatoCOP(t.valor_por_punto)} c/u
          </span>
        ))}
      </div>
    </div>
  );
};

export const textoTramo = (saldo: number, p: Progreso): string => {
  if (saldo < 0) return `Tu saldo está en negativo: te faltan ${p.faltan} puntos para salir de él.`;
  if (p.siguienteValor === null) return 'Llegaste al tope de 2.400: los puntos nuevos no suman hasta que canjees.';
  if (p.tramo === 0) return `Llega a tiempo y marca tu salida para empezar a sumar: cada punto vale ${formatoCOP(p.valorPunto)}.`;
  return `Cada punto que ganas vale ${formatoCOP(p.valorPunto)}. Te faltan ${p.faltan} para que valgan ${formatoCOP(p.siguienteValor)}.`;
};
