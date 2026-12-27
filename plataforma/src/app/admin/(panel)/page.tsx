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
import { Senal } from '@/components/panel/ui';
import { IconoSenal, type Tono } from '@/components/panel/iconos';

const TONO_PENDIENTE = {
  alerta: { caja: 'border-alerta-borde bg-alerta-fondo hover:border-alerta', numero: 'text-alerta-tinta', icono: 'text-alerta', texto: 'text-alerta-tinta' },
  atencion: { caja: 'border-atencion-borde bg-atencion-fondo hover:border-atencion', numero: 'text-atencion-tinta', icono: 'text-atencion', texto: 'text-atencion-tinta' },
  info: { caja: 'border-info-borde bg-info-fondo hover:border-info', numero: 'text-info-tinta', icono: 'text-info', texto: 'text-info-tinta' },
  exito: { caja: 'border-exito-borde bg-exito-fondo hover:border-exito', numero: 'text-exito-tinta', icono: 'text-exito', texto: 'text-exito-tinta' },
} as const satisfies Record<Tono, Record<string, string>>;

/**
 * Pendiente del inicio: con algo por hacer toma el color de lo que significa
 * (rojo alerta, ocre revisión, azul trámite); en cero queda tranquilo y dice "Al día".
 */
const TarjetaPendiente = ({ href, texto, n, tono }: { href: string; texto: string; n: number; tono: Tono }) => {
  const t = TONO_PENDIENTE[tono];
  return n ? (
    <Link href={href} className={`flex flex-col gap-2 rounded-2xl border p-4 transition ${t.caja}`}>
      <span className={`flex items-center gap-2 text-sm font-medium ${t.texto}`}>
        <IconoSenal tono={tono} className={`h-4 w-4 ${t.icono}`} />
        {texto}
      </span>
      <span className={`text-3xl font-semibold tabular-nums ${t.numero}`}>{n}</span>
    </Link>
  ) : (
    <Link href={href} className="flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-marca-pastel">
      <span className="text-sm text-neutral-600">{texto}</span>
      <span className="flex items-center gap-1.5 text-sm font-medium text-exito-tinta">
        <IconoSenal tono="exito" className="h-4 w-4 text-exito" />
        Al día
      </span>
    </Link>
  );
};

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

      {salud.estado === 'atrasado' || salud.estado === 'con_errores' ? (
        <Senal tono="alerta" titulo="Revisar el cierre nocturno" className="mt-4">
          {salud.mensaje}
        </Senal>
      ) : null}
      {vence ? (
        <Link href="/puntos" className="group mt-4 block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-atencion">
          <Senal tono="atencion" titulo={`Los puntos de ${vence.anio} vencen el 31 de diciembre${vence.dias > 0 ? ` (faltan ${vence.dias} días)` : ' (hoy)'}`} className="transition group-hover:border-atencion">
            Lo que no se canjee queda en cero el 1 de enero. <span className="font-semibold underline underline-offset-2">Ir a Puntos</span>
          </Senal>
        </Link>
      ) : null}

      <h2 className="mt-8 text-sm font-semibold text-tinta">Por atender</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(
          [
            ['/alertas', 'Alertas nuevas', alertas.nueva, 'alerta'],
            ['/llamados', 'Llamados por revisar', llamados.pendiente, 'alerta'],
            ...(corregidos ? ([['/llamados?estado=emitido', 'Llamados emitidos con el hecho corregido', corregidos, 'alerta']] as const) : []),
            ['/asistencia?revision=1', 'Marcaciones en revisión', pendientes.marcaciones, 'atencion'],
            ['/novedades', 'Novedades abiertas', pendientes.novedades, 'atencion'],
            ['/solicitudes', 'Solicitudes por revisar', solicitudes, 'info'],
            ['/avances', 'Avances por medir', pendientes.avances, 'info'],
          ] as const
        ).map(([href, texto, n, tono]) => (
          <TarjetaPendiente key={href} href={href} texto={texto} n={n} tono={tono} />
        ))}
      </div>

      <h2 className="mt-8 text-sm font-semibold text-tinta">Equipo</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
