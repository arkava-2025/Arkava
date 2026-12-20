import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BotonPrimario, Etiqueta, Seccion } from '@/components/panel/ui';
import { obtenerFicha } from '@/lib/db/empleados';
import { llamadosDeEmpleado } from '@/lib/db/llamados';
import { saldoReal } from '@/lib/db/puntos';
import { liquidar } from '../../puntos/acciones';
import { ETIQUETA_MOTIVO } from '@/lib/llamados/memorando';
import { asignacionesDeEmpleado } from '@/lib/db/proyectos';
import { vigenteEn } from '@/lib/proyectos/equipo';
import { ETIQUETAS_PROYECTO } from '@/lib/proyectos/tipos';
import { formatoFecha } from '@/lib/fechas';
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

export default async function FichaEmpleado({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [ficha, obras, llamados, saldo] = await Promise.all([obtenerFicha(id), asignacionesDeEmpleado(id), llamadosDeEmpleado(id), saldoReal(id)]);
  if (!ficha) notFound();

  const hoy = hoyBogota();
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
        <Seccion titulo="Obras" descripcion="Se asigna desde la ficha de cada obra.">
          {obras.length === 0 ? (
            <p className="text-sm text-neutral-500">Nunca ha sido asignado a una obra.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {obras.map((o) => (
                <li key={o.id} className={vigenteEn(o, hoy) ? 'font-medium' : 'text-neutral-600'}>
                  <Link href={`/proyectos/${o.proyecto_id}`} className="hover:underline">{o.nombre}</Link> · {ETIQUETAS_PROYECTO[o.rol]} ·{' '}
                  {formatoFecha(o.desde)} → {o.hasta ? formatoFecha(o.hasta) : 'actual'}
                </li>
              ))}
            </ul>
          )}
        </Seccion>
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
        <SeccionPin empleadoId={e.id} estadoPin={estadoPin(e, new Date())} activo={e.estado === 'activo'} />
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
