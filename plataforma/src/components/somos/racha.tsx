import type { Racha } from '@/lib/somos/racha';

/** La racha de puntualidad: días seguidos, récord y cuánto falta para el próximo hito. */
export const TarjetaRacha = ({ r }: { r: Racha }) => {
  const anterior = r.hito ?? 0;
  const avance = r.siguienteHito ? Math.round(((r.actual - anterior) / (r.siguienteHito - anterior)) * 100) : 100;
  const enRacha = r.actual > 0;
  return (
    <section className={`overflow-hidden rounded-2xl p-4 ${enRacha ? 'bg-gradient-to-br from-orange-500 via-rose-500 to-fuchsia-600 text-white shadow-lg shadow-rose-900/20' : 'border border-neutral-200 bg-white'}`}>
      <div className="flex items-center gap-4">
        <span aria-hidden className={`text-5xl ${enRacha ? 'motion-safe:animate-pulse' : 'grayscale'}`}>
          🔥
        </span>
        <div className="min-w-0 flex-1">
          <p className={`text-xs font-bold uppercase tracking-[0.15em] ${enRacha ? 'text-white/85' : 'text-neutral-500'}`}>Tu racha</p>
          {enRacha ? (
            <p className="text-2xl font-extrabold leading-tight">
              {r.actual} {r.actual === 1 ? 'día' : 'días'} seguidos a tiempo
            </p>
          ) : (
            <p className="text-base font-semibold text-tinta">Empieza tu racha: llega a tiempo y marca tu salida.</p>
          )}
          <p className={`mt-0.5 text-xs ${enRacha ? 'text-white/85' : 'text-neutral-500'}`}>
            Tu récord: {r.record} {r.record === 1 ? 'día' : 'días'}
            {r.actual > 0 && r.actual === r.record ? ' · ¡vas en tu mejor racha!' : ''}
          </p>
        </div>
      </div>
      {r.siguienteHito ? (
        <div className="mt-3">
          <div
            className={`h-2.5 overflow-hidden rounded-full ${enRacha ? 'bg-white/25' : 'bg-neutral-100'}`}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={avance}
            aria-label={`Avance hacia ${r.siguienteHito} días seguidos`}
          >
            <div className={`h-full rounded-full ${enRacha ? 'bg-white' : 'bg-orange-400'}`} style={{ width: `${Math.max(avance, 3)}%` }} />
          </div>
          <p className={`mt-1.5 text-xs font-medium ${enRacha ? 'text-white/90' : 'text-neutral-600'}`}>
            {enRacha
              ? `Te ${r.siguienteHito - r.actual === 1 ? 'falta 1 día' : `faltan ${r.siguienteHito - r.actual} días`} para llegar a ${r.siguienteHito}`
              : `Tu primera meta: ${r.siguienteHito} días seguidos`}
          </p>
        </div>
      ) : null}
      <p className={`mt-2 text-[11px] ${enRacha ? 'text-white/75' : 'text-neutral-400'}`}>Domingos, festivos y días con permiso no la cortan. El día de hoy cuenta mañana.</p>
    </section>
  );
};
