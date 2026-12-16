import type { Metadata } from 'next';
import Link from 'next/link';
import { Seccion } from '@/components/panel/ui';
import { listarPeriodos } from '@/lib/db/nomina';
import { devolucionesPendientes, saldosRetenidos } from '@/lib/db/nomina-cargos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { BotonAccion } from '../formularios';
import { quitarDevolucion } from './acciones';
import { FormDevolucion } from './formulario';

export const metadata: Metadata = { title: 'Retenidos — Admin Arkava' };
export const maxDuration = 300;

export default async function Retenidos() {
  await requireAdmin();
  const [saldos, devoluciones, periodos] = await Promise.all([saldosRetenidos(), devolucionesPendientes(), listarPeriodos()]);
  const conSaldo = saldos.filter((s) => s.saldo !== 0);
  const abiertos = periodos.filter((p) => p.estado === 'abierto');
  return (
    <div className="max-w-5xl">
      <Link href="/nomina" className="text-sm text-neutral-500 hover:text-marca">← Nómina</Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta">Retenidos</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Lo que se le retiene a cada persona sobre su destajo, por obra. Se devuelve al terminar la obra o a fin de año: programa la devolución en un periodo abierto y entra como devengo en su colilla. Incluye lo retenido en colillas que aún no se cierran.
      </p>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        {conSaldo.length ? (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Empleado</th>
                <th className="px-4 py-3 font-medium">Obra</th>
                <th className="px-4 py-3 text-right font-medium">Retenido</th>
                <th className="px-4 py-3 text-right font-medium">Saldo inicial</th>
                <th className="px-4 py-3 text-right font-medium">Devuelto</th>
                <th className="px-4 py-3 text-right font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {conSaldo.map((s) => (
                <tr key={`${s.empleado_id}|${s.proyecto_id}`}>
                  <td className="px-4 py-2.5"><Link href={`/empleados/${s.empleado_id}`} className="text-marca hover:underline">{s.empleado}</Link></td>
                  <td className="px-4 py-2.5">{s.obra}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatoCOP(s.retenido)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatoCOP(s.inicial)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatoCOP(s.devuelto)}</td>
                  <td className="px-4 py-2.5 text-right font-medium tabular-nums">{formatoCOP(s.saldo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="px-5 py-6 text-sm text-neutral-500">Nadie tiene saldo retenido.</p>
        )}
      </div>

      {devoluciones.length ? (
        <div className="mt-6">
          <Seccion titulo="Devoluciones programadas">
            <ul className="divide-y divide-neutral-100 text-sm">
              {devoluciones.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    {d.empleado} · {d.obra} · catorcena <Link href={`/nomina/${d.periodo.id}`} className="text-marca underline">{formatoFecha(d.periodo.inicio)} al {formatoFecha(d.periodo.fin)}</Link>
                    {d.detalle ? <span className="text-neutral-500"> · {d.detalle}</span> : null}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-medium tabular-nums">{formatoCOP(d.monto)}</span>
                    {d.periodo.estado === 'abierto' ? <BotonAccion accion={quitarDevolucion.bind(null, d.id, d.periodo.id)} className="text-xs text-red-700 underline" pendiente="Quitando…">Quitar</BotonAccion> : null}
                  </span>
                </li>
              ))}
            </ul>
          </Seccion>
        </div>
      ) : null}

      <div className="mt-6">
        <Seccion titulo="Programar una devolución" descripcion="No puede pasar del saldo de esa obra. La colilla de la persona debe estar en borrador.">
          {abiertos.length && conSaldo.some((s) => s.saldo > 0) ? (
            <FormDevolucion
              cuentas={conSaldo.filter((s) => s.saldo > 0).map((s) => [`${s.empleado_id}|${s.proyecto_id ?? ''}`, `${s.empleado} · ${s.obra} · ${formatoCOP(s.saldo)}`])}
              periodos={abiertos.map((p) => [p.id, `${formatoFecha(p.inicio)} al ${formatoFecha(p.fin)}`])}
            />
          ) : (
            <p className="text-sm text-neutral-500">{abiertos.length ? 'No hay saldos para devolver.' : 'Abre un periodo para programar devoluciones.'}</p>
          )}
        </Seccion>
      </div>
    </div>
  );
}
