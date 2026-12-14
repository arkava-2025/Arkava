import type { Metadata } from 'next';
import { Puntos, Tarjeta } from '@/components/somos/piezas';
import { horaBogota } from '@/lib/asistencia/llegada';
import { jornadasEmpleado, movimientosEmpleado } from '@/lib/db/somos';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { restarDias } from '@/lib/reglas/dias';
import { historialEmpleado } from '@/lib/somos/puntos';

export const metadata: Metadata = { title: 'Mis jornadas — Somos Arkava' };

export default async function MisJornadas() {
  const empleado = await requireEmpleado();
  const hoy = hoyBogota();
  const [jornadas, movimientos] = await Promise.all([jornadasEmpleado(empleado.id, restarDias(hoy, 45)), movimientosEmpleado(empleado.id)]);
  const puntosDelDia = new Map(historialEmpleado(movimientos).map((r) => [r.fecha, r.puntos]));
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-tinta">Mis jornadas</h1>
        <p className="mt-1 text-sm text-neutral-600">Últimos 45 días. Los puntos de un día aparecen al día siguiente.</p>
      </div>
      <Tarjeta>
        {jornadas.length === 0 ? (
          <p className="text-sm text-neutral-500">Sin jornadas registradas.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {jornadas.map((j) => (
              <li key={j.fecha} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>
                  <span className="font-medium text-tinta">{formatoFecha(j.fecha)}</span>
                  {j.obra ? <span className="text-xs text-neutral-500"> · {j.obra}</span> : null}
                  <span className="block text-xs text-neutral-600">
                    {j.ausencia
                      ? j.ausencia === 'justificada' ? 'Ausencia justificada' : 'No marcaste ese día'
                      : `Entrada ${j.entrada ? horaBogota(j.entrada) : '—'} · Salida ${j.salida ? horaBogota(j.salida) : j.fecha < hoy ? 'no marcada' : '—'}`}
                  </span>
                  {j.enRevision ? <span className="mt-0.5 inline-block rounded-full bg-amber-50 px-2 text-[11px] text-amber-800">En revisión (marcaste sin internet)</span> : null}
                </span>
                {j.fecha < hoy ? <Puntos n={puntosDelDia.get(j.fecha) ?? 0} /> : <span className="text-xs text-neutral-400">hoy</span>}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </div>
  );
}
