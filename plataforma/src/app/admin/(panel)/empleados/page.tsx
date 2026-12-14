import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta } from '@/components/panel/ui';
import { formatoCOP } from '@/lib/dinero';
import { listarEmpleados } from '@/lib/db/empleados';
import { filtrarEmpleados } from '@/lib/empleados/filtrar';
import { tarifaVigente } from '@/lib/empleados/tarifas';
import { ESTADOS, ETIQUETAS, TIPOS_PAGO, type EstadoEmpleado, type TipoPago } from '@/lib/empleados/tipos';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';

export const metadata: Metadata = { title: 'Empleados — Admin Arkava' };

const COLOR_ESTADO = { activo: 'verde', inactivo: 'ambar', retirado: 'gris' } as const;

export default async function Empleados({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; estado?: string; tipo?: string }>;
}) {
  await requireAdmin();
  const { q, estado, tipo } = await searchParams;
  const estadoFiltro = (ESTADOS as string[]).includes(estado ?? '') || estado === 'todos' ? (estado as EstadoEmpleado | 'todos') : 'activo';
  const tipoFiltro = (TIPOS_PAGO as string[]).includes(tipo ?? '') ? (tipo as TipoPago) : 'todos';
  const todos = await listarEmpleados();
  const lista = filtrarEmpleados(todos, { q, estado: estadoFiltro, tipoPago: tipoFiltro });
  const hoy = hoyBogota();

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-tinta">Empleados</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {lista.length} de {todos.length} {todos.length === 1 ? 'empleado' : 'empleados'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/empleados/pines" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
            Hoja de PIN
          </Link>
          <Link href="/empleados/importar" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
            Importar desde Excel
          </Link>
          <Link
            href="/empleados/nuevo"
            className="rounded-lg bg-marca px-4 py-2 text-sm font-semibold text-white transition hover:bg-marca-claro"
          >
            Nuevo empleado
          </Link>
        </div>
      </div>

      <form className="mt-5 flex flex-wrap gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por nombre o cédula"
          className="min-w-56 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-marca"
        />
        <select name="estado" defaultValue={estadoFiltro} className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm">
          {ESTADOS.map((e) => (
            <option key={e} value={e}>
              {ETIQUETAS[e]}s
            </option>
          ))}
          <option value="todos">Todos</option>
        </select>
        <select name="tipo" defaultValue={tipoFiltro} className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm">
          <option value="todos">Todo tipo de pago</option>
          {TIPOS_PAGO.map((t) => (
            <option key={t} value={t}>
              {ETIQUETAS[t]}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium hover:bg-neutral-50">
          Filtrar
        </button>
      </form>

      {todos.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center">
          <p className="font-medium text-tinta">Aún no hay empleados.</p>
          <p className="mt-1 text-sm text-neutral-500">Crea el primero; la importación desde el Excel de nómina llega en la F1c.</p>
        </div>
      ) : lista.length === 0 ? (
        <p className="mt-6 text-sm text-neutral-500">Ningún empleado coincide con la búsqueda.</p>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Nombre</th>
                <th className="px-4 py-3 font-medium">Cédula</th>
                <th className="px-4 py-3 font-medium">Cargo</th>
                <th className="px-4 py-3 font-medium">Tipo de pago</th>
                <th className="px-4 py-3 text-right font-medium">Tarifa diaria</th>
                <th className="px-4 py-3 font-medium">Contrato</th>
                <th className="px-4 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {lista.map((e) => (
                <tr key={e.id} className="transition hover:bg-suave/50">
                  <td className="px-4 py-3">
                    <Link href={`/empleados/${e.id}`} className="font-medium text-marca hover:underline">
                      {e.nombres} {e.apellidos}
                    </Link>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-neutral-600">{e.documento}</td>
                  <td className="px-4 py-3 text-neutral-600">{e.cargo ?? '—'}</td>
                  <td className="px-4 py-3">{ETIQUETAS[e.tipo_pago]}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatoCOP(tarifaVigente(e.tarifas, hoy)?.diaria ?? null)}</td>
                  <td className="px-4 py-3 text-neutral-600">{e.contrato ? ETIQUETAS[e.contrato] : '—'}</td>
                  <td className="px-4 py-3">
                    <Etiqueta color={COLOR_ESTADO[e.estado]}>{ETIQUETAS[e.estado]}</Etiqueta>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
