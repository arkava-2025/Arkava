import type { Metadata } from 'next';
import Link from 'next/link';
import { obrasParaAsignar } from '@/lib/db/proyectos';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { FormularioNuevo } from './formulario';

export const metadata: Metadata = { title: 'Nuevo empleado — Admin Arkava' };

export default async function NuevoEmpleado() {
  await requireAdmin();
  const obras = await obrasParaAsignar();
  return (
    <div className="max-w-4xl">
      <Link href="/empleados" className="text-sm text-neutral-500 hover:text-marca">
        ← Empleados
      </Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta">Nuevo empleado</h1>
      <p className="mb-6 mt-1 text-sm text-neutral-500">Al crearlo ya puede marcar y entrar a Somos con los últimos 4 dígitos de su cédula.</p>
      <FormularioNuevo hoy={hoyBogota()} obras={obras} />
    </div>
  );
}
