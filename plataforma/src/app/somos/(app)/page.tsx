import { requireEmpleado } from '@/lib/guardias';

export default async function InicioSomos() {
  const empleado = await requireEmpleado();
  return <h1 className="text-xl font-semibold text-neutral-900">Hola, {empleado.nombres}</h1>;
}
