import type { Metadata } from 'next';
import Link from 'next/link';
import { BotonPrimario, Etiqueta, Seccion } from '@/components/panel/ui';
import { listarFestivos } from '@/lib/db/proyectos';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { generar, quitar } from './acciones';
import { FormularioFestivo } from './formulario';

export const metadata: Metadata = { title: 'Festivos — Admin Arkava' };

export default async function Festivos({ searchParams }: { searchParams: Promise<{ anio?: string }> }) {
  await requireAdmin();
  const actual = Number(hoyBogota().slice(0, 4));
  const pedido = Number((await searchParams).anio);
  const anio = Number.isInteger(pedido) && pedido >= actual - 1 && pedido <= actual + 2 ? pedido : actual;
  const festivos = await listarFestivos(anio);

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold text-tinta">Festivos</h1>
      <p className="mt-1 text-sm text-neutral-500">Se tratan como el domingo: trabajar suma puntos, no trabajar nunca resta.</p>
      <nav className="mb-6 mt-4 flex gap-2">
        {[actual - 1, actual, actual + 1, actual + 2].map((a) => (
          <Link
            key={a}
            href={`/festivos?anio=${a}`}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${a === anio ? 'bg-marca text-white' : 'border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'}`}
          >
            {a}
          </Link>
        ))}
      </nav>
      <div className="flex flex-col gap-5">
        <Seccion
          titulo={`Festivos de ${anio} (${festivos.length})`}
          accion={
            <form action={generar.bind(null, anio)}>
              <BotonPrimario pendiente="Generando…">{festivos.length ? 'Completar con los oficiales' : `Generar festivos de ${anio}`}</BotonPrimario>
            </form>
          }
        >
          {festivos.length === 0 ? (
            <p className="text-sm text-neutral-500">Sin festivos cargados. Genera los oficiales de Colombia con el botón.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
              {festivos.map((f) => (
                <li key={f.fecha} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span>
                    <span className="inline-block w-28 tabular-nums text-neutral-600">{formatoFecha(f.fecha)}</span>
                    <strong className="font-medium">{f.nombre}</strong> {f.origen === 'manual' ? <Etiqueta color="ambar">Manual</Etiqueta> : null}
                  </span>
                  <form action={quitar.bind(null, f.fecha)}>
                    <button type="submit" className="text-xs text-red-700 underline">Quitar</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
        <Seccion titulo="Agregar festivo manual" descripcion="Para días que no estén en la lista oficial (ej. un día cívico decretado).">
          <FormularioFestivo />
        </Seccion>
      </div>
    </div>
  );
}
