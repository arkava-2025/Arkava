import type { Metadata } from 'next';
import { listarActividades } from '@/lib/db/proyectos';
import { requireAdmin } from '@/lib/guardias';
import { CatalogoActividades } from './lista';

export const metadata: Metadata = { title: 'Actividades — Admin Arkava' };

export default async function Actividades() {
  await requireAdmin();
  const actividades = await listarActividades();
  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold text-tinta">Actividades</h1>
      <p className="mb-6 mt-1 text-sm text-neutral-500">Catálogo de trabajos a destajo. No se borran: se desactivan.</p>
      <CatalogoActividades actividades={actividades} />
    </div>
  );
}
