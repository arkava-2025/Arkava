import type { Metadata } from 'next';
import { listarTablets } from '@/lib/db/dispositivos';
import { listarProyectos } from '@/lib/db/proyectos';
import { requireAdmin } from '@/lib/guardias';
import { Tablets } from './lista';

export const metadata: Metadata = { title: 'Tablets — Admin Arkava' };

export default async function PaginaTablets() {
  await requireAdmin();
  const [tablets, proyectos] = await Promise.all([listarTablets(), listarProyectos()]);
  const obras = proyectos.filter((p) => p.estado !== 'terminado').map((p) => [p.id, p.nombre] as [string, string]);
  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold text-tinta">Tablets de obra</h1>
      <p className="mb-6 mt-1 text-sm text-neutral-500">
        Cada obra tiene su tablet. Si una se pierde, desactívala: deja de marcar al instante y no guarda los PIN de nadie.
      </p>
      <Tablets tablets={tablets} obras={obras} />
    </div>
  );
}
