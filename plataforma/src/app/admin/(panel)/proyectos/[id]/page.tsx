import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Etiqueta } from '@/components/panel/ui';
import { empleadosParaAsignar, listarActividades, obtenerProyecto } from '@/lib/db/proyectos';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { COLOR_ESTADO_PROYECTO, ETIQUETAS_PROYECTO } from '@/lib/proyectos/tipos';
import { SeccionActividadesObra, SeccionDatosObra, SeccionEquipoObra, SeccionHorarioObra } from './secciones';

export const metadata: Metadata = { title: 'Obra — Admin Arkava' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function FichaObra({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const hoy = hoyBogota();
  const [ficha, catalogo, empleados] = await Promise.all([obtenerProyecto(id), listarActividades(), empleadosParaAsignar(hoy)]);
  if (!ficha) notFound();
  const p = ficha.proyecto;

  return (
    <div className="max-w-5xl">
      <Link href="/proyectos" className="text-sm text-neutral-500 hover:text-marca">← Obras</Link>
      <header className="mb-6 mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-tinta">{p.nombre}</h1>
        <Etiqueta color={COLOR_ESTADO_PROYECTO[p.estado]}>{ETIQUETAS_PROYECTO[p.estado]}</Etiqueta>
        <span className="text-sm tabular-nums text-neutral-500">{p.codigo}</span>
        <Link
          href={`/proyectos/${p.id}/evidencia`}
          className="ml-auto rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-tinta hover:bg-neutral-50"
        >
          Evidencia en fotos
        </Link>
      </header>
      <div className="flex flex-col gap-5">
        <SeccionEquipoObra ficha={ficha} empleados={empleados} hoy={hoy} />
        <SeccionActividadesObra ficha={ficha} catalogo={catalogo} />
        <SeccionHorarioObra ficha={ficha} />
        <SeccionDatosObra ficha={ficha} />
      </div>
    </div>
  );
}
