import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/lib/guardias';
import { Importar } from './formulario';

export const metadata: Metadata = { title: 'Importar empleados — Admin Arkava' };
// Crear hasta 500 personas de una vez puede tardar un par de minutos.
export const maxDuration = 300;

export default async function ImportarEmpleados() {
  await requireAdmin();
  return (
    <div className="max-w-4xl">
      <Link href="/empleados" className="text-sm text-neutral-500 hover:text-marca print:hidden">← Empleados</Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta print:hidden">Importar empleados</h1>
      <p className="mt-1 mb-5 text-sm text-neutral-500 print:hidden">Carga a todo el equipo de una vez desde Excel. Al terminar puedes imprimir la hoja de PIN: cada uno son los últimos 4 de su cédula.</p>
      <Importar />
    </div>
  );
}
