import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BotonPrimario, Etiqueta, Seccion } from '@/components/panel/ui';
import { ultimaAutorizacionDatos } from '@/lib/db/consentimientos';
import { obtenerFicha } from '@/lib/db/empleados';
import { VERSION_AUTORIZACION_DATOS } from '@/lib/legal/autorizacion-datos';
import { fechaHoraBogota } from '@/lib/legal/fecha';
import { llamadosDeEmpleado } from '@/lib/db/llamados';
import { cupoPrestamo, leerReglasAdelantos, listarPrestamos } from '@/lib/db/prestamos';
import { saldoReal } from '@/lib/db/puntos';
import { formatoCOP } from '@/lib/dinero';
import { TIPO_PRESTAMO } from '@/lib/nomina/etiquetas';
import { liquidar } from '../../puntos/acciones';
import { ETIQUETA_MOTIVO } from '@/lib/llamados/memorando';
import { asignacionesDeEmpleado, obrasParaAsignar } from '@/lib/db/proyectos';
import { vigenteEn } from '@/lib/proyectos/equipo';
import { formatoFecha } from '@/lib/fechas';
import { SeccionObras } from './obras';
import { estadoPin } from '@/lib/empleados/ficha';
import { tarifaVigente } from '@/lib/empleados/tarifas';
import { ETIQUETAS } from '@/lib/empleados/tipos';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import {
  SeccionContrato,
  SeccionCuenta,
  SeccionDatos,
  SeccionHorarios,
  SeccionPago,
  SeccionPin,
  SeccionRetiro,
} from './secciones';

const ESTADO_LLAMADO = { pendiente: 'Pendiente', emitido: 'Emitido', firmado: 'Firmado', anulado: 'Anulado' } as const;

export const metadata: Metadata = { title: 'Empleado — Admin Arkava' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLOR_ESTADO = { activo: 'verde', inactivo: 'ambar', retirado: 'gris' } as const;

export default async function FichaEmpleado({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ obra?: string }> }) {
  await requireAdmin();
  const [{ id }, { obra }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const hoy = hoyBogota();
  const [ficha, obras, obrasDisponibles, llamados, saldo, reglasAdelantos, prestamos, autorizacion] = await Promise.all([
    obtenerFicha(id),
    asignacionesDeEmpleado(id),
    obrasParaAsignar(),
    llamadosDeEmpleado(id),
    saldoReal(id),
    leerReglasAdelantos(),
    listarPrestamos({ empleadoId: id, estados: ['solicitado', 'activo'] }),
    ultimaAutorizacionDatos(id),
  ]);
  if (!ficha) notFound();
  const autorizacionVigente = autorizacion?.version_politica === VERSION_AUTORIZACION_DATOS;

  const cupo = await cupoPrestamo(id, hoy, reglasAdelantos, prestamos);
  const prestamosPendientes = prestamos.filter((p) => p.estado === 'solicitado' || (p.estado === 'activo' && p.saldo > 0));
  const e = ficha.empleado;
  const vigente = tarifaVigente(ficha.tarifas, hoy);
  const obraHoy = obras.find((o) => vigenteEn(o, hoy));

  return (
    <div className="max-w-5xl">
      <Link href="/empleados" className="text-sm text-neutral-500 hover:text-marca">
        ← Empleados
      </Link>
      <header className="mb-6 mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-tinta">
          {e.nombres} {e.apellidos}
        </h1>
        <Etiqueta color={COLOR_ESTADO[e.estado]}>{ETIQUETAS[e.estado]}</Etiqueta>
        <Etiqueta color="marca">{ETIQUETAS[e.tipo_pago]}</Etiqueta>
        <span title={autorizacion ? `Aceptada en Somos el ${fechaHoraBogota(autorizacion.aceptado_en)} (versión ${autorizacion.version_politica})` : 'Se le pide al entrar a Somos'}>
          <Etiqueta color={autorizacionVigente ? 'verde' : 'ambar'}>
            {autorizacionVigente ? 'Datos autorizados' : autorizacion ? 'Autorización de datos desactualizada' : 'Sin autorización de datos'}
          </Etiqueta>
        </span>
        <span className="text-sm text-neutral-500">
          C.C. {e.documento} · Obra:{' '}
          {obraHoy ? (
            <Link href={`/proyectos/${obraHoy.proyecto_id}`} className="text-marca hover:underline">
              {obraHoy.nombre}
              {obraHoy.rol === 'encargado' ? ' (encargado)' : ''}
            </Link>
          ) : (
            'sin asignar'
          )}
        </span>
        {e.estado === 'activo' ? (
          // Ruta que redirige a otro subdominio: un enlace normal, no navegación del cliente.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a
            href={`/empleados/${e.id}/ver-somos`}
            target="_blank"
            rel="noreferrer"
            className="ml-auto rounded-lg border border-marca-pastel px-3 py-1.5 text-sm font-medium text-marca hover:bg-suave"
          >
            Ver Somos como este empleado ↗
          </a>
        ) : null}
      </header>

      <div className="flex flex-col gap-5">
        <SeccionDatos ficha={ficha} />
        <SeccionPago ficha={ficha} vigenteId={vigente?.id ?? null} hoy={hoy} />
        <div className="grid gap-5 lg:grid-cols-2">
          <SeccionContrato contratos={ficha.contratos} empleadoId={e.id} hoy={hoy} retirado={e.estado === 'retirado'} />
          <SeccionCuenta cuenta={ficha.cuenta} empleadoId={e.id} />
        </div>
        <Seccion
          titulo="Préstamos"
          descripcion={
            reglasAdelantos.porcentaje !== null
              ? `Automático para todos según su tarifa diaria: hasta el ${reglasAdelantos.porcentaje} % del salario base de la catorcena (${reglasAdelantos.dias_catorcena} días).`
              : 'Reglas generales en Nómina → Parámetros.'
          }
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm">
            {cupo.disponible !== null ? (
              <p>
                Disponible para pedir en Somos: <strong className="text-base text-marca tabular-nums">{formatoCOP(cupo.disponible)}</strong>{' '}
                <span className="text-neutral-500">
                  ({cupo.porcentaje} % de {formatoCOP(cupo.base ?? 0)}
                  {cupo.deuda ? `, menos ${formatoCOP(cupo.deuda)} ya pedidos o por descontar` : ''})
                </span>
              </p>
            ) : cupo.base === null ? (
              <p className="text-neutral-500">Sin tarifa diaria vigente (pago por destajo): los préstamos se registran desde Nómina → Préstamos.</p>
            ) : (
              <p className="text-neutral-500">Sin tope por porcentaje configurado.</p>
            )}
            <span className="text-xs">
              <Link href="/solicitudes" className="text-marca hover:underline">Solicitudes</Link>
              {' · '}
              <Link href="/nomina/prestamos" className="text-marca hover:underline">Nómina → Préstamos</Link>
            </span>
          </div>
          {prestamosPendientes.length > 0 ? (
            <ul className="mt-3 divide-y divide-neutral-100 rounded-xl border border-neutral-200 text-sm">
              {prestamosPendientes.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>
                    <span className="font-medium">{TIPO_PRESTAMO[p.tipo]} de {formatoCOP(p.monto)}</span>
                    <span className="ml-2 text-neutral-500">· {p.motivo}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {p.estado === 'solicitado' ? (
                      <Etiqueta color="ambar">En revisión</Etiqueta>
                    ) : (
                      <Etiqueta color="marca">Saldo {formatoCOP(p.saldo)}</Etiqueta>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </Seccion>
        <SeccionObras
          empleadoId={e.id}
          asignaciones={obras}
          obras={obrasDisponibles}
          hoy={hoy}
          activo={e.estado === 'activo'}
          errorAlCrear={obra === 'error'}
        />
        <Seccion
          titulo={`Llamados de atención (${llamados.filter((l) => l.estado === 'emitido' || l.estado === 'firmado').length})`}
          descripcion="Cuentan los emitidos y firmados. Los pendientes esperan tu revisión."
        >
          {llamados.length === 0 ? (
            <p className="text-sm text-neutral-500">Sin llamados.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {llamados.map((l) => (
                <li key={l.id} className={l.estado === 'anulado' ? 'text-neutral-400 line-through' : ''}>
                  <Link href={`/llamados/${l.id}`} className="hover:underline">
                    {formatoFecha(l.fecha)} · {ETIQUETA_MOTIVO[l.motivo]}
                  </Link>{' '}
                  <Etiqueta color={l.estado === 'pendiente' ? 'ambar' : l.estado === 'anulado' ? 'gris' : 'marca'}>{ESTADO_LLAMADO[l.estado]}</Etiqueta>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
        <SeccionPin empleadoId={e.id} documento={e.documento} estadoPin={estadoPin(e, new Date())} activo={e.estado === 'activo'} />
        <SeccionHorarios horarios={ficha.horarios} empleadoId={e.id} hoy={hoy} />
        {e.estado === 'retirado' && saldo !== 0 ? (
          <Seccion titulo="Puntos sin liquidar" descripcion="Al retirarlo se liquidó su saldo, pero después cambió (por ejemplo, se corrigió un día anterior al retiro).">
            <form action={liquidar.bind(null, e.id)} className="flex flex-wrap items-center gap-3">
              <p className="text-sm">
                Saldo actual: <strong>{saldo}</strong> puntos.{' '}
                <Link href={`/puntos/${e.id}`} className="text-marca underline">Ver movimientos</Link>
              </p>
              <BotonPrimario pendiente="Liquidando…">Liquidar saldo</BotonPrimario>
            </form>
          </Seccion>
        ) : null}
        <SeccionRetiro ficha={ficha} hoy={hoy} />
      </div>
    </div>
  );
}
