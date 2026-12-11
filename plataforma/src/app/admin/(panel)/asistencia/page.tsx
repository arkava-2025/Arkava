import type { Metadata } from 'next';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { armarJornadas } from '@/lib/asistencia/jornadas';
import { ETIQUETA_LLEGADA, horaBogota } from '@/lib/asistencia/llegada';
import { marcacionesDelDia, marcacionesEnRevision, sinMarcar, urlsFirmadas, type MarcacionAdmin } from '@/lib/db/asistencia';
import { esFechaValida, formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { BotonesRevision, Foto } from './revision';

export const metadata: Metadata = { title: 'Asistencia — Admin Arkava' };

const COLOR_LLEGADA = { a_tiempo_con_puntos: 'verde', a_tiempo: 'gris', tarde: 'ambar', tarde_grave: 'rojo' } as const;

const Celda = ({ m, urls }: { m: MarcacionAdmin | null; urls: Record<string, string> }) =>
  m ? (
    <span className="inline-flex items-center gap-2">
      <Foto url={m.foto_path ? urls[m.foto_path] : undefined} alt={`${m.nombre} ${m.tipo} ${horaBogota(m.hora)}`} />
      <span className="tabular-nums">{horaBogota(m.hora)}</span>
      {m.estado === 'en_revision' ? (
        <>
          <Etiqueta color="ambar">Sin internet · en revisión</Etiqueta>
          <BotonesRevision id={m.id} />
        </>
      ) : null}
    </span>
  ) : (
    <span className="text-neutral-400">—</span>
  );

export default async function Asistencia({ searchParams }: { searchParams: Promise<{ fecha?: string; revision?: string }> }) {
  await requireAdmin();
  const { fecha: pedida, revision } = await searchParams;
  const hoy = hoyBogota();

  // "Solo en revisión" sin fecha elegida: todas las pendientes, de cualquier día.
  if (revision === '1' && !pedida) {
    const pendientes = await marcacionesEnRevision();
    const urlsPend = await urlsFirmadas('marcaciones', pendientes.map((m) => m.foto_path).filter((p): p is string => Boolean(p)));
    const fechas = [...new Set(pendientes.map((m) => m.fecha))];
    return (
      <div className="max-w-5xl">
        <h1 className="text-2xl font-semibold text-tinta">Marcaciones en revisión</h1>
        <p className="mt-1 text-sm text-neutral-500">Hechas sin internet, de todas las fechas. Revisa la foto y aprueba o rechaza.</p>
        <a href="/asistencia" className="mt-2 inline-block text-sm text-marca underline">Ver la asistencia de hoy</a>
        <div className="mt-5 flex flex-col gap-5">
          {pendientes.length === 0 ? <p className="text-sm text-neutral-500">No hay marcaciones pendientes de revisión.</p> : null}
          {fechas.map((f) => (
            <Seccion key={f} titulo={formatoFecha(f)}>
              <ul className="flex flex-col gap-3 text-sm">
                {pendientes
                  .filter((m) => m.fecha === f)
                  .map((m) => (
                    <li key={m.id} className="flex flex-wrap items-center gap-3">
                      <Foto url={m.foto_path ? urlsPend[m.foto_path] : undefined} alt={`${m.nombre} ${m.tipo}`} />
                      <span className="font-medium">{m.nombre}</span>
                      <span className="text-neutral-500">
                        {m.tipo === 'entrada' ? 'Entrada' : 'Salida'} {horaBogota(m.hora)} · {m.obra}
                      </span>
                      <BotonesRevision id={m.id} />
                    </li>
                  ))}
              </ul>
            </Seccion>
          ))}
        </div>
      </div>
    );
  }

  const fecha = pedida && esFechaValida(pedida) && pedida <= hoy ? pedida : hoy;
  const soloRevision = revision === '1';

  const { marcaciones, obras } = await marcacionesDelDia(fecha);
  const urls = await urlsFirmadas('marcaciones', marcaciones.map((m) => m.foto_path).filter((p): p is string => Boolean(p)));
  const conMarcacion = new Set(marcaciones.filter((m) => m.estado !== 'rechazada').map((m) => m.empleado_id));
  const faltan = await sinMarcar(fecha, conMarcacion);
  const enRevision = marcaciones.filter((m) => m.estado === 'en_revision').length;
  const rechazadas = marcaciones.filter((m) => m.estado === 'rechazada');

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-tinta">Asistencia</h1>
          <p className="mt-1 text-sm text-neutral-500">{formatoFecha(fecha)}</p>
        </div>
        <form className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="fecha" className="sr-only">Fecha</label>
          <input id="fecha" type="date" name="fecha" defaultValue={fecha} max={hoy} className="rounded-lg border border-neutral-300 bg-white px-3 py-2" />
          <label className="flex items-center gap-1">
            <input type="checkbox" name="revision" value="1" defaultChecked={soloRevision} /> Solo en revisión
          </label>
          <button type="submit" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 font-medium hover:bg-neutral-50">Ver</button>
        </form>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-sm text-neutral-500">Marcaron</p>
          <p className="mt-1 text-2xl font-semibold text-marca">{conMarcacion.size}</p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-sm text-neutral-500">En revisión</p>
          <p className={`mt-1 text-2xl font-semibold ${enRevision ? 'text-amber-700' : 'text-tinta'}`}>{enRevision}</p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-sm text-neutral-500">Asignados sin marcar</p>
          <p className={`mt-1 text-2xl font-semibold ${faltan.length ? 'text-red-700' : 'text-tinta'}`}>{faltan.length}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-5">
        {obras.length === 0 ? <p className="text-sm text-neutral-500">Nadie marcó este día.</p> : null}
        {obras.map((obra) => {
          const delaObra = marcaciones.filter((m) => m.proyecto_id === obra.id);
          const jornadas = armarJornadas(delaObra, obra).filter((j) => !soloRevision || j.enRevision);
          if (jornadas.length === 0) return null;
          return (
            <Seccion key={obra.id} titulo={obra.nombre} descripcion={`Entrada ${obra.hora_entrada}`}>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Empleado</th>
                      <th className="py-2 pr-4 font-medium">Entrada</th>
                      <th className="py-2 pr-4 font-medium">Llegada</th>
                      <th className="py-2 pr-4 font-medium">Salida</th>
                      <th className="py-2 text-right font-medium">Horas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {jornadas.map((j) => (
                      <tr key={j.empleado_id}>
                        <td className="py-2 pr-4 font-medium">{j.nombre}</td>
                        <td className="py-2 pr-4"><Celda m={j.entrada} urls={urls} /></td>
                        <td className="py-2 pr-4">{j.llegada ? <Etiqueta color={COLOR_LLEGADA[j.llegada]}>{ETIQUETA_LLEGADA[j.llegada]}</Etiqueta> : null}</td>
                        <td className="py-2 pr-4">{j.sinSalida && fecha < hoy ? <Etiqueta color="rojo">Sin salida</Etiqueta> : <Celda m={j.salida} urls={urls} />}</td>
                        <td className="py-2 text-right tabular-nums">{j.horas ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Seccion>
          );
        })}

        {!soloRevision && faltan.length > 0 ? (
          <Seccion titulo={`Asignados sin marcar (${faltan.length})`} descripcion="Estaban asignados a una obra este día y no tienen marcación válida.">
            <ul className="grid gap-1 text-sm sm:grid-cols-2">
              {faltan.map((f) => (
                <li key={f.empleado_id}>{f.nombre} <span className="text-neutral-500">· {f.obra}</span></li>
              ))}
            </ul>
          </Seccion>
        ) : null}

        {!soloRevision && rechazadas.length > 0 ? (
          <Seccion titulo={`Rechazadas (${rechazadas.length})`}>
            <ul className="flex flex-col gap-2 text-sm">
              {rechazadas.map((m) => (
                <li key={m.id} className="flex items-center gap-3">
                  <Foto url={m.foto_path ? urls[m.foto_path] : undefined} alt={m.nombre} />
                  {m.nombre} · {horaBogota(m.hora)}
                  <BotonesRevision id={m.id} />
                </li>
              ))}
            </ul>
          </Seccion>
        ) : null}
      </div>
    </div>
  );
}
