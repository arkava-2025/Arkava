import { formatoCOP } from '@/lib/dinero';
import type { MetaPuntos } from '@/lib/somos/puntos';

/** Cada meta es un nivel con su medalla y su color. */
const NIVELES = [
  {
    nombre: 'Bronce',
    medalla: 'from-amber-400 to-orange-700',
    lograda: 'bg-gradient-to-br from-amber-500 via-orange-600 to-orange-800 text-white shadow-lg shadow-orange-900/20',
    enCurso: 'border-2 border-orange-400 bg-gradient-to-br from-orange-50 to-amber-50',
    barra: 'from-amber-400 to-orange-600',
    acento: 'text-orange-700',
    pendiente: 'border border-orange-200 bg-orange-50/50',
  },
  {
    nombre: 'Plata',
    medalla: 'from-slate-300 to-slate-600',
    lograda: 'bg-gradient-to-br from-slate-400 via-slate-500 to-slate-700 text-white shadow-lg shadow-slate-900/20',
    enCurso: 'border-2 border-slate-400 bg-gradient-to-br from-slate-50 to-sky-50',
    barra: 'from-sky-400 to-slate-600',
    acento: 'text-slate-700',
    pendiente: 'border border-slate-200 bg-slate-50/60',
  },
  {
    nombre: 'Oro',
    medalla: 'from-yellow-300 to-amber-600',
    lograda: 'bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 text-amber-950 shadow-lg shadow-amber-900/20',
    enCurso: 'border-2 border-amber-400 bg-gradient-to-br from-yellow-50 to-amber-100',
    barra: 'from-yellow-400 to-amber-600',
    acento: 'text-amber-700',
    pendiente: 'border border-amber-200 bg-yellow-50/60',
  },
] as const;

/** Las metas del empleado: Bronce, Plata y Oro, cuánto valen y cuánto le falta. */
export const Metas = ({ metas }: { metas: MetaPuntos[] }) => (
  <ol className="flex flex-col gap-3">
    {metas.map((m, i) => {
      const n = NIVELES[Math.min(i, NIVELES.length - 1)];
      const lograda = m.estado === 'lograda';
      const enCurso = m.estado === 'en_curso';
      return (
        <li key={m.puntos} className={`relative overflow-hidden rounded-2xl p-4 ${lograda ? n.lograda : enCurso ? n.enCurso : n.pendiente}`}>
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl font-extrabold text-white ring-4 ${
                lograda ? 'bg-white/25 ring-white/40' : enCurso ? `bg-gradient-to-br ${n.medalla} shadow-md ring-white` : `bg-gradient-to-br ${n.medalla} opacity-40 ring-white/70`
              }`}
            >
              {lograda ? '★' : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-xs font-bold uppercase tracking-[0.15em] ${lograda ? 'opacity-90' : enCurso ? n.acento : 'text-neutral-400'}`}>
                Meta {i + 1} · {n.nombre}
              </p>
              <p className={`text-base font-semibold ${lograda ? '' : enCurso ? 'text-tinta' : 'text-neutral-500'}`}>{m.puntos.toLocaleString('es-CO')} puntos</p>
            </div>
            <div className="shrink-0 text-right">
              <p className={`text-xl font-extrabold tabular-nums ${lograda ? '' : enCurso ? n.acento : 'text-neutral-400'}`}>{formatoCOP(m.valor)}</p>
              {lograda ? (
                <span className="mt-1 inline-block rounded-full bg-white/25 px-2 py-0.5 text-xs font-bold">✓ ¡Lograda!</span>
              ) : (
                <p className={`text-xs ${enCurso ? 'font-medium text-neutral-600' : 'text-neutral-400'}`}>
                  {enCurso ? 'Te faltan' : 'Faltan'} {m.faltan.toLocaleString('es-CO')}
                </p>
              )}
            </div>
          </div>
          {enCurso ? (
            <div className="mt-3">
              <div
                className="relative h-3.5 overflow-hidden rounded-full bg-white shadow-inner"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={m.avance}
                aria-label={`Avance hacia la meta ${n.nombre} de ${m.puntos.toLocaleString('es-CO')} puntos`}
              >
                {m.avance > 0 ? (
                  <div className={`relative h-full overflow-hidden rounded-full bg-gradient-to-r ${n.barra} transition-[width] duration-700`} style={{ width: `${Math.max(m.avance, 4)}%` }}>
                    <span className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent motion-safe:animate-[brillo_2.2s_ease-in-out_infinite]" />
                  </div>
                ) : null}
              </div>
              <p className="mt-1.5 text-xs font-medium text-neutral-600">
                {m.avance}% del camino{m.avance >= 75 ? ' · ¡ya casi!' : m.avance >= 40 ? ' · ¡vas muy bien!' : ''}
              </p>
            </div>
          ) : null}
        </li>
      );
    })}
  </ol>
);
