import Link from 'next/link';
import { contarAlertas } from '@/lib/db/alertas';
import { leerParametro, primeraMarcacion, ultimaCorridaCierre } from '@/lib/db/cierre';
import { saludDelCierre } from '@/lib/reglas/salud-cierre';
import { listarEmpleados } from '@/lib/db/empleados';
import { contarHechoCorregido, contarPorEstado } from '@/lib/db/llamados';
import { contarSolicitudesPendientes } from '@/lib/db/solicitudes';
import { contarPendientes } from '@/lib/db/revision';
import { hoyBogota } from '@/lib/fechas';
import { avisoVencimiento } from '@/lib/reglas/calendario';
import { ETIQUETAS, TIPOS_PAGO } from '@/lib/empleados/tipos';
import { requireAdmin } from '@/lib/guardias';
import { versiculoDelDia } from '@/lib/versiculos';
import { VersiculoDelDia } from '@/components/versiculo-del-dia';

export default async function InicioAdmin() {
  const admin = await requireAdmin();
  const [empleados, pendientes, alertas, llamados, corregidos, ultimoCierre, ultimaCorrida, primera, solicitudes] = await Promise.all([
    listarEmpleados(),
    contarPendientes(),
    contarAlertas(),
    contarPorEstado(),
    contarHechoCorregido(),
    leerParametro<string>('ultimo_cierre'),
    ultimaCorridaCierre(),
    primeraMarcacion(),
    contarSolicitudesPendientes(),
  ]);
  const salud = saludDelCierre({ primeraMarcacion: primera, ultimoCierre: typeof ultimoCierre === 'string' ? ultimoCierre : null, ahora: new Date(), ultimaCorrida });
  const vence = avisoVencimiento(hoyBogota());
  const activos = empleados.filter((e) => e.estado === 'activo');

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold text-tinta">Hola, {admin.nombre.split(' ')[0]}</h1>
      <p className="mt-1 text-sm text-neutral-500">Resumen del equipo de Arkava.</p>

      <VersiculoDelDia v={versiculoDelDia(hoyBogota())} className="mt-4" />

      {salud.estado !== 'ok' ? (
        <p
          role={salud.estado === 'pendiente' ? 'status' : 'alert'}
          className={`mt-4 rounded-xl px-4 py-3 text-sm ${salud.estado === 'pendiente' ? 'border border-neutral-200 bg-neutral-50 text-neutral-700' : 'border border-red-200 bg-red-50 text-red-800'}`}
        >
          {salud.estado === 'pendiente' ? null : <strong>Revisar el cierre nocturno. </strong>}
          {salud.mensaje}
        </p>
      ) : null}
      {vence ? (
        <Link href="/puntos" className="mt-4 block rounded-xl border border-marca-pastel/40 bg-suave px-4 py-3 text-sm text-marca hover:underline">
          <strong>Los puntos de {vence.anio} vencen el 31 de diciembre</strong>
          {vence.dias > 0 ? ` (faltan ${vence.dias} días)` : ' (hoy)'}. Lo que no se canjee queda en cero el 1 de enero.
        </Link>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {(
          [
            ['/asistencia?revision=1', 'Marcaciones en revisión', pendientes.marcaciones],
            ['/avances', 'Avances por medir', pendientes.avances],
            ['/novedades', 'Novedades abiertas', pendientes.novedades],
            ['/solicitudes', 'Solicitudes por revisar', solicitudes],
            ['/alertas', 'Alertas nuevas', alertas.nueva],
            ['/llamados', 'Llamados por revisar', llamados.pendiente],
            ...(corregidos ? ([['/llamados?estado=emitido', 'Llamados emitidos con el hecho corregido', corregidos]] as const) : []),
          ] as const
        ).map(([href, texto, n]) => (
          <Link
            key={href}
            href={href}
            className={`rounded-2xl border p-5 transition hover:border-marca-pastel ${n ? 'border-marca-pastel bg-suave' : 'border-neutral-200 bg-white'}`}
          >
            <p className="text-sm text-neutral-600">{texto}</p>
            <p className={`mt-2 text-3xl font-semibold ${n ? 'text-marca' : 'text-tinta'}`}>{n}</p>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/empleados" className="rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-marca-pastel">
          <p className="text-sm text-neutral-500">Empleados activos</p>
          <p className="mt-2 text-3xl font-semibold text-marca">{activos.length}</p>
        </Link>
        {TIPOS_PAGO.map((tipo) => (
          <Link
            key={tipo}
            href={`/empleados?tipo=${tipo}`}
            className="rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-marca-pastel"
          >
            <p className="text-sm text-neutral-500">{ETIQUETAS[tipo]}</p>
            <p className="mt-2 text-3xl font-semibold text-tinta">{activos.filter((e) => e.tipo_pago === tipo).length}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
