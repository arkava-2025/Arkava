import type { Metadata } from 'next';
import { Tarjeta } from '@/components/somos/piezas';
import { saldosRetenidos } from '@/lib/db/nomina-cargos';
import { cupoPrestamo, leerReglasAdelantos, listarPrestamos, type PrestamoFila } from '@/lib/db/prestamos';
import { colillasEmpleado } from '@/lib/db/somos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { TIPO_PRESTAMO } from '@/lib/nomina/etiquetas';
import { BotonCancelar, FormAdelanto } from '../solicitudes/formularios';

const ESTADO_PRESTAMO_SOMOS = (p: PrestamoFila) =>
  p.estado === 'activo'
    ? p.saldo > 0
      ? { texto: 'Por descontar', clase: 'bg-amber-50 text-amber-800' }
      : { texto: 'Pagado', clase: 'bg-emerald-50 text-emerald-800' }
    : p.estado === 'solicitado'
      ? { texto: 'En revisión', clase: 'bg-amber-50 text-amber-800' }
      : p.estado === 'rechazado'
        ? { texto: 'No aprobado', clase: 'bg-red-50 text-red-700' }
        : { texto: 'Cancelado', clase: 'bg-neutral-100 text-neutral-500' };

export const metadata: Metadata = { title: 'Mis pagos — Somos Arkava' };

/** Oculto por ahora a pedido de administración; poner en true para volver a mostrarlas. */
const MOSTRAR_COLILLAS = false;

export default async function MisPagos() {
  const empleado = await requireEmpleado();
  const hoy = hoyBogota();
  const [colillas, prestamos, retenidos, reglas] = await Promise.all([
    MOSTRAR_COLILLAS ? colillasEmpleado(empleado.id) : Promise.resolve([]),
    listarPrestamos({ empleadoId: empleado.id, estados: ['solicitado', 'activo', 'rechazado', 'cancelado'] }),
    saldosRetenidos(empleado.id),
    leerReglasAdelantos(),
  ]);
  const cupo = await cupoPrestamo(empleado.id, hoy, reglas, prestamos);
  const adelantosActivos = prestamos.filter((p) => p.tipo === 'adelanto' && (p.estado === 'solicitado' || (p.estado === 'activo' && p.saldo > 0))).length;
  // Lo pendiente primero; de lo ya resuelto, solo los últimos.
  const misPrestamos = [
    ...prestamos.filter((p) => p.estado === 'solicitado' || (p.estado === 'activo' && p.saldo > 0)),
    ...prestamos.filter((p) => !(p.estado === 'solicitado' || (p.estado === 'activo' && p.saldo > 0))).slice(0, 5),
  ];
  const conRetenido = retenidos.filter((r) => r.saldo > 0);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-tinta">Mis pagos</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {MOSTRAR_COLILLAS ? 'Tus colillas, tus préstamos' : 'Tus préstamos'} y lo que tienes por descontar o por recibir.
        </p>
      </div>

      {MOSTRAR_COLILLAS ? (
      <Tarjeta titulo="Colillas">
        {colillas.length === 0 ? (
          <p className="text-sm text-neutral-500">Todavía no tienes colillas cerradas en la plataforma.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {colillas.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>
                  <span className="font-medium text-tinta">
                    {formatoFecha(c.inicio)} al {formatoFecha(c.fin)}
                  </span>
                  <span className="block text-xs text-neutral-500">
                    Recibes {formatoCOP(c.neto)}
                    {c.pagado ? ' · pagado' : ' · por pagar'}
                  </span>
                </span>
                <a href={`/pagos/${c.id}`} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-marca hover:bg-neutral-50">
                  Ver PDF
                </a>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
      ) : null}

      <Tarjeta titulo="Préstamos">
        {reglas.habilitados ? (
          <div className="mb-4 rounded-xl bg-gradient-to-br from-marca to-marca-claro p-4 text-white">
            {cupo.disponible === null ? (
              <p className="text-sm">{cupo.base === null ? 'No tienes salario por día registrado: pide tu préstamo a administración.' : 'Puedes pedir un préstamo; administración decide el monto al aprobarlo.'}</p>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-white/80">Disponible para pedir</p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums">{formatoCOP(cupo.disponible)}</p>
                <p className="mt-1 text-xs text-white/85">
                  {cupo.porcentaje} % de tu salario base de la catorcena ({formatoCOP(cupo.base ?? 0)})
                  {cupo.deuda ? `, menos ${formatoCOP(cupo.deuda)} que ya debes o pediste` : ''}. Se descuenta completo en tu siguiente pago.
                </p>
              </>
            )}
          </div>
        ) : null}
        {reglas.habilitados && adelantosActivos < reglas.max_activos && (cupo.disponible === null ? cupo.base !== null : cupo.disponible > 0) ? (
          <details className="mb-4 rounded-xl border border-neutral-200 p-3" open={misPrestamos.length === 0}>
            <summary className="cursor-pointer text-base font-semibold text-tinta">Pedir un préstamo</summary>
            <div className="mt-3">
              <FormAdelanto maximo={cupo.disponible ?? reglas.maximo} />
            </div>
          </details>
        ) : reglas.habilitados && adelantosActivos >= reglas.max_activos ? (
          <p className="mb-4 rounded-xl bg-suave px-3 py-2 text-xs text-neutral-700">
            Ya tienes un préstamo en revisión o por descontar; cuando se descuente podrás pedir otro.
          </p>
        ) : null}
        {misPrestamos.length === 0 ? (
          <p className="text-sm text-neutral-500">No tienes préstamos ni nada por descontar.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {misPrestamos.map((p) => {
              const e = ESTADO_PRESTAMO_SOMOS(p);
              return (
                <li key={p.id} className="py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-tinta">
                      {TIPO_PRESTAMO[p.tipo]} de {formatoCOP(p.monto)}
                    </p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${e.clase}`}>{e.texto}</span>
                  </div>
                  <p className="text-xs text-neutral-500">
                    {formatoFecha(hoyBogota(new Date(p.creado_en)))} · {p.motivo}
                    {p.estado === 'activo' && p.saldo > 0 ? ` · faltan ${formatoCOP(p.saldo)}${p.cuota ? ` (cuota de ${formatoCOP(p.cuota)} por nómina)` : ''}` : ''}
                  </p>
                  {p.comentario_admin ? <p className="mt-1 rounded-lg bg-neutral-50 px-2 py-1 text-xs text-neutral-700">Administración: {p.comentario_admin}</p> : null}
                  {p.estado === 'solicitado' && p.origen === 'somos' ? <BotonCancelar clase="adelanto" id={p.id} /> : null}
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>

      {conRetenido.length ? (
        <Tarjeta titulo="Retenido">
          <p className="mb-2 text-xs text-neutral-500">Lo que se guarda de tu destajo en cada obra; se te devuelve al terminarla.</p>
          <ul className="divide-y divide-neutral-100">
            {conRetenido.map((r) => (
              <li key={r.proyecto_id ?? 'excel'} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="font-medium text-tinta">{r.proyecto_id ? r.obra : 'Saldo anterior'}</span>
                <span className="font-semibold tabular-nums text-tinta">{formatoCOP(r.saldo)}</span>
              </li>
            ))}
          </ul>
        </Tarjeta>
      ) : null}
    </div>
  );
}
