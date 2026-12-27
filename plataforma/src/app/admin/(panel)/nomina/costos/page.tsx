import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { costosPorObra } from '@/lib/db/nomina';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ESTADO_PERIODO } from '@/lib/nomina/etiquetas';

export const metadata: Metadata = { title: 'Costos por obra — Admin Arkava' };

export default async function Costos() {
  await requireAdmin();
  const { periodos, obras } = await costosPorObra(6);
  // De la más antigua a la más reciente, para leer la tendencia de izquierda a derecha.
  const columnas = [...periodos].reverse();
  const reciente = periodos[0];
  const celda = (o: (typeof obras)[number], periodoId: string) => {
    const c = o.periodos[periodoId];
    return c ? c.dia + c.destajo + c.otros : 0;
  };
  return (
    <div className="max-w-6xl">
      <Link href="/nomina" className="text-sm text-neutral-500 hover:text-marca">← Nómina</Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta">Costos de mano de obra por obra</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Lo devengado en cada obra por periodo (días y destajo). &quot;Sin obra&quot; reúne el auxilio de transporte, los permisos remunerados, las devoluciones de retenido y las líneas manuales. Los periodos abiertos pueden cambiar.
      </p>

      {obras.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-neutral-200 bg-white px-5 py-6 text-sm text-neutral-500">Aún no hay periodos liquidados.</p>
      ) : (
        <>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Obra</th>
                  {columnas.map((p) => (
                    <th key={p.id} className="px-4 py-3 text-right font-medium">
                      <Link href={`/nomina/${p.id}`} className="hover:text-marca">{formatoFecha(p.inicio)}</Link>
                      {p.estado === 'abierto' ? <span className="block normal-case text-atencion-tinta">abierto</span> : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {obras.map((o) => (
                  <tr key={o.proyecto_id ?? 'sin-obra'} className={o.proyecto_id ? '' : 'text-neutral-500'}>
                    <td className="px-4 py-2.5">{o.proyecto_id ? <Link href={`/proyectos/${o.proyecto_id}`} className="text-marca hover:underline">{o.obra}</Link> : o.obra}</td>
                    {columnas.map((p) => (
                      <td key={p.id} className="px-4 py-2.5 text-right tabular-nums">{celda(o, p.id) ? formatoCOP(celda(o, p.id)) : '—'}</td>
                    ))}
                  </tr>
                ))}
                <tr className="bg-neutral-50 font-semibold">
                  <td className="px-4 py-2.5">Total</td>
                  {columnas.map((p) => (
                    <td key={p.id} className="px-4 py-2.5 text-right tabular-nums">{formatoCOP(obras.reduce((t, o) => t + celda(o, p.id), 0))}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          {reciente ? (
            <div className="mt-6">
              <Seccion
                titulo={`Detalle del ${formatoFecha(reciente.inicio)} al ${formatoFecha(reciente.fin)}`}
                accion={<Etiqueta color={ESTADO_PERIODO[reciente.estado].color}>{ESTADO_PERIODO[reciente.estado].texto}</Etiqueta>}
              >
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Obra</th>
                      <th className="py-2 pr-3 text-right font-medium">Por días</th>
                      <th className="py-2 pr-3 text-right font-medium">Destajo</th>
                      <th className="py-2 pr-3 text-right font-medium">Otros</th>
                      <th className="py-2 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {obras
                      .filter((o) => o.periodos[reciente.id])
                      .map((o) => {
                        const c = o.periodos[reciente.id];
                        return (
                          <tr key={o.proyecto_id ?? 'sin-obra'}>
                            <td className="py-2 pr-3">{o.obra}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{formatoCOP(c.dia)}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{formatoCOP(c.destajo)}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{formatoCOP(c.otros)}</td>
                            <td className="py-2 text-right font-medium tabular-nums">{formatoCOP(c.dia + c.destajo + c.otros)}</td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </Seccion>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
