import type { Metadata } from 'next';
import Link from 'next/link';
import type { ResumenDia } from '@/lib/asistencia/tablero';
import { mesVecino } from '@/lib/asistencia/tablero';
import { datosTablero } from '@/lib/db/tablero';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';

export const metadata: Metadata = { title: 'Tablero — Admin Arkava' };

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const nombreMes = (mes: string) => `${MESES[Number(mes.slice(5)) - 1]} ${mes.slice(0, 4)}`;
const pct = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`);

const Indicador = ({ etiqueta, valor, detalle, href }: { etiqueta: string; valor: string; detalle?: string; href?: string }) => {
  const contenido = (
    <>
      <p className="text-sm text-neutral-500">{etiqueta}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-tinta sm:text-2xl">{valor}</p>
      {detalle ? <p className="mt-1 text-xs text-neutral-500">{detalle}</p> : null}
    </>
  );
  const clase = 'min-w-0 rounded-2xl border border-neutral-200 bg-white p-3 sm:p-4';
  return href ? (
    <Link href={href} className={`${clase} transition hover:border-marca-pastel`}>
      {contenido}
    </Link>
  ) : (
    <div className={clase}>{contenido}</div>
  );
};

/** Puntualidad de cada día del mes: una columna por día laboral, de 0 a 100 %. */
const GraficaPuntualidad = ({ dias }: { dias: ResumenDia[] }) => {
  const ALTO = 160;
  return (
    <figure>
      <div className="relative flex" style={{ height: ALTO + 24 }}>
        {/* Eje: 0, 50 y 100 %, con líneas finas. */}
        <div className="relative w-10 shrink-0 text-right text-[11px] text-neutral-400" aria-hidden>
          {[100, 50, 0].map((v) => (
            <span key={v} className="absolute right-2 -translate-y-1/2" style={{ top: ALTO - (v / 100) * ALTO }}>
              {v}%
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {[100, 50, 0].map((v) => (
            <div key={v} className="absolute inset-x-0 border-t border-neutral-100" style={{ top: ALTO - (v / 100) * ALTO }} aria-hidden />
          ))}
          <ol className="absolute inset-x-0 top-0 flex items-end gap-[2px]" style={{ height: ALTO }}>
            {dias.map((d) => {
              const dia = Number(d.fecha.slice(8));
              const texto =
                d.puntualidad === null
                  ? `${formatoFecha(d.fecha)}: ${d.laborable ? 'sin llegadas' : 'domingo o festivo'}`
                  : `${formatoFecha(d.fecha)}: ${pct(d.puntualidad)} a tiempo (${d.aTiempo} de ${d.aTiempo + d.tardes})${d.ausentes ? `, ${d.ausentes} ausentes` : ''}`;
              return (
                <li key={d.fecha} className="group relative flex h-full flex-1 items-end justify-center" tabIndex={0} aria-label={texto}>
                  {d.puntualidad === null ? (
                    <span className={`mb-0 h-1 w-full max-w-6 rounded-full ${d.laborable ? 'bg-neutral-200' : 'bg-neutral-100'}`} />
                  ) : (
                    <span className="w-full max-w-6 rounded-t bg-marca transition group-hover:bg-marca-claro" style={{ height: Math.max(2, (d.puntualidad / 100) * ALTO) }} />
                  )}
                  <span className="pointer-events-none absolute bottom-full z-10 mb-1 hidden w-max max-w-52 rounded-lg bg-tinta px-2 py-1 text-xs text-white shadow group-hover:block group-focus:block">
                    {texto}
                  </span>
                  {dia === 1 || dia % 5 === 0 ? (
                    <span className="absolute top-full mt-1 text-[11px] text-neutral-400" aria-hidden>
                      {dia}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-neutral-500">% de llegadas a tiempo de cada día laboral. Las marcas grises son domingos, festivos o días sin llegadas. Pasa el mouse sobre un día para ver el detalle.</figcaption>
    </figure>
  );
};

export default async function Tablero({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await requireAdmin();
  const hoy = hoyBogota();
  const actual = hoy.slice(0, 7);
  const { mes: pedido } = await searchParams;
  const mes = pedido && /^\d{4}-(0[1-9]|1[0-2])$/.test(pedido) && pedido <= actual ? pedido : actual;
  const d = await datosTablero(mes, hoy);
  const a = d.asistencia;
  const conDatos = a.porDia.filter((x) => x.conEntrada > 0 || x.ausentes > 0);

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-tinta">Tablero</h1>
          <p className="mt-1 text-sm text-neutral-500">Cómo va la asistencia, el destajo y los puntos. Los días de hoy en adelante no cuentan.</p>
        </div>
        <nav aria-label="Mes" className="flex items-center gap-2 text-sm">
          <Link href={`/tablero?mes=${mesVecino(mes, -1)}`} className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">←</Link>
          <span className="min-w-36 text-center font-medium capitalize text-tinta">{nombreMes(mes)}</span>
          {mes < actual ? (
            <Link href={`/tablero?mes=${mesVecino(mes, 1)}`} className="rounded-lg border border-neutral-300 px-3 py-1.5 hover:bg-neutral-50">→</Link>
          ) : (
            <span className="rounded-lg border border-neutral-200 px-3 py-1.5 text-neutral-300" aria-hidden>→</span>
          )}
        </nav>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador etiqueta="Asistencia" valor={pct(a.asistencia)} detalle={`${a.trabajados} jornadas · ${a.ausencias} ausencias · ${a.permisos} con permiso`} href="/asistencia/semana" />
        <Indicador etiqueta="Puntualidad" valor={pct(a.puntualidad)} detalle={`${a.tardes} llegadas tarde, ${a.muyTarde} después del último corte`} />
        <Indicador etiqueta="Salidas sin marcar" valor={String(a.sinSalida)} detalle={a.enRevision ? `${a.enRevision} ${a.enRevision === 1 ? 'día' : 'días'} en revisión` : 'Ningún día en revisión'} href="/asistencia" />
        <Indicador etiqueta="Llamados emitidos" valor={String(d.llamados)} detalle="Emitidos o firmados en el mes" href="/llamados" />
        <Indicador etiqueta="Pasivo de puntos" valor={formatoCOP(d.pasivo)} detalle={`${d.conSaldo} empleados con saldo, si todos canjearan hoy`} href="/puntos" />
        <Indicador
          etiqueta="Última nómina cerrada"
          valor={d.nomina ? formatoCOP(d.nomina.neto) : '—'}
          detalle={d.nomina ? `${formatoFecha(d.nomina.inicio)} al ${formatoFecha(d.nomina.fin)} · ${d.nomina.personas} personas` : 'Aún no hay periodos cerrados'}
          href={d.nomina ? `/nomina/${d.nomina.id}` : '/nomina'}
        />
        <Indicador etiqueta="Empleados en el mes" valor={String(d.empleados)} detalle="Vinculados algún día del mes" href="/empleados" />
        <Indicador etiqueta="Puntuales del mes" valor={String(a.puntuales.length)} detalle="Sin tardanzas, ausencias ni salidas sin marcar" />
      </div>

      <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-tinta">Puntualidad día por día</h2>
        {conDatos.length ? (
          <div className="mt-4">
            <GraficaPuntualidad dias={a.porDia.filter((x) => x.fecha < hoy)} />
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-marca">Ver los datos en tabla</summary>
              <table className="mt-2 w-full max-w-lg text-left">
                <thead className="text-xs uppercase tracking-wide text-neutral-500">
                  <tr>
                    <th className="py-1 font-medium">Día</th>
                    <th className="py-1 text-right font-medium">A tiempo</th>
                    <th className="py-1 text-right font-medium">Tarde</th>
                    <th className="py-1 text-right font-medium">Ausentes</th>
                    <th className="py-1 text-right font-medium">Puntualidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 tabular-nums">
                  {conDatos.map((x) => (
                    <tr key={x.fecha}>
                      <td className="py-1">{formatoFecha(x.fecha)}</td>
                      <td className="py-1 text-right">{x.aTiempo}</td>
                      <td className="py-1 text-right">{x.tardes}</td>
                      <td className="py-1 text-right">{x.ausentes}</td>
                      <td className="py-1 text-right">{pct(x.puntualidad)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </div>
        ) : (
          <p className="mt-2 text-sm text-neutral-500">Sin marcaciones en este mes.</p>
        )}
      </section>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <section className="rounded-2xl border border-neutral-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-tinta">Asistencia por obra</h2>
          <p className="mt-1 text-xs text-neutral-500">La obra es donde marcó cada uno. La puntualidad cuenta solo días laborales.</p>
          {a.porObra.length ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-neutral-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Obra</th>
                    <th className="whitespace-nowrap px-2 py-2 text-right font-medium">Personas</th>
                    <th className="whitespace-nowrap px-2 py-2 text-right font-medium">Jornadas</th>
                    <th className="whitespace-nowrap px-2 py-2 text-right font-medium">Tarde</th>
                    <th className="whitespace-nowrap px-2 py-2 text-right font-medium">Sin salida</th>
                    <th className="whitespace-nowrap py-2 pl-2 text-right font-medium">Puntualidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 tabular-nums">
                  {a.porObra.map((o) => (
                    <tr key={o.obra}>
                      <td className="py-2 pr-3 font-medium text-tinta">{o.obra}</td>
                      <td className="px-2 py-2 text-right">{o.personas}</td>
                      <td className="px-2 py-2 text-right">{o.jornadas}</td>
                      <td className="px-2 py-2 text-right">{o.tardes}</td>
                      <td className="px-2 py-2 text-right">{o.sinSalida}</td>
                      <td className="whitespace-nowrap py-2 pl-2 text-right">{pct(o.puntualidad)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-2 text-sm text-neutral-500">Sin marcaciones en este mes.</p>
          )}
        </section>

        <section className="rounded-2xl border border-neutral-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-tinta">Destajo por obra</h2>
          <p className="mt-1 text-xs text-neutral-500">Desde el inicio de cada obra activa: lo medido (a su valor) contra la meta × el valor de cada actividad.</p>
          {d.destajo.length ? (
            <ul className="mt-3 flex flex-col gap-4">
              {d.destajo.map((o) => (
                <li key={o.proyecto_id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <Link href={`/proyectos/${o.proyecto_id}`} className="font-medium text-tinta hover:text-marca">{o.obra}</Link>
                    <span className="tabular-nums text-neutral-700">
                      {formatoCOP(o.medido)} <span className="text-neutral-400">de {o.presupuesto ? formatoCOP(o.presupuesto) : 'sin presupuesto'}</span>
                    </span>
                  </div>
                  {o.presupuesto ? (
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-suave" role="img" aria-label={`${pct(o.ejecutado)} del presupuesto de destajo`}>
                      <div className="h-full rounded-full bg-marca" style={{ width: `${Math.min(100, o.ejecutado ?? 0)}%` }} />
                    </div>
                  ) : null}
                  <p className="mt-1 text-xs text-neutral-500">
                    {o.presupuesto ? `${pct(o.ejecutado)} ejecutado` : 'Agrega meta y valor a sus actividades para ver el avance'}
                    {o.porMedir ? ` · ${o.porMedir} ${o.porMedir === 1 ? 'avance' : 'avances'} por medir` : ''}
                    {o.sinPresupuesto && o.presupuesto ? ` · ${o.sinPresupuesto} ${o.sinPresupuesto === 1 ? 'actividad' : 'actividades'} sin meta o valor` : ''}
                    {o.ejecutado !== null && o.ejecutado > 100 ? ' · pasó la meta' : ''}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-neutral-500">No hay obras activas con actividades.</p>
          )}
        </section>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <section className="rounded-2xl border border-neutral-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-tinta">Para hablar con ellos</h2>
          <p className="mt-1 text-xs text-neutral-500">Tardanzas, ausencias y salidas sin marcar del mes, de más a menos.</p>
          {a.aAtender.length ? (
            <table className="mt-3 w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="py-2 font-medium">Empleado</th>
                  <th className="whitespace-nowrap px-2 py-2 text-right font-medium">Tarde</th>
                  <th className="whitespace-nowrap px-2 py-2 text-right font-medium">Ausencias</th>
                  <th className="whitespace-nowrap px-2 py-2 text-right font-medium">Sin salida</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 tabular-nums">
                {a.aAtender.slice(0, 10).map((p) => (
                  <tr key={p.empleado_id}>
                    <td className="py-2 pr-2">
                      <Link href={`/empleados/${p.empleado_id}`} className="font-medium text-marca hover:underline">{p.nombre}</Link>
                    </td>
                    <td className="py-2 text-right">{p.tardes || ''}</td>
                    <td className="py-2 text-right">{p.ausencias || ''}</td>
                    <td className="py-2 text-right">{p.sinSalida || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-2 text-sm text-neutral-500">Nadie con tardanzas, ausencias ni salidas sin marcar.</p>
          )}
          {a.aAtender.length > 10 ? <p className="mt-2 text-xs text-neutral-500">Y {a.aAtender.length - 10} más en el tablero de la semana.</p> : null}
        </section>

        <section className="rounded-2xl border border-neutral-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-tinta">Puntuales del mes</h2>
          <p className="mt-1 text-xs text-neutral-500">Trabajaron sin tardanzas, ausencias ni salidas sin marcar. Buen momento para reconocerlos.</p>
          {a.puntuales.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {a.puntuales.slice(0, 15).map((p) => (
                <li key={p.empleado_id}>
                  <Link href={`/empleados/${p.empleado_id}`} className="inline-block rounded-full border border-neutral-200 px-3 py-1 text-sm text-tinta hover:border-marca-pastel hover:text-marca">
                    {p.nombre} <span className="text-xs text-neutral-400">{p.trabajados} días</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-neutral-500">Nadie todavía este mes.</p>
          )}
          {a.puntuales.length > 15 ? <p className="mt-2 text-xs text-neutral-500">Y {a.puntuales.length - 15} más.</p> : null}
        </section>
      </div>
    </div>
  );
}
