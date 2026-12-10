import { requireDispositivo } from '@/lib/guardias';

export default async function InicioTablet() {
  const tablet = await requireDispositivo();
  return (
    <div className="text-center">
      <p className="text-sm uppercase tracking-[0.3em] text-neutral-500">Arkava · Obra</p>
      <h1 className="mt-3 text-2xl font-semibold text-neutral-900">Tablet emparejada: {tablet.nombre}</h1>
      <p className="mt-1 text-neutral-600">{tablet.proyecto_nombre ?? 'Sin proyecto asignado'}</p>
    </div>
  );
}
