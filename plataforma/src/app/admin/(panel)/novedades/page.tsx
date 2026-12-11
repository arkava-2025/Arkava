import type { Metadata } from 'next';
import { urlsFirmadas } from '@/lib/db/asistencia';
import { listarNovedades } from '@/lib/db/revision';
import { requireAdmin } from '@/lib/guardias';
import { TarjetaNovedad } from './tarjeta';

export const metadata: Metadata = { title: 'Novedades — Admin Arkava' };

export default async function Novedades({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireAdmin();
  const { ver = 'abiertas' } = await searchParams;
  const todas = await listarNovedades();
  const lista = ver === 'todas' ? todas : todas.filter((n) => n.estado === 'abierta' || n.estado === 'en_revision');
  const urls = await urlsFirmadas('obra', lista.flatMap((n) => n.fotos_paths));
  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold text-tinta">Novedades</h1>
      <p className="mt-1 text-sm text-neutral-500">Lo que reportan los encargados desde la obra.</p>
      <form className="mt-5 flex gap-2 text-sm">
        <label htmlFor="ver" className="sr-only">Mostrar</label>
        <select id="ver" name="ver" defaultValue={ver} className="rounded-lg border border-neutral-300 bg-white px-3 py-2">
          <option value="abiertas">Abiertas</option>
          <option value="todas">Todas</option>
        </select>
        <button type="submit" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 font-medium hover:bg-neutral-50">Filtrar</button>
      </form>
      <div className="mt-5 flex flex-col gap-4">
        {lista.length === 0 ? <p className="text-sm text-neutral-500">No hay novedades {ver === 'todas' ? '' : 'abiertas'}.</p> : null}
        {lista.map((n) => (
          <TarjetaNovedad key={n.id} n={n} urls={urls} />
        ))}
      </div>
    </div>
  );
}
