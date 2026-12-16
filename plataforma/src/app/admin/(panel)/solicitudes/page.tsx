import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta } from '@/components/panel/ui';
import { bandejaSolicitudes, type SolicitudFila } from '@/lib/db/solicitudes';
import { listarPrestamos } from '@/lib/db/prestamos';
import { listarCanjes } from '@/lib/db/canjes';
import { formatoCOP } from '@/lib/dinero';
import { ESTADO_CANJE, ESTADO_PRESTAMO } from '@/lib/nomina/etiquetas';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { ETIQUETA_PERMISO } from '@/lib/reglas/permisos';
import type { TipoPermiso } from '@/lib/reglas/jornada';
import { ETIQUETA_INCAPACIDAD, type TipoIncapacidad } from '@/lib/somos/solicitudes';
import { FormAnular, FormResolver } from './formulario';

export const metadata: Metadata = { title: 'Solicitudes — Admin Arkava' };
// Aprobar un adelanto o un canje recalcula la colilla abierta de la persona.
export const maxDuration = 300;

const ESTADO = { pendiente: 'ambar', aprobada: 'verde', rechazada: 'rojo', cancelada: 'gris' } as const;
const TEXTO = { pendiente: 'Pendiente', aprobada: 'Aprobada', rechazada: 'Rechazada', cancelada: 'Cancelada por el empleado' } as const;

const titulo = (s: SolicitudFila) =>
  s.clase === 'permiso' ? `Permiso · ${ETIQUETA_PERMISO[s.tipo as TipoPermiso]}${s.hora ? ` (${s.hora})` : ''}` : `Incapacidad · ${ETIQUETA_INCAPACIDAD[s.tipo as TipoIncapacidad]}`;

export default async function Solicitudes({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requireAdmin();
  const { ver } = await searchParams;
  const pendientes = ver !== 'resueltas';
  const [lista, prestamos, canjes] = await Promise.all([
    bandejaSolicitudes(pendientes),
    listarPrestamos({ estados: pendientes ? ['solicitado'] : ['activo', 'rechazado', 'cancelado'] }),
    listarCanjes({ estados: pendientes ? ['solicitado'] : ['aprobado', 'rechazado', 'cancelado'], limite: 50 }),
  ]);
  const adelantos = prestamos.filter((p) => p.origen === 'somos').slice(0, 50);
  const pestana = (activa: boolean) => `rounded-lg px-4 py-2 text-sm font-medium ${activa ? 'bg-marca text-white' : 'border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'}`;
  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold text-tinta">Solicitudes</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Permisos, incapacidades, adelantos y canjes de puntos que piden los empleados desde Somos Arkava. Al aprobar, los días que ya pasaron se corrigen solos: no restan puntos, no cuentan como ausencia y el llamado propuesto se retira.
      </p>
      <nav className="mt-5 flex gap-2">
        <Link href="/solicitudes" className={pestana(pendientes)}>Pendientes</Link>
        <Link href="/solicitudes?ver=resueltas" className={pestana(!pendientes)}>Resueltas</Link>
      </nav>
      {canjes.length ? (
        <div className="mt-4 flex flex-col gap-3">
          {canjes.map((c) => (
            <article key={c.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm">
                  <Link href={`/puntos/${c.empleado_id}`} className="font-semibold text-marca hover:underline">{c.empleado}</Link> · Canje de {c.puntos.toLocaleString('es-CO')} puntos por <strong>{formatoCOP(c.valor)}</strong>
                </p>
                <Etiqueta color={ESTADO_CANJE[c.estado].color}>{ESTADO_CANJE[c.estado].texto}</Etiqueta>
              </div>
              <p className="mt-1 text-sm text-neutral-700">
                Pedido el {formatoFecha(hoyBogota(new Date(c.creado_en)))}
                {c.estado === 'aprobado' ? (c.nomina ? ` · ${c.nomina.cerrada ? 'pagado' : 'va'} en la nómina del ${formatoFecha(c.nomina.inicio)} al ${formatoFecha(c.nomina.fin)}` : ' · se paga en la siguiente nómina') : ''}
              </p>
              {c.comentario_admin ? <p className="mt-1 text-xs text-neutral-500">Comentario: {c.comentario_admin}</p> : null}
              {c.estado === 'solicitado' ? <div className="mt-3"><FormResolver clase="canje" id={c.id} /></div> : null}
            </article>
          ))}
        </div>
      ) : null}
      {adelantos.length ? (
        <div className="mt-4 flex flex-col gap-3">
          {adelantos.map((a) => (
            <article key={a.id} className="rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm">
                  <Link href={`/empleados/${a.empleado_id}`} className="font-semibold text-marca hover:underline">{a.empleado}</Link> · Adelanto de <strong>{formatoCOP(a.monto)}</strong>
                </p>
                <Etiqueta color={ESTADO_PRESTAMO[a.estado].color}>{a.estado === 'solicitado' ? 'Pendiente' : ESTADO_PRESTAMO[a.estado].texto}</Etiqueta>
              </div>
              <p className="mt-1 text-sm text-neutral-700">
                Pedido el {formatoFecha(hoyBogota(new Date(a.creado_en)))} · {a.motivo}
                {a.estado === 'activo' ? <> · saldo {formatoCOP(a.saldo)} · <Link href={`/nomina/prestamos/${a.id}`} className="text-marca underline">ver</Link></> : null}
              </p>
              {a.comentario_admin ? <p className="mt-1 text-xs text-neutral-500">Comentario: {a.comentario_admin}</p> : null}
              {a.estado === 'solicitado' ? <div className="mt-3"><FormResolver clase="adelanto" id={a.id} /></div> : null}
            </article>
          ))}
        </div>
      ) : null}
      <div className="mt-4 flex flex-col gap-3">
        {lista.length === 0 && adelantos.length === 0 && canjes.length === 0 ? (
          <p className="rounded-2xl border border-neutral-200 bg-white px-5 py-6 text-sm text-neutral-500">{pendientes ? 'No hay solicitudes por revisar.' : 'Sin solicitudes resueltas.'}</p>
        ) : lista.length === 0 ? null : (
          lista.map((s) => (
            <article key={`${s.clase}-${s.id}`} className="rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm">
                  <Link href={`/empleados/${s.empleado_id}`} className="font-semibold text-marca hover:underline">{s.empleado}</Link> · {titulo(s)}
                </p>
                <Etiqueta color={ESTADO[s.estado]}>{s.estado === 'cancelada' && s.anuladaPorAdmin ? 'Anulada por administración' : TEXTO[s.estado]}</Etiqueta>
              </div>
              <p className="mt-1 text-sm text-neutral-700">
                {formatoFecha(s.fecha_inicio)}
                {s.fecha_fin !== s.fecha_inicio ? ` al ${formatoFecha(s.fecha_fin)}` : ''} · {s.detalle}
              </p>
              {s.soporte_path ? (
                <a href={`/solicitudes/incapacidad/${s.id}/soporte`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm font-medium text-marca underline">
                  Ver soporte →
                </a>
              ) : null}
              {s.comentario_admin ? <p className="mt-1 text-xs text-neutral-500">Comentario: {s.comentario_admin}</p> : null}
              {s.estado === 'pendiente' ? (
                <div className="mt-3">
                  <FormResolver clase={s.clase} id={s.id} />
                </div>
              ) : null}
              {s.estado === 'aprobada' ? (
                <div className="mt-3">
                  <FormAnular clase={s.clase} id={s.id} />
                </div>
              ) : null}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
