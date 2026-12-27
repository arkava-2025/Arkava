import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta } from '@/components/panel/ui';
import { listarProyectos } from '@/lib/db/proyectos';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { equipoEnFecha } from '@/lib/proyectos/equipo';
import { COLOR_ESTADO_PROYECTO, ESTADOS_PROYECTO, ETIQUETAS_PROYECTO, type EstadoProyecto } from '@/lib/proyectos/tipos';

export const metadata: Metadata = { title: 'Obras — Admin Arkava' };

export default async function Obras({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  await requireAdmin();
  const { estado } = await searchParams;
  const filtro = (ESTADOS_PROYECTO as string[]).includes(estado ?? '') || estado === 'todos' ? (estado as EstadoProyecto | 'todos') : 'vigentes';
  const todos = await listarProyectos();
  const lista = todos.filter((p) =>
    filtro === 'todos' ? true : filtro === 'vigentes' ? p.estado === 'activo' || p.estado === 'planeado' : p.estado === filtro,
  );
  const hoy = hoyBogota();

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-tinta">Obras</h1>
          <p className="mt-1 text-sm text-neutral-500">{lista.length} de {todos.length}</p>
        </div>
        <Link href="/proyectos/nuevo" className="rounded-lg bg-marca px-4 py-2 text-sm font-semibold text-white transition hover:bg-marca-claro">
          Nueva obra
        </Link>
      </div>

      <form className="mt-5 flex gap-2">
        <label className="sr-only" htmlFor="estado">Estado</label>
        <select id="estado" name="estado" defaultValue={filtro} className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm">
          <option value="vigentes">Activas y planeadas</option>
          {ESTADOS_PROYECTO.map((e) => (
            <option key={e} value={e}>{ETIQUETAS_PROYECTO[e]}</option>
          ))}
          <option value="todos">Todas</option>
        </select>
        <button type="submit" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium hover:bg-neutral-50">Filtrar</button>
      </form>

      {todos.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center">
          <p className="font-medium text-tinta">Aún no hay obras.</p>
          <p className="mt-1 text-sm text-neutral-500">Crea la primera para asignarle equipo y actividades.</p>
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Código</th>
                <th className="px-4 py-3 font-medium">Obra</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium">Encargado</th>
                <th className="px-4 py-3 text-right font-medium">Equipo hoy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {lista.map((p) => {
                const equipo = equipoEnFecha(p.asignaciones, hoy);
                const encargado = equipo.find((a) => a.rol === 'encargado');
                return (
                  <tr key={p.id} className="transition hover:bg-suave/50">
                    <td className="px-4 py-3 tabular-nums text-neutral-600">{p.codigo}</td>
                    <td className="px-4 py-3">
                      <Link href={`/proyectos/${p.id}`} className="font-medium text-marca hover:underline">{p.nombre}</Link>
                    </td>
                    <td className="px-4 py-3 text-neutral-600">{p.cliente ?? '—'}</td>
                    <td className="px-4 py-3">{ETIQUETAS_PROYECTO[p.tipo]}</td>
                    <td className="px-4 py-3"><Etiqueta color={COLOR_ESTADO_PROYECTO[p.estado]}>{ETIQUETAS_PROYECTO[p.estado]}</Etiqueta></td>
                    <td className="px-4 py-3">{encargado?.nombre ?? <span className="text-atencion-tinta">Sin encargado</span>}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{equipo.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
