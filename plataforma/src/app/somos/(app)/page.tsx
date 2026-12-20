import type { Metadata } from 'next';
import Link from 'next/link';
import { Aviso, Puntos, Tarjeta } from '@/components/somos/piezas';
import { CelebrarMetas } from '@/components/somos/celebracion';
import { Metas } from '@/components/somos/metas';
import { listarCanjes } from '@/lib/db/canjes';
import { horaBogota } from '@/lib/asistencia/llegada';
import { jornadasEmpleado, llamadosEmpleado, movimientosEmpleado, resumenEmpleado } from '@/lib/db/somos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { avisoVencimiento } from '@/lib/reglas/calendario';
import { restarDias } from '@/lib/reglas/dias';
import { valorPuntos } from '@/lib/reglas/valor';
import { historialEmpleado, metasPuntos } from '@/lib/somos/puntos';

export const metadata: Metadata = { title: 'Somos Arkava' };

export default async function InicioSomos({ searchParams }: { searchParams: Promise<{ pin?: string }> }) {
  const empleado = await requireEmpleado();
  const { pin } = await searchParams;
  const hoy = hoyBogota();
  const [resumen, movimientos, jornadas, llamados, canjes] = await Promise.all([
    resumenEmpleado(empleado.id),
    movimientosEmpleado(empleado.id),
    jornadasEmpleado(empleado.id, restarDias(hoy, 6)),
    llamadosEmpleado(empleado.id),
    listarCanjes({ empleadoId: empleado.id, estados: ['solicitado', 'aprobado'], limite: 1 }),
  ]);
  const metas = metasPuntos(resumen.saldo, resumen.escala);
  const puntosDelDia = new Map(historialEmpleado(movimientos).map((r) => [r.fecha, r.puntos]));
  const enPrueba = !resumen.arranque || resumen.arranque > hoy;
  const vence = avisoVencimiento(hoy);

  return (
    <div className="flex flex-col gap-4">
      {pin ? <Aviso tono="verde">Listo, tu PIN quedó guardado. Úsalo también en la tablet.</Aviso> : null}
      {enPrueba ? (
        <Aviso>
          <strong>Los puntos aún no cuentan.</strong>{' '}
          {resumen.arranque ? `Empiezan a contar el ${formatoFecha(resumen.arranque)}.` : 'Administración anunciará la fecha de inicio.'}
          {resumen.saldoPrueba ? ` En la prueba llevarías ${resumen.saldoPrueba} puntos.` : ''}
        </Aviso>
      ) : null}
      {vence && !enPrueba ? (
        <Aviso>
          <strong>Tus puntos vencen el 31 de diciembre</strong> ({vence.dias > 0 ? `faltan ${vence.dias} días` : 'hoy'}). Lo que no canjees queda en cero el 1 de enero.
        </Aviso>
      ) : null}

      <Tarjeta>
        <p className="text-sm text-neutral-500">Tus puntos</p>
        <p className="mt-1 flex items-baseline gap-3">
          <span className={`text-4xl font-bold tabular-nums ${resumen.saldo < 0 ? 'text-red-700' : 'text-tinta'}`}>{resumen.saldo.toLocaleString('es-CO')}</span>
          <span className="text-sm text-neutral-600">valen hoy <strong className="text-marca">{formatoCOP(valorPuntos(resumen.saldo, resumen.escala))}</strong></span>
        </p>
        <p className="mt-4 text-sm font-semibold text-tinta">Tus metas</p>
        <div className="mt-2">
          <Metas metas={metas} />
        </div>
        <Link href="/puntos" className="mt-3 inline-block text-sm font-medium text-marca underline">
          Cómo ganar más puntos →
        </Link>
      </Tarjeta>
      {!enPrueba ? (
        <CelebrarMetas
          empleadoId={empleado.id}
          ciclo={`${hoy.slice(0, 4)}:${canjes[0]?.id ?? 'inicio'}`}
          logradas={metas.filter((m) => m.estado === 'lograda').map((m) => ({ puntos: m.puntos, valor: formatoCOP(m.valor) }))}
          tope={metas.at(-1)?.puntos ?? 0}
        />
      ) : null}

      <Tarjeta titulo="Últimos 7 días" accion={<Link href="/jornadas" className="text-sm text-marca underline">Todas</Link>}>
        {jornadas.length === 0 ? (
          <p className="text-sm text-neutral-500">Sin jornadas en los últimos 7 días.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {jornadas.map((j) => (
              <li key={j.fecha} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <span className="font-medium text-tinta">{formatoFecha(j.fecha)}</span>
                  <span className="block text-xs text-neutral-500">
                    {j.ausencia ? (j.ausencia === 'justificada' ? 'Ausencia justificada' : 'No marcaste') : `${j.entrada ? horaBogota(j.entrada) : '—'} a ${j.salida ? horaBogota(j.salida) : 'sin salida'}`}
                    {j.enRevision ? ' · en revisión' : ''}
                  </span>
                </span>
                {j.fecha < hoy ? <Puntos n={puntosDelDia.get(j.fecha) ?? 0} /> : <span className="text-xs text-neutral-400">hoy</span>}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Link href="/llamados" className="rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-marca-pastel">
        <p className="text-sm text-neutral-500">Llamados de atención</p>
        <p className="mt-1 text-2xl font-semibold text-tinta">{llamados.length}</p>
        {llamados.some((l) => l.estado === 'emitido') ? (
          <p className="mt-1 text-sm text-amber-800">{llamados.filter((l) => l.estado === 'emitido').length} por firmar</p>
        ) : null}
      </Link>
    </div>
  );
}
