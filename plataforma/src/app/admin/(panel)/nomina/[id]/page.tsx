import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { colillasDelPeriodo, liquidacionesDe, obtenerPeriodo } from '@/lib/db/nomina';
import { agruparPagos } from '@/lib/nomina/pagos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ETIQUETAS } from '@/lib/empleados/tipos';
import { ESTADO_PERIODO } from '@/lib/nomina/etiquetas';
import { pagado } from '../acciones';
import { AccionesPeriodo, BotonAccion, FormCerrar } from '../formularios';

export const metadata: Metadata = { title: 'Liquidación — Admin Arkava' };
export const maxDuration = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ESTADO_COLILLA = { borrador: { t: 'Borrador', c: 'ambar' }, aprobada: { t: 'Aprobada', c: 'verde' }, cerrada: { t: 'Cerrada', c: 'gris' } } as const;

export default async function Periodo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tipo?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { tipo } = await searchParams;
  if (!UUID.test(id)) notFound();
  const periodo = await obtenerPeriodo(id);
  if (!periodo) notFound();
  const todas = await liquidacionesDe(id);
  const lista = tipo ? todas.filter((l) => l.tipo_pago === tipo) : todas;
  const aprobadas = todas.filter((l) => l.estado !== 'borrador').length;
  const conAvisos = todas.filter((l) => l.avisos.length).length;
  const cerrado = periodo.estado === 'cerrado' || periodo.estado === 'pagado';
  const pagos = cerrado
    ? agruparPagos((await colillasDelPeriodo(id)).map((c) => ({ documento: c.empleado.documento, nombre: c.empleado.nombre, banco: c.cuenta?.banco ?? null, tipo_cuenta: c.cuenta?.tipo_cuenta ?? null, numero: c.cuenta?.numero ?? null, neto: c.neto })))
    : null;
  return (
    <div className="max-w-6xl">
      <Link href="/nomina" className="text-sm text-neutral-500 hover:text-marca">← Nómina</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-tinta">{formatoFecha(periodo.inicio)} al {formatoFecha(periodo.fin)}</h1>
        <Etiqueta color={ESTADO_PERIODO[periodo.estado].color}>{ESTADO_PERIODO[periodo.estado].texto}</Etiqueta>
      </div>
      <p className="mt-1 text-sm text-neutral-500">
        {todas.length} colillas · {aprobadas} aprobadas · {conAvisos} con avisos · <Link href={`/nomina/${id}/caspete`} className="text-marca underline">Caspete</Link> · <Link href={`/nomina/${id}/paralelo`} className="text-marca underline">Comparar con el Excel</Link>
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[['Devengado', periodo.devengado], ['Deducciones', periodo.deducciones], ['Neto a pagar', periodo.neto]].map(([t, v]) => (
          <div key={t as string} className="rounded-2xl border border-neutral-200 bg-white p-4">
            <p className="text-sm text-neutral-500">{t}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${t === 'Neto a pagar' ? 'text-marca' : 'text-tinta'}`}>{formatoCOP(v as number)}</p>
          </div>
        ))}
      </div>

      {periodo.estado === 'abierto' ? <div className="mt-4"><AccionesPeriodo periodoId={id} /></div> : null}

      {pagos ? (
        <div className="mt-5">
          <Seccion
            titulo="Pagos y colillas"
            descripcion="Los archivos llevan números de cuenta: se generan al descargarlos y no se guardan. Formatos provisionales hasta recibir las plantillas de Bancolombia y Nequi."
            accion={periodo.estado === 'cerrado' ? <BotonAccion accion={pagado.bind(null, id)} className="rounded-lg bg-marca px-4 py-2 text-sm font-semibold text-white hover:bg-marca-claro disabled:opacity-60" pendiente="Guardando…">Marcar pagado</BotonAccion> : <Etiqueta color="verde">Pagado</Etiqueta>}
          >
            <ul className="divide-y divide-neutral-100 text-sm">
              {([['bancolombia', 'Bancolombia (pagos masivos)', pagos.bancolombia.length, pagos.totales.bancolombia], ['nequi', 'Nequi', pagos.nequi.length, pagos.totales.nequi], ['otros', 'Otro banco o sin cuenta (a mano)', pagos.otros.length, pagos.totales.otros]] as const).map(([tipo, texto, n, total]) => (
                <li key={tipo} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{texto} · {n} {n === 1 ? 'persona' : 'personas'}</span>
                  <span className="flex items-center gap-4">
                    <span className="font-medium tabular-nums">{formatoCOP(total)}</span>
                    {n ? <a href={`/nomina/${id}/pagos/${tipo}`} className="text-marca underline">Descargar</a> : <span className="text-neutral-400">—</span>}
                  </span>
                </li>
              ))}
            </ul>
            {pagos.enCero ? <p className="mt-2 text-xs text-neutral-500">{pagos.enCero} {pagos.enCero === 1 ? 'colilla queda' : 'colillas quedan'} en $0: no se pagan.</p> : null}
            <a href={`/nomina/${id}/colillas`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-medium text-marca underline">Todas las colillas en PDF (para imprimir y firmar) →</a>
          </Seccion>
        </div>
      ) : null}

      <nav className="mt-5 flex flex-wrap gap-2 text-sm">
        {[['', 'Todos'], ['dia', 'Por día'], ['destajo', 'Destajo'], ['mixto', 'Mixto']].map(([v, t]) => (
          <Link key={v} href={v ? `/nomina/${id}?tipo=${v}` : `/nomina/${id}`} className={`rounded-lg px-3 py-1.5 ${(tipo ?? '') === v ? 'bg-marca text-white' : 'border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'}`}>{t}</Link>
        ))}
      </nav>

      <div className="mt-3 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        {lista.length === 0 ? (
          <p className="px-5 py-6 text-sm text-neutral-500">No hay colillas. Si es un periodo nuevo, pulsa &quot;Recalcular borradores&quot;.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Empleado</th>
                <th className="px-4 py-3 font-medium">Pago</th>
                <th className="px-4 py-3 text-right font-medium">Días</th>
                <th className="px-4 py-3 text-right font-medium">Destajo</th>
                <th className="px-4 py-3 text-right font-medium">Devengado</th>
                <th className="px-4 py-3 text-right font-medium">Deducciones</th>
                <th className="px-4 py-3 text-right font-medium">Neto</th>
                <th className="px-4 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {lista.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5">
                    <Link href={`/nomina/${id}/colilla/${l.id}`} className="font-medium text-marca hover:underline">{l.empleado}</Link>
                    {l.avisos.length ? <span className="ml-2 text-xs text-atencion-tinta">{l.avisos.length} {l.avisos.length === 1 ? 'aviso' : 'avisos'}</span> : null}
                  </td>
                  <td className="px-4 py-2.5 text-neutral-600">{ETIQUETAS[l.tipo_pago]}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{l.dias || '—'}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{l.destajo ? formatoCOP(l.destajo) : '—'}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatoCOP(l.devengado)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatoCOP(l.deducciones)}</td>
                  <td className={`px-4 py-2.5 text-right font-medium tabular-nums ${l.neto < 0 ? 'text-alerta-tinta' : ''}`}>{formatoCOP(l.neto)}</td>
                  <td className="px-4 py-2.5"><Etiqueta color={ESTADO_COLILLA[l.estado].c}>{ESTADO_COLILLA[l.estado].t}</Etiqueta></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {periodo.estado === 'abierto' && todas.length ? (
        <div className="mt-6">
          <Seccion titulo="Cerrar el periodo" descripcion="Cuando todas las colillas estén aprobadas.">
            <FormCerrar periodoId={id} listas={aprobadas} total={todas.length} />
          </Seccion>
        </div>
      ) : null}
    </div>
  );
}
