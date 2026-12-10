import { requireAdmin } from '@/lib/guardias';

export default async function InicioAdmin() {
  const admin = await requireAdmin();
  return <h1 className="text-xl font-semibold text-neutral-900">Hola, {admin.nombre}</h1>;
}
