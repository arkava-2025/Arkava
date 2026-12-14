import type { Metadata } from 'next';
import { Tarjeta } from '@/components/somos/piezas';
import { llamadosEmpleado } from '@/lib/db/somos';
import { formatoFecha } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { ETIQUETA_MOTIVO, type MotivoLlamado } from '@/lib/llamados/memorando';

export const metadata: Metadata = { title: 'Mis llamados de atención — Somos Arkava' };

export default async function MisLlamados() {
  const empleado = await requireEmpleado();
  const llamados = await llamadosEmpleado(empleado.id);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-tinta">Llamados de atención</h1>
        <p className="mt-1 text-sm text-neutral-600">Los memorandos que te ha entregado administración. Si tienes dudas sobre alguno, habla con tu encargado o con administración.</p>
      </div>
      {llamados.length === 0 ? (
        <Tarjeta>
          <p className="text-sm text-neutral-600">No tienes llamados de atención. ¡Sigue así!</p>
        </Tarjeta>
      ) : (
        llamados.map((l) => (
          <Tarjeta key={l.id}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium text-tinta">{ETIQUETA_MOTIVO[l.motivo as MotivoLlamado] ?? l.motivo}</p>
              <span className={`rounded-full px-2 py-0.5 text-xs ${l.estado === 'firmado' ? 'bg-neutral-100 text-neutral-700' : 'bg-amber-50 text-amber-800'}`}>
                {l.estado === 'firmado' ? 'Firmado' : 'Por firmar'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-neutral-500">{formatoFecha(l.fecha)}</p>
            <p className="mt-2 whitespace-pre-line text-sm text-neutral-700">{l.descripcion}</p>
            {l.documento_path ? (
              <a href={`/llamados/${l.id}/documento`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-medium text-marca underline">
                Ver memorando (PDF)
              </a>
            ) : null}
          </Tarjeta>
        ))
      )}
    </div>
  );
}
