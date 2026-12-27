import type { Metadata } from 'next';
import Link from 'next/link';
import { Seccion } from '@/components/panel/ui';
import { precisionEncargado } from '@/lib/avances/precision';
import { urlsFirmadas } from '@/lib/db/asistencia';
import { listarProyectos } from '@/lib/db/proyectos';
import { avancesParaPrecision, listarAvances, type FiltroAvances } from '@/lib/db/revision';
import { requireAdmin } from '@/lib/guardias';
import { TarjetaAvance } from './tarjeta';

export const metadata: Metadata = { title: 'Avances — Admin Arkava' };

const FILTROS = [
  ['pendientes', 'Por medir'],
  ['diferencia', 'Con diferencia'],
  ['todos', 'Todos'],
] as const;

export default async function Avances({ searchParams }: { searchParams: Promise<{ ver?: string; obra?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const ver: FiltroAvances = params.ver === 'diferencia' || params.ver === 'todos' ? params.ver : 'pendientes';
  const obra = params.obra && /^[0-9a-f-]{36}$/i.test(params.obra) ? params.obra : undefined;
  const [lista, historial, proyectos] = await Promise.all([listarAvances(ver, obra), avancesParaPrecision(), listarProyectos()]);
  const obras = proyectos.map((p) => [p.id, p.nombre] as const);
  const urls = await urlsFirmadas('obra', lista.flatMap((a) => a.fotos_paths));

  const encargados = [...new Map(historial.map((a) => [a.encargado_id, a.encargado])).entries()].map(([id, nombre]) => ({
    id,
    nombre,
    ...precisionEncargado(historial.filter((a) => a.encargado_id === id)),
  }));

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold text-tinta">Avances</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Mide en obra cada avance antes de pagar. Se paga sobre lo medido; cualquier diferencia queda marcada.
      </p>

      <form className="mt-5 flex flex-wrap gap-2 text-sm">
        <label htmlFor="ver" className="sr-only">Mostrar</label>
        <select id="ver" name="ver" defaultValue={ver} className="rounded-lg border border-neutral-300 bg-white px-3 py-2">
          {FILTROS.map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </select>
        <label htmlFor="obra" className="sr-only">Obra</label>
        <select id="obra" name="obra" defaultValue={obra ?? ''} className="rounded-lg border border-neutral-300 bg-white px-3 py-2">
          <option value="">Todas las obras</option>
          {obras.map(([id, nombre]) => (
            <option key={id} value={id}>{nombre}</option>
          ))}
        </select>
        <button type="submit" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 font-medium hover:bg-neutral-50">Filtrar</button>
        {obra ? (
          <Link href={`/proyectos/${obra}/evidencia`} className="self-center px-2 text-marca underline">Ver fotos de esta obra</Link>
        ) : null}
      </form>

      <div className="mt-5 flex flex-col gap-4">
        {lista.length === 0 ? <p className="text-sm text-neutral-500">No hay avances con este filtro.</p> : null}
        {lista.map((a) => (
          <TarjetaAvance key={a.id} a={a} urls={urls} />
        ))}
      </div>

      {encargados.length > 0 ? (
        <div className="mt-8">
          <Seccion titulo="Precisión por encargado" descripcion="Solo cuentan los avances ya medidos.">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Encargado</th>
                  <th className="py-2 pr-3 text-right font-medium">Reportados</th>
                  <th className="py-2 pr-3 text-right font-medium">Medidos</th>
                  <th className="py-2 pr-3 text-right font-medium">Coinciden</th>
                  <th className="py-2 pr-3 text-right font-medium">De más</th>
                  <th className="py-2 pr-3 text-right font-medium">De menos</th>
                  <th className="py-2 text-right font-medium">Diferencia promedio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {encargados.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2 pr-3 font-medium">{e.nombre}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{e.reportados}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{e.medidos}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{e.coinciden}</td>
                    <td className={`py-2 pr-3 text-right tabular-nums ${e.deMas ? 'font-semibold text-alerta-tinta' : ''}`}>{e.deMas}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{e.deMenos}</td>
                    <td className="py-2 text-right tabular-nums">{e.diferenciaPromedioPct === null ? '—' : `${e.diferenciaPromedioPct}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Seccion>
        </div>
      ) : null}
    </div>
  );
}
