import type { Metadata } from 'next';
import Link from 'next/link';
import { estadoPines } from '@/lib/db/empleados';
import { requireAdmin } from '@/lib/guardias';
import { FormPines } from './formulario';

export const metadata: Metadata = { title: 'Hoja de PIN — Admin Arkava' };
export const maxDuration = 300;

export default async function Pines() {
  await requireAdmin();
  const empleados = await estadoPines();
  return (
    <div className="max-w-4xl">
      <Link href="/empleados" className="text-sm text-neutral-500 hover:text-marca print:hidden">← Empleados</Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta print:hidden">Hoja de PIN para repartir</h1>
      <p className="mt-1 mb-5 text-sm text-neutral-500 print:hidden">Saca una hoja con una tarjeta por persona: su PIN son los últimos 4 dígitos de su cédula. Imprimir no cambia nada.</p>
      <FormPines empleados={empleados} />
    </div>
  );
}
