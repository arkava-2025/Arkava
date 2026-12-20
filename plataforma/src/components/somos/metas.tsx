import { formatoCOP } from '@/lib/dinero';
import type { MetaPuntos } from '@/lib/somos/puntos';

/** Las metas del empleado: 800, 1.600 y 2.400 puntos, cuánto valen y cuánto le falta. */
export const Metas = ({ metas }: { metas: MetaPuntos[] }) => (
  <ol className="flex flex-col gap-3">
    {metas.map((m, i) => {
      const lograda = m.estado === 'lograda';
      const enCurso = m.estado === 'en_curso';
      return (
        <li
          key={m.puntos}
          className={`rounded-xl border p-3 ${lograda ? 'border-marca/20 bg-suave' : enCurso ? 'border-marca-pastel bg-white' : 'border-neutral-200 bg-white'}`}
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                lograda ? 'bg-marca text-white' : enCurso ? 'border-2 border-marca text-marca' : 'border-2 border-neutral-200 text-neutral-400'
              }`}
            >
              {lograda ? '✓' : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold ${lograda || enCurso ? 'text-tinta' : 'text-neutral-500'}`}>
                Meta {i + 1}: {m.puntos.toLocaleString('es-CO')} puntos
              </p>
              <p className="text-xs text-neutral-500">{lograda ? '¡Lograda!' : enCurso ? `Te faltan ${m.faltan.toLocaleString('es-CO')} puntos` : `Faltan ${m.faltan.toLocaleString('es-CO')} puntos`}</p>
            </div>
            <p className={`shrink-0 text-right text-lg font-bold tabular-nums ${lograda || enCurso ? 'text-marca' : 'text-neutral-400'}`}>{formatoCOP(m.valor)}</p>
          </div>
          {enCurso ? (
            <div
              className="mt-3 h-2.5 overflow-hidden rounded-full bg-neutral-100"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={m.avance}
              aria-label={`Avance hacia la meta de ${m.puntos.toLocaleString('es-CO')} puntos`}
            >
              <div className="h-full rounded-full bg-marca transition-[width] duration-700" style={{ width: `${Math.max(m.avance, 2)}%` }} />
            </div>
          ) : null}
        </li>
      );
    })}
  </ol>
);
