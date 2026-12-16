import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Seccion } from '@/components/panel/ui';
import { obtenerPeriodo } from '@/lib/db/nomina';
import { cargosCaspete } from '@/lib/db/nomina-cargos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { BotonAccion } from '../../formularios';
import { borrar } from './acciones';
import { FormCaspete } from './formulario';

export const metadata: Metadata = { title: 'Caspete — Admin Arkava' };
export const maxDuration = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Caspete({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [periodo, cargos] = await Promise.all([obtenerPeriodo(id), cargosCaspete(id)]);
  if (!periodo) notFound();
  const abierto = periodo.estado === 'abierto';
  return (
    <div className="max-w-4xl">
      <Link href={`/nomina/${id}`} className="text-sm text-neutral-500 hover:text-marca">← {formatoFecha(periodo.inicio)} al {formatoFecha(periodo.fin)}</Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta">Caspete</h1>
      <p className="mt-1 text-sm text-neutral-500">La lista que envía la tienda antes de pagar. Cada cargo entra como descuento en la colilla de la persona. Para corregir uno, bórralo y cárgalo de nuevo.</p>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <div className="flex items-baseline justify-between px-4 py-3">
          <h2 className="font-semibold text-tinta">Cargado en este periodo ({cargos.length})</h2>
          <p className="text-sm text-neutral-500">Total <span className="font-semibold tabular-nums text-tinta">{formatoCOP(cargos.reduce((t, c) => t + c.monto, 0))}</span></p>
        </div>
        {cargos.length ? (
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-neutral-100">
              {cargos.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5">{c.empleado} <span className="text-xs text-neutral-500">C.C. {c.documento}</span></td>
                  <td className="px-4 py-2.5 text-neutral-600">{c.detalle}</td>
                  <td className="px-4 py-2.5 text-right font-medium tabular-nums">{formatoCOP(c.monto)}</td>
                  <td className="px-4 py-2.5 text-right">
                    {abierto ? <BotonAccion accion={borrar.bind(null, id, c.id)} className="text-xs text-red-700 underline" pendiente="Borrando…">Borrar</BotonAccion> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-4 pb-5 text-sm text-neutral-500">Sin cargos.</p>
        )}
      </div>

      {abierto ? (
        <div className="mt-6">
          <Seccion titulo="Cargar la lista" descripcion="Si la colilla de alguien ya está aprobada, devuélvela a borrador primero.">
            <FormCaspete periodoId={id} />
          </Seccion>
        </div>
      ) : null}
    </div>
  );
}
