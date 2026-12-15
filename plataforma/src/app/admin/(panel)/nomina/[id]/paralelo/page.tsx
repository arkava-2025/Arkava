import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Seccion } from '@/components/panel/ui';
import { liquidacionesDe, obtenerPeriodo, paraleloDe } from '@/lib/db/nomina';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { FormParalelo } from '../../formularios';

export const metadata: Metadata = { title: 'Paralelo con el Excel — Admin Arkava' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Paralelo({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const periodo = await obtenerPeriodo(id);
  if (!periodo) notFound();
  const [liquidaciones, excel] = await Promise.all([liquidacionesDe(id), paraleloDe(id)]);
  const filas = liquidaciones.map((l) => ({ ...l, excel: excel.get(l.empleado_id)?.neto_excel ?? null }));
  const comparadas = filas.filter((f) => f.excel !== null);
  const iguales = comparadas.filter((f) => Math.abs(f.neto - (f.excel as number)) < 1).length;
  return (
    <div className="max-w-5xl">
      <Link href={`/nomina/${id}`} className="text-sm text-neutral-500 hover:text-marca">← {formatoFecha(periodo.inicio)} al {formatoFecha(periodo.fin)}</Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta">Paralelo con el Excel</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Mientras se liquida en los dos lados, compara el neto de cada persona. {comparadas.length ? `${iguales} de ${comparadas.length} coinciden.` : ''}
      </p>
      <div className="mt-5">
        <Seccion titulo="Cargar netos del Excel" descripcion='Copia del "Resumen Nomina" la cédula y el neto de cada persona (una por línea).'>
          <FormParalelo periodoId={id} />
        </Seccion>
      </div>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-medium">Empleado</th>
              <th className="px-4 py-3 text-right font-medium">Plataforma</th>
              <th className="px-4 py-3 text-right font-medium">Excel</th>
              <th className="px-4 py-3 text-right font-medium">Diferencia</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {filas.map((f) => {
              const dif = f.excel === null ? null : f.neto - f.excel;
              return (
                <tr key={f.id}>
                  <td className="px-4 py-2.5"><Link href={`/nomina/${id}/colilla/${f.id}`} className="font-medium text-marca hover:underline">{f.empleado}</Link></td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatoCOP(f.neto)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{f.excel === null ? '—' : formatoCOP(f.excel)}</td>
                  <td className={`px-4 py-2.5 text-right font-medium tabular-nums ${dif === null ? 'text-neutral-400' : Math.abs(dif) < 1 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {dif === null ? '—' : Math.abs(dif) < 1 ? 'Igual' : `${dif > 0 ? '+' : '−'}${formatoCOP(Math.abs(dif))}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
