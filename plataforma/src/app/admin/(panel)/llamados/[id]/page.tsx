import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { obtenerLlamado } from '@/lib/db/llamados';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ETIQUETA_MOTIVO } from '@/lib/llamados/memorando';
import { FormAnular, FormEditar, FormEmitir, FormFirmar } from '../formularios';

export const metadata: Metadata = { title: 'Llamado de atención — Admin Arkava' };

const COLOR = { pendiente: 'ambar', emitido: 'marca', firmado: 'verde', anulado: 'gris' } as const;
const ESTADO = { pendiente: 'Pendiente', emitido: 'Emitido', firmado: 'Firmado', anulado: 'Anulado' } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fechaHora = (iso: string | null) => (iso ? formatoFecha(hoyBogota(new Date(iso))) : '');

export default async function Llamado({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const l = await obtenerLlamado(id);
  if (!l) notFound();
  return (
    <div className="max-w-3xl">
      <Link href="/llamados" className="text-sm text-neutral-500 hover:text-marca">← Llamados</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-tinta">{ETIQUETA_MOTIVO[l.motivo]}</h1>
        <Etiqueta color={COLOR[l.estado]}>{ESTADO[l.estado]}</Etiqueta>
        {l.origen === 'admin' ? <Etiqueta>Manual</Etiqueta> : <Etiqueta>Propuesto por el sistema</Etiqueta>}
      </div>
      <p className="mt-1 text-sm text-neutral-500">
        <Link href={`/empleados/${l.empleado_id}`} className="text-marca hover:underline">{l.empleado}</Link> · C.C. {l.documento} · hecho del {formatoFecha(l.fecha)}
      </p>

      {l.hecho_corregido && (l.estado === 'emitido' || l.estado === 'firmado') ? (
        <p className="mt-4 rounded-xl bg-alerta-fondo px-4 py-3 text-sm text-alerta-tinta">
          <strong>El hecho se corrigió después de emitir.</strong> El día cambió (por ejemplo, se aprobó una marcación o se registró un permiso) y el
          sistema ya no propondría este llamado. {l.estado === 'emitido' ? 'Si corresponde, anúlalo abajo.' : 'Ya estaba firmado: decide si se informa al empleado.'}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-5">
        <Seccion titulo="Qué pasó" descripcion={l.estado === 'pendiente' ? 'Es el texto que dirá el memorando. Corrígelo si hace falta antes de emitir.' : undefined}>
          {l.estado === 'pendiente' ? <FormEditar id={l.id} descripcion={l.descripcion} /> : <p className="whitespace-pre-line text-sm text-neutral-700">{l.descripcion}</p>}
          <ul className="mt-3 space-y-1 text-xs text-neutral-500">
            {l.emitido_en ? <li>Emitido el {fechaHora(l.emitido_en)}</li> : null}
            {l.firmado_en ? <li>Firmado el {fechaHora(l.firmado_en)}</li> : null}
            {l.anulado_en ? <li>Anulado el {fechaHora(l.anulado_en)}: {l.motivo_anulacion}</li> : null}
          </ul>
          {l.documento_path || l.firma_path ? (
            <div className="mt-4 flex flex-wrap gap-4">
              {l.documento_path ? <a href={`/llamados/${l.id}/documento?tipo=memorando`} target="_blank" rel="noreferrer" className="text-sm font-medium text-marca underline">Ver memorando (PDF) →</a> : null}
              {l.firma_path ? <a href={`/llamados/${l.id}/documento?tipo=firma`} target="_blank" rel="noreferrer" className="text-sm font-medium text-marca underline">Ver firmado →</a> : null}
            </div>
          ) : null}
        </Seccion>

        {l.estado === 'pendiente' ? (
          <Seccion titulo="Emitir" descripcion="Genera el memorando en PDF con los datos del empleado y la descripción de arriba.">
            <FormEmitir id={l.id} />
          </Seccion>
        ) : null}
        {l.estado === 'emitido' ? (
          <Seccion titulo="Firmado" descripcion="Imprime el memorando (enlace de arriba), hazlo firmar y márcalo aquí.">
            <FormFirmar id={l.id} />
          </Seccion>
        ) : null}
        {l.estado === 'pendiente' || l.estado === 'emitido' ? (
          <Seccion titulo="Anular" descripcion="Si estaba justificado o fue un error. Queda en el historial con el motivo.">
            <FormAnular id={l.id} />
          </Seccion>
        ) : null}
      </div>
    </div>
  );
}
