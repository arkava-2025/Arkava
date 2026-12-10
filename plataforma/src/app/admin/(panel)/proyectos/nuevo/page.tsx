import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/lib/guardias';
import { FormularioNuevaObra } from './formulario';

export const metadata: Metadata = { title: 'Nueva obra — Admin Arkava' };

export default async function NuevaObra() {
  await requireAdmin();
  return (
    <div className="max-w-4xl">
      <Link href="/proyectos" className="text-sm text-neutral-500 hover:text-marca">
        ← Obras
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold text-tinta">Nueva obra</h1>
      <FormularioNuevaObra />
    </div>
  );
}
