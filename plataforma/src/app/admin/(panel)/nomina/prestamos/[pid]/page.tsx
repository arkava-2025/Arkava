import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { obtenerPrestamo } from '@/lib/db/prestamos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ESTADO_PRESTAMO, TIPO_PRESTAMO } from '@/lib/nomina/etiquetas';
import { FormAbono, FormAnularPrestamo, FormCuota } from '../formularios';

export const metadata: Metadata = { title: 'Préstamo — Admin Arkava' };
export const maxDuration = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ESTADO_COLILLA: Record<string, string> = { borrador: 'en borrador', aprobada: 'aprobada', cerrada: 'cerrada' };

export default async function Prestamo({ params }: { params: Promise<{ pid: string }> }) {
  await requireAdmin();
  const { pid } = await params;
  if (!UUID.test(pid)) notFound();
  const r = await obtenerPrestamo(pid);
  if (!r) notFound();
  const { prestamo: p, movimientos } = r;
  const activo = p.estado === 'activo';
  return (
    <div className="max-w-4xl">
      <Link href="/nomina/prestamos" className="text-sm text-neutral-500 hover:text-marca">← Préstamos</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-tinta">{TIPO_PRESTAMO[p.tipo]} · {p.empleado}</h1>
        <Etiqueta color={activo && p.saldo <= 0 ? 'gris' : ESTADO_PRESTAMO[p.estado].color}>{activo && p.saldo <= 0 ? 'Saldado' : ESTADO_PRESTAMO[p.estado].texto}</Etiqueta>
      </div>
      <p className="mt-1 text-sm text-neutral-500">
        {p.motivo} · se cobra desde {formatoFecha(p.cobrar_desde)} · {p.cuota === null ? 'todo el saldo en la siguiente nómina' : `cuota de ${formatoCOP(p.cuota)} por catorcena`}
        {p.origen === 'somos' ? ' · pedido desde Somos' : p.origen === 'saldo_inicial' ? ' · saldo del Excel' : ''} · <Link href={`/empleados/${p.empleado_id}`} className="text-marca underline">Ficha</Link>
      </p>
      {p.comentario_admin ? <p className="mt-1 text-sm text-neutral-500">Comentario: {p.comentario_admin}</p> : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[['Monto', p.monto], ['Descontado y abonado', p.descontado + p.abonado], ['Saldo', p.saldo]].map(([t, v]) => (
          <div key={t as string} className="rounded-2xl border border-neutral-200 bg-white p-4">
            <p className="text-sm text-neutral-500">{t}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${t === 'Saldo' ? 'text-marca' : 'text-tinta'}`}>{formatoCOP(v as number)}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-5">
        <Seccion titulo="Movimientos" descripcion="Los descuentos en colillas en borrador pueden cambiar al recalcular el periodo.">
          {movimientos.length ? (
            <ul className="divide-y divide-neutral-100 text-sm">
              {movimientos.map((m, i) => (
                <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                  <span>
                    {formatoFecha(m.fecha)} · {m.concepto}
                    {m.periodo ? (
                      <>
                        {' '}· <Link href={`/nomina/${m.periodo.id}/colilla/${m.periodo.liquidacion}`} className="text-marca underline">catorcena {formatoFecha(m.periodo.inicio)} al {formatoFecha(m.periodo.fin)}</Link> ({ESTADO_COLILLA[m.periodo.estado] ?? m.periodo.estado})
                      </>
                    ) : null}
                    {m.motivo ? <span className="text-neutral-500"> · {m.motivo}</span> : null}
                  </span>
                  <span className="font-medium tabular-nums">{formatoCOP(m.monto)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-500">Todavía no se ha descontado nada.</p>
          )}
        </Seccion>

        {activo && p.saldo > 0 ? (
          <>
            <Seccion titulo="Cuota"><FormCuota id={p.id} cuota={p.cuota} /></Seccion>
            <Seccion titulo="Abono por fuera de la nómina" descripcion="Si pagó en efectivo o se le perdona parte del saldo. Siempre con motivo.">
              <FormAbono id={p.id} hoy={hoyBogota()} />
            </Seccion>
          </>
        ) : null}
        {activo ? <FormAnularPrestamo id={p.id} /> : null}
      </div>
    </div>
  );
}
