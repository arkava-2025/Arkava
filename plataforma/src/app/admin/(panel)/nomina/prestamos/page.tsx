import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { listarEmpleados } from '@/lib/db/empleados';
import { listarPrestamos, type PrestamoFila } from '@/lib/db/prestamos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ESTADO_PRESTAMO, TIPO_PRESTAMO } from '@/lib/nomina/etiquetas';
import { FormPrestamo } from './formularios';

export const metadata: Metadata = { title: 'Préstamos — Admin Arkava' };
// Registrar un préstamo recalcula la colilla abierta de la persona.
export const maxDuration = 300;

const Tabla = ({ filas }: { filas: PrestamoFila[] }) => (
  <table className="w-full text-left text-sm">
    <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
      <tr>
        <th className="px-4 py-3 font-medium">Empleado</th>
        <th className="px-4 py-3 font-medium">Tipo</th>
        <th className="px-4 py-3 font-medium">Motivo</th>
        <th className="px-4 py-3 font-medium">Cobrar desde</th>
        <th className="px-4 py-3 text-right font-medium">Cuota</th>
        <th className="px-4 py-3 text-right font-medium">Monto</th>
        <th className="px-4 py-3 text-right font-medium">Saldo</th>
      </tr>
    </thead>
    <tbody className="divide-y divide-neutral-100">
      {filas.map((p) => (
        <tr key={p.id}>
          <td className="px-4 py-3"><Link href={`/nomina/prestamos/${p.id}`} className="font-medium text-marca hover:underline">{p.empleado}</Link></td>
          <td className="px-4 py-3">{TIPO_PRESTAMO[p.tipo]}{p.origen === 'somos' ? <span className="text-xs text-neutral-500"> · Somos</span> : p.origen === 'saldo_inicial' ? <span className="text-xs text-neutral-500"> · Excel</span> : null}</td>
          <td className="px-4 py-3 text-neutral-700">{p.motivo}</td>
          <td className="px-4 py-3">{formatoFecha(p.cobrar_desde)}</td>
          <td className="px-4 py-3 text-right tabular-nums">{p.cuota === null ? 'Todo' : formatoCOP(p.cuota)}</td>
          <td className="px-4 py-3 text-right tabular-nums">{formatoCOP(p.monto)}</td>
          <td className="px-4 py-3 text-right font-medium tabular-nums">
            {p.estado === 'activo' ? formatoCOP(p.saldo) : <Etiqueta color={ESTADO_PRESTAMO[p.estado].color}>{ESTADO_PRESTAMO[p.estado].texto}</Etiqueta>}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);

export default async function Prestamos() {
  await requireAdmin();
  const [prestamos, empleados] = await Promise.all([listarPrestamos({ estados: ['activo', 'anulado'] }), listarEmpleados()]);
  const porCobrar = prestamos.filter((p) => p.estado === 'activo' && p.saldo > 0);
  const terminados = prestamos.filter((p) => !(p.estado === 'activo' && p.saldo > 0)).slice(0, 50);
  const opciones = empleados.filter((e) => e.estado === 'activo').map((e) => [e.id, `${e.nombres} ${e.apellidos}`] as [string, string]);
  const total = porCobrar.reduce((t, p) => t + p.saldo, 0);
  return (
    <div className="max-w-6xl">
      <Link href="/nomina" className="text-sm text-neutral-500 hover:text-marca">← Nómina</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-tinta">Préstamos, adelantos y arriendos</h1>
          <p className="mt-1 text-sm text-neutral-500">Se descuentan solos en la colilla. Sin cuota se cobra todo el saldo en la siguiente nómina; con cuota, esa cantidad cada catorcena. Si el neto no alcanza, se descuenta lo posible y el resto queda de saldo.</p>
        </div>
        <Link href="/nomina/prestamos/saldos-iniciales" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50">Cargar saldos del Excel</Link>
      </div>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <div className="flex items-baseline justify-between px-4 py-3">
          <h2 className="font-semibold text-tinta">Por cobrar ({porCobrar.length})</h2>
          <p className="text-sm text-neutral-500">Total <span className="font-semibold tabular-nums text-tinta">{formatoCOP(total)}</span></p>
        </div>
        {porCobrar.length ? <Tabla filas={porCobrar} /> : <p className="px-4 pb-5 text-sm text-neutral-500">Nadie debe nada.</p>}
      </div>

      <div className="mt-6">
        <Seccion titulo="Registrar préstamo, adelanto o arriendo" descripcion="Los adelantos que piden desde Somos se aprueban en Solicitudes.">
          <FormPrestamo empleados={opciones} hoy={hoyBogota()} />
        </Seccion>
      </div>

      {terminados.length ? (
        <details className="mt-6 rounded-2xl border border-neutral-200 bg-white">
          <summary className="cursor-pointer px-4 py-3 font-semibold text-tinta">Saldados y anulados (últimos {terminados.length})</summary>
          <div className="overflow-x-auto"><Tabla filas={terminados} /></div>
        </details>
      ) : null}
    </div>
  );
}
