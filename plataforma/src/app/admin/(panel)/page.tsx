import Link from 'next/link';
import { listarEmpleados } from '@/lib/db/empleados';
import { ETIQUETAS, TIPOS_PAGO } from '@/lib/empleados/tipos';
import { requireAdmin } from '@/lib/guardias';

export default async function InicioAdmin() {
  const admin = await requireAdmin();
  const empleados = await listarEmpleados();
  const activos = empleados.filter((e) => e.estado === 'activo');

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold text-tinta">Hola, {admin.nombre.split(' ')[0]}</h1>
      <p className="mt-1 text-sm text-neutral-500">Resumen del equipo de Arkava.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/empleados" className="rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-marca-pastel">
          <p className="text-sm text-neutral-500">Empleados activos</p>
          <p className="mt-2 text-3xl font-semibold text-marca">{activos.length}</p>
        </Link>
        {TIPOS_PAGO.map((tipo) => (
          <Link
            key={tipo}
            href={`/empleados?tipo=${tipo}`}
            className="rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-marca-pastel"
          >
            <p className="text-sm text-neutral-500">{ETIQUETAS[tipo]}</p>
            <p className="mt-2 text-3xl font-semibold text-tinta">{activos.filter((e) => e.tipo_pago === tipo).length}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
