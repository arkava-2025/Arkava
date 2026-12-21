import { Logo } from '@/components/marca';
import { equipoDeHoy } from '@/lib/db/marcaciones';
import { hoyBogota } from '@/lib/fechas';
import { requireDispositivo } from '@/lib/guardias';
import { versiculoDelDia } from '@/lib/versiculos';
import { Tablet } from './tablet';

export const dynamic = 'force-dynamic';

export default async function InicioTablet() {
  const tablet = await requireDispositivo();
  if (!tablet.proyecto_id) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-white p-6 text-center">
        <Logo className="h-14 w-auto" prioridad />
        <p className="text-sm uppercase tracking-[0.2em] text-neutral-500">{tablet.nombre}</p>
        <h1 className="text-2xl font-semibold text-tinta">Esta tablet no tiene obra asignada</h1>
        <p className="text-neutral-600">Pide a administración que la asigne a una obra.</p>
      </main>
    );
  }
  const fecha = hoyBogota();
  const equipo = await equipoDeHoy(tablet.proyecto_id, fecha);
  return (
    <Tablet
      obra={tablet.proyecto_nombre ?? 'Obra'}
      proyectoId={tablet.proyecto_id}
      tablet={tablet.nombre}
      fecha={fecha}
      equipoInicial={equipo}
      versiculo={versiculoDelDia(fecha)}
    />
  );
}
