import type { Metadata } from 'next';
import { Tarjeta } from '@/components/somos/piezas';
import { solicitudesDe, type SolicitudFila } from '@/lib/db/solicitudes';
import { leerReglasAdelantos, listarPrestamos } from '@/lib/db/prestamos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { ETIQUETA_PERMISO } from '@/lib/reglas/permisos';
import type { TipoPermiso } from '@/lib/reglas/jornada';
import { ETIQUETA_INCAPACIDAD, type TipoIncapacidad } from '@/lib/somos/solicitudes';
import { BotonCancelar, FormAdelanto, FormIncapacidad, FormPermiso } from './formularios';

export const metadata: Metadata = { title: 'Solicitudes — Somos Arkava' };

const ESTADO = {
  pendiente: { texto: 'En revisión', clase: 'bg-amber-50 text-amber-800' },
  aprobada: { texto: 'Aprobada', clase: 'bg-emerald-50 text-emerald-800' },
  rechazada: { texto: 'No aprobada', clase: 'bg-red-50 text-red-700' },
  cancelada: { texto: 'Cancelada', clase: 'bg-neutral-100 text-neutral-500' },
} as const;
const estado = (s: SolicitudFila) => (s.estado === 'cancelada' && s.anuladaPorAdmin ? { texto: 'Anulada por administración', clase: 'bg-neutral-100 text-neutral-600' } : ESTADO[s.estado]);

const titulo = (s: SolicitudFila) =>
  s.clase === 'permiso' ? `Permiso: ${ETIQUETA_PERMISO[s.tipo as TipoPermiso]}${s.hora ? ` (${s.hora})` : ''}` : `Incapacidad: ${ETIQUETA_INCAPACIDAD[s.tipo as TipoIncapacidad]}`;

export default async function Solicitudes() {
  const empleado = await requireEmpleado();
  const hoy = hoyBogota();
  const [solicitudes, reglas, prestamos] = await Promise.all([solicitudesDe(empleado.id), leerReglasAdelantos(), listarPrestamos({ empleadoId: empleado.id, estados: ['solicitado', 'activo', 'rechazado', 'cancelado'] })]);
  const adelantos = prestamos.filter((p) => p.tipo === 'adelanto').slice(0, 10);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-tinta">Pedir</h1>
        <p className="mt-1 text-sm text-neutral-600">Pide un permiso{reglas.habilitados ? ', un adelanto' : ''} o reporta una incapacidad. Con un permiso aprobado no se te restan puntos ni cuenta como ausencia.</p>
      </div>

      <details className="group rounded-2xl border border-neutral-200 bg-white p-4" open>
        <summary className="cursor-pointer text-base font-semibold text-tinta">Pedir un permiso</summary>
        <div className="mt-3">
          <FormPermiso hoy={hoy} />
        </div>
      </details>
      <details className="rounded-2xl border border-neutral-200 bg-white p-4">
        <summary className="cursor-pointer text-base font-semibold text-tinta">Reportar una incapacidad</summary>
        <div className="mt-3">
          <FormIncapacidad hoy={hoy} />
        </div>
      </details>

      {reglas.habilitados ? (
        <details className="rounded-2xl border border-neutral-200 bg-white p-4">
          <summary className="cursor-pointer text-base font-semibold text-tinta">Pedir un adelanto de nómina</summary>
          <div className="mt-3">
            <FormAdelanto maximo={reglas.maximo} />
          </div>
        </details>
      ) : null}

      {adelantos.length ? (
        <Tarjeta titulo="Mis adelantos">
          <ul className="divide-y divide-neutral-100">
            {adelantos.map((a) => {
              const e = a.estado === 'activo' ? (a.saldo > 0 ? { texto: 'Por descontar', clase: 'bg-amber-50 text-amber-800' } : { texto: 'Pagado', clase: 'bg-emerald-50 text-emerald-800' }) : a.estado === 'solicitado' ? ESTADO.pendiente : a.estado === 'rechazado' ? ESTADO.rechazada : ESTADO.cancelada;
              return (
                <li key={a.id} className="py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-tinta">Adelanto de {formatoCOP(a.monto)}</p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${e.clase}`}>{e.texto}</span>
                  </div>
                  <p className="text-xs text-neutral-500">
                    {formatoFecha(hoyBogota(new Date(a.creado_en)))} · {a.motivo}
                    {a.estado === 'activo' && a.saldo > 0 ? ` · faltan ${formatoCOP(a.saldo)}` : ''}
                  </p>
                  {a.comentario_admin ? <p className="mt-1 rounded-lg bg-neutral-50 px-2 py-1 text-xs text-neutral-700">Administración: {a.comentario_admin}</p> : null}
                  {a.estado === 'solicitado' ? <BotonCancelar clase="adelanto" id={a.id} /> : null}
                </li>
              );
            })}
          </ul>
        </Tarjeta>
      ) : null}

      <Tarjeta titulo="Mis solicitudes">
        {solicitudes.length === 0 ? (
          <p className="text-sm text-neutral-500">Todavía no has hecho solicitudes.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {solicitudes.map((s) => (
              <li key={`${s.clase}-${s.id}`} className="py-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium text-tinta">{titulo(s)}</p>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${estado(s).clase}`}>{estado(s).texto}</span>
                </div>
                <p className="text-xs text-neutral-500">
                  {formatoFecha(s.fecha_inicio)}
                  {s.fecha_fin !== s.fecha_inicio ? ` al ${formatoFecha(s.fecha_fin)}` : ''} · {s.detalle}
                  {s.origen === 'admin' ? ' · registrado por administración' : ''}
                </p>
                {s.comentario_admin ? <p className="mt-1 rounded-lg bg-neutral-50 px-2 py-1 text-xs text-neutral-700">Administración: {s.comentario_admin}</p> : null}
                {s.estado === 'pendiente' && s.origen === 'empleado' ? <BotonCancelar clase={s.clase} id={s.id} /> : null}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </div>
  );
}
