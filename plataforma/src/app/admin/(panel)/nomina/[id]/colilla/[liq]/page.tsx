import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { conceptosManuales, obtenerColilla, obtenerPeriodo, type LineaColilla } from '@/lib/db/nomina';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ETIQUETAS } from '@/lib/empleados/tipos';
import { aprobar, borrarLinea, desaprobar } from '../../../acciones';
import { BotonAccion, FormLinea } from '../../../formularios';

export const metadata: Metadata = { title: 'Colilla — Admin Arkava' };
// Agregar o quitar una línea recalcula la colilla.
export const maxDuration = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cantidad = (n: number) => (Number.isInteger(n) ? String(n) : n.toLocaleString('es-CO', { maximumFractionDigits: 3 }));

const Tabla = ({ lineas, editable, liq, ruta }: { lineas: LineaColilla[]; editable: boolean; liq: string; ruta: string }) => (
  <table className="w-full text-left text-sm">
    <thead className="text-xs uppercase tracking-wide text-neutral-500">
      <tr>
        <th className="py-2 pr-3 font-medium">Concepto</th>
        <th className="py-2 pr-3 font-medium">Detalle</th>
        <th className="py-2 pr-3 font-medium">Und</th>
        <th className="py-2 pr-3 text-right font-medium">Cantidad</th>
        <th className="py-2 pr-3 text-right font-medium">V/U</th>
        <th className="py-2 text-right font-medium">Total</th>
        <th className="py-2" />
      </tr>
    </thead>
    <tbody className="divide-y divide-neutral-100">
      {lineas.map((l) => (
        <tr key={l.id}>
          <td className="py-2 pr-3">{l.nombre_concepto} {l.origen === 'manual' ? <Etiqueta>Manual</Etiqueta> : null}</td>
          <td className="py-2 pr-3 text-neutral-700">{l.detalle}</td>
          <td className="py-2 pr-3 text-neutral-500">{l.unidad}</td>
          <td className="py-2 pr-3 text-right tabular-nums">{cantidad(l.cantidad)}</td>
          <td className="py-2 pr-3 text-right tabular-nums">{formatoCOP(l.valor_unitario)}</td>
          <td className="py-2 text-right font-medium tabular-nums">{formatoCOP(l.total)}</td>
          <td className="py-2 pl-2 text-right">
            {editable && l.origen === 'manual' ? (
              <BotonAccion accion={borrarLinea.bind(null, l.id, liq, ruta)} className="accion accion-eliminar text-xs" pendiente="Quitando…">
                Quitar
              </BotonAccion>
            ) : null}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);

export default async function ColillaPage({ params }: { params: Promise<{ id: string; liq: string }> }) {
  await requireAdmin();
  const { id, liq } = await params;
  if (!UUID.test(id) || !UUID.test(liq)) notFound();
  const [c, periodo, conceptos] = await Promise.all([obtenerColilla(liq), obtenerPeriodo(id), conceptosManuales()]);
  if (!c || !periodo || c.periodo_id !== id) notFound();
  const ruta = `/admin/nomina/${id}/colilla/${liq}`;
  const editable = c.estado === 'borrador' && periodo.estado === 'abierto';
  const devengos = c.lineas.filter((l) => l.clase === 'devengo');
  const deducciones = c.lineas.filter((l) => l.clase === 'deduccion');
  return (
    <div className="max-w-5xl">
      <Link href={`/nomina/${id}`} className="text-sm text-neutral-500 hover:text-marca">← {formatoFecha(periodo.inicio)} al {formatoFecha(periodo.fin)}</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-tinta">{c.empleado}</h1>
        <Etiqueta color={c.estado === 'borrador' ? 'ambar' : 'verde'}>{c.estado === 'borrador' ? 'Borrador' : c.estado === 'aprobada' ? 'Aprobada' : 'Cerrada'}</Etiqueta>
      </div>
      <p className="mt-1 text-sm text-neutral-500">
        C.C. {c.documento} · {ETIQUETAS[c.tipo_pago]} · {c.tipo_contrato ? ETIQUETAS[c.tipo_contrato] : 'Sin contrato vigente'}
        {c.cargo ? ` · ${c.cargo}` : ''} · <Link href={`/empleados/${c.empleado_id}`} className="text-marca underline">Ficha</Link> ·{' '}
        <a href={`/nomina/${id}/colillas?liq=${liq}`} target="_blank" rel="noreferrer" className="text-marca underline">{c.estado === 'cerrada' ? 'PDF' : 'Vista previa PDF'}</a>
      </p>

      {c.avisos.length ? (
        <ul className="mt-4 list-disc space-y-1 rounded-xl border border-atencion-borde bg-atencion-fondo py-3 pl-8 pr-4 text-sm text-atencion-tinta">
          {c.avisos.map((a) => <li key={a}>{a}</li>)}
        </ul>
      ) : null}

      <div className="mt-5 flex flex-col gap-5">
        <Seccion titulo="Devengos" accion={<span className="text-sm font-semibold tabular-nums">{formatoCOP(c.devengado)}</span>}>
          {devengos.length ? <Tabla lineas={devengos} editable={editable} liq={liq} ruta={ruta} /> : <p className="text-sm text-neutral-500">Sin devengos.</p>}
        </Seccion>
        <Seccion titulo="Deducciones" accion={<span className="text-sm font-semibold tabular-nums">{formatoCOP(c.deducciones)}</span>}>
          {deducciones.length ? <Tabla lineas={deducciones} editable={editable} liq={liq} ruta={ruta} /> : <p className="text-sm text-neutral-500">Sin deducciones.</p>}
        </Seccion>
        <div className="flex items-center justify-between rounded-2xl border-2 border-marca bg-white px-5 py-4">
          <p className="text-base font-semibold text-tinta">A pagar</p>
          <p className={`text-2xl font-bold tabular-nums ${c.neto < 0 ? 'text-alerta-tinta' : 'text-marca'}`}>{formatoCOP(c.neto)}</p>
        </div>

        {editable ? (
          <Seccion titulo="Agregar línea" descripcion="Horas extra, bonos, descuentos y lo que no se calcula solo. Las líneas manuales no las cambia el recálculo; los préstamos se ajustan a lo que quede del neto.">
            <FormLinea liq={liq} ruta={ruta} conceptos={conceptos} />
          </Seccion>
        ) : null}

        {periodo.estado === 'abierto' ? (
          <div className="flex gap-3">
            {c.estado === 'borrador' ? (
              <BotonAccion accion={aprobar.bind(null, liq, ruta)} className="rounded-lg bg-marca px-5 py-2.5 text-sm font-semibold text-white hover:bg-marca-claro disabled:opacity-60" pendiente="Aprobando…">
                Aprobar colilla
              </BotonAccion>
            ) : (
              <BotonAccion accion={desaprobar.bind(null, liq, ruta)} className="rounded-lg border border-neutral-300 bg-white px-5 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60" pendiente="Devolviendo…">
                Devolver a borrador
              </BotonAccion>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
