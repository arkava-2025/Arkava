import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { leerParametro } from '@/lib/db/cierre';
import { listarEmpleados } from '@/lib/db/empleados';
import { contarPorEstado, ESTADOS_LLAMADO, listarLlamados, type EstadoLlamado } from '@/lib/db/llamados';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ETIQUETA_MOTIVO } from '@/lib/llamados/memorando';
import { FormFirmante, FormNuevoLlamado } from './formularios';

export const metadata: Metadata = { title: 'Llamados de atención — Admin Arkava' };

const TITULO: Record<EstadoLlamado, string> = { pendiente: 'Pendientes', emitido: 'Emitidos', firmado: 'Firmados', anulado: 'Anulados' };

export default async function Llamados({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  await requireAdmin();
  const { estado: crudo } = await searchParams;
  const estado = ESTADOS_LLAMADO.find((e) => e === crudo) ?? 'pendiente';
  const [llamados, cuentas, empleados, firmante] = await Promise.all([
    listarLlamados(estado),
    contarPorEstado(),
    listarEmpleados(),
    leerParametro<string>('firmante_memorando'),
  ]);
  const opciones = empleados.filter((e) => e.estado === 'activo').map((e) => [e.id, `${e.nombres} ${e.apellidos}`] as [string, string]);
  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold text-tinta">Llamados de atención</h1>
      <p className="mt-1 text-sm text-neutral-500">
        El sistema propone llamados al cerrar cada día y al medir avances. Revisa cada uno: emítelo como memorando o anúlalo si estaba justificado.
      </p>

      <nav aria-label="Estado" className="mt-5 flex flex-wrap gap-2">
        {ESTADOS_LLAMADO.map((e) => (
          <Link
            key={e}
            href={e === 'pendiente' ? '/llamados' : `/llamados?estado=${e}`}
            aria-current={e === estado ? 'page' : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${e === estado ? 'bg-marca text-white' : 'border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'}`}
          >
            {TITULO[e]} ({cuentas[e]})
          </Link>
        ))}
      </nav>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        {llamados.length === 0 ? (
          <p className="px-5 py-6 text-sm text-neutral-500">No hay llamados {TITULO[estado].toLowerCase()}.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Fecha</th>
                <th className="px-4 py-3 font-medium">Empleado</th>
                <th className="px-4 py-3 font-medium">Motivo</th>
                <th className="px-4 py-3 font-medium">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {llamados.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatoFecha(l.fecha)}</td>
                  <td className="px-4 py-3">
                    <Link href={`/llamados/${l.id}`} className="font-medium text-marca hover:underline">{l.empleado}</Link>
                  </td>
                  <td className="px-4 py-3">
                    {ETIQUETA_MOTIVO[l.motivo]} {l.origen === 'admin' ? <Etiqueta>Manual</Etiqueta> : null}{' '}
                    {l.hecho_corregido && (l.estado === 'emitido' || l.estado === 'firmado') ? <Etiqueta color="rojo">Hecho corregido</Etiqueta> : null}
                  </td>
                  <td className="px-4 py-3 text-neutral-600">{l.descripcion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-5">
        <Seccion titulo="Nuevo llamado" descripcion="Para hechos que el sistema no detecta solo.">
          <FormNuevoLlamado empleados={opciones} hoy={hoyBogota()} />
        </Seccion>
        <Seccion titulo="Firma de los memorandos" descripcion="Aparece en el PDF, sobre la línea de firma de administración.">
          <FormFirmante actual={typeof firmante === 'string' ? firmante : ''} />
        </Seccion>
      </div>
    </div>
  );
}
