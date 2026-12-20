import type { Metadata } from 'next';
import { Puntos, Tarjeta } from '@/components/somos/piezas';
import { leerReglasCanjes, listarCanjes, type CanjeFila } from '@/lib/db/canjes';
import { movimientosEmpleado, reglasDelEmpleado, resumenEmpleado } from '@/lib/db/somos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { tramosConAcumulado, valorPuntos } from '@/lib/reglas/valor';
import { estadoCanje, textoVentana, TOPE_PUNTOS } from '@/lib/somos/canjes';
import { historialEmpleado, metasPuntos, reglasVisibles } from '@/lib/somos/puntos';
import { CelebrarMetas } from '@/components/somos/celebracion';
import { Metas } from '@/components/somos/metas';
import { BotonCancelar, FormCanje } from '../solicitudes/formularios';

export const metadata: Metadata = { title: 'Mis puntos — Somos Arkava' };

const etiquetaCanje = (c: CanjeFila) =>
  c.estado === 'solicitado'
    ? { texto: 'En revisión', clase: 'bg-amber-50 text-amber-800' }
    : c.estado === 'aprobado'
      ? c.nomina?.cerrada
        ? { texto: 'Pagado', clase: 'bg-emerald-50 text-emerald-800' }
        : { texto: 'Aprobado: va en la nómina', clase: 'bg-emerald-50 text-emerald-800' }
      : c.estado === 'rechazado'
        ? { texto: 'No aprobado', clase: 'bg-red-50 text-red-700' }
        : { texto: 'Cancelado', clase: 'bg-neutral-100 text-neutral-500' };

export default async function MisPuntos() {
  const empleado = await requireEmpleado();
  const [resumen, movimientos, reglas, reglasCanje, canjes] = await Promise.all([
    resumenEmpleado(empleado.id),
    movimientosEmpleado(empleado.id),
    reglasDelEmpleado(empleado.id),
    leerReglasCanjes(),
    listarCanjes({ empleadoId: empleado.id, limite: 10 }),
  ]);
  const historial = historialEmpleado(movimientos);
  const enRevision = canjes.find((c) => c.estado === 'solicitado');
  const canje = estadoCanje(reglasCanje, resumen.saldo, hoyBogota());
  const metas = metasPuntos(resumen.saldo, resumen.escala);
  const ciclo = `${hoyBogota().slice(0, 4)}:${canjes.find((c) => c.estado === 'solicitado' || c.estado === 'aprobado')?.id ?? 'inicio'}`;
  const enPrueba = !resumen.arranque || resumen.arranque > hoyBogota();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-tinta">Mis puntos</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Saldo <strong>{resumen.saldo}</strong> · valen hoy <strong>{formatoCOP(valorPuntos(resumen.saldo, resumen.escala))}</strong>
        </p>
      </div>
      <Tarjeta titulo="Tus metas">
        <Metas metas={metas} />
      </Tarjeta>
      {reglasCanje.habilitados || canjes.length ? (
        <Tarjeta titulo="Canjear por dinero">
          {enRevision ? (
            <p className="text-sm text-neutral-700">Tienes un canje en revisión. Cuando administración lo apruebe, el bono llega en la siguiente nómina.</p>
          ) : canje.puede ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-neutral-700">
                {canje.porTope ? `Llegaste al tope de ${TOPE_PUNTOS.toLocaleString('es-CO')}: puedes canjear ya.` : `Ventana de canje abierta (${textoVentana(canje.ventana!)}).`} El bono se paga en la siguiente nómina.
              </p>
              <FormCanje puntos={resumen.saldo} valor={valorPuntos(resumen.saldo, resumen.escala)} />
            </div>
          ) : canje.razon !== 'apagado' ? (
            <p className="text-sm text-neutral-700">
              {canje.razon === 'sin_saldo' ? 'Todavía no tienes puntos para canjear.' : canje.razon === 'minimo' ? `Necesitas al menos ${reglasCanje.minimo?.toLocaleString('es-CO')} puntos para canjear.` : 'Hoy no hay ventana de canje.'}
              {canje.proxima ? ` Próxima ventana: ${textoVentana(canje.proxima)}.` : ''}
              {reglasCanje.libre_en_tope ? ` Con ${TOPE_PUNTOS.toLocaleString('es-CO')} puntos puedes canjear en cualquier momento.` : ''}
            </p>
          ) : null}
          {canjes.length ? (
            <ul className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
              {canjes.map((c) => (
                <li key={c.id} className="py-2.5 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-tinta">
                      {c.puntos.toLocaleString('es-CO')} puntos · {formatoCOP(c.valor)}
                    </p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${etiquetaCanje(c).clase}`}>{etiquetaCanje(c).texto}</span>
                  </div>
                  <p className="text-xs text-neutral-500">Pedido el {formatoFecha(hoyBogota(new Date(c.creado_en)))}</p>
                  {c.comentario_admin ? <p className="mt-1 rounded-lg bg-neutral-50 px-2 py-1 text-xs text-neutral-700">Administración: {c.comentario_admin}</p> : null}
                  {c.estado === 'solicitado' ? <BotonCancelar clase="canje" id={c.id} /> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </Tarjeta>
      ) : null}
      <Tarjeta titulo="Cómo se ganan">
        {reglas.nombreObra ? <p className="mb-3 text-xs text-neutral-500">Con el horario de {reglas.nombreObra}.</p> : null}
        <ul className="grid gap-2 sm:grid-cols-2">
          {reglasVisibles(reglas.obra, reglas.reglas).map((r) => (
            <li
              key={r.titulo}
              className={`flex items-start gap-3 rounded-xl border p-3 ${r.tono === 'suma' ? 'border-emerald-200 bg-emerald-50' : r.tono === 'resta' ? 'border-red-100 bg-red-50' : 'border-neutral-200 bg-neutral-50'}`}
            >
              <span
                className={`w-20 shrink-0 rounded-lg px-1 py-1 text-center text-sm font-bold tabular-nums ${r.tono === 'suma' ? 'bg-emerald-700 text-white' : r.tono === 'resta' ? 'bg-red-700 text-white' : 'bg-neutral-200 text-neutral-700'}`}
              >
                {r.valor}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-tinta">{r.titulo}</span>
                <span className="block text-xs text-neutral-600">{r.detalle}</span>
              </span>
            </li>
          ))}
        </ul>
      </Tarjeta>
      <Tarjeta titulo="Cómo se cobran">
        <ul className="space-y-1.5 text-sm text-neutral-700">
          <li>
            El tope es <strong>{TOPE_PUNTOS.toLocaleString('es-CO')} puntos</strong>: lo máximo que cobras en un canje son <strong>{formatoCOP(valorPuntos(TOPE_PUNTOS, resumen.escala))}</strong>. En el tope, los puntos nuevos no suman hasta que canjees.
          </li>
          <li>Al canjear cobras todo tu saldo, queda en cero y vuelves a empezar en {formatoCOP(tramosConAcumulado(resumen.escala)[0]?.valor_por_punto ?? 0)} por punto. El dinero llega en la siguiente nómina.</li>
          <li>
            {reglasCanje.habilitados && reglasCanje.ventanas.length
              ? `Puedes canjear del ${reglasCanje.ventanas.map(textoVentana).join(', del ')}${reglasCanje.libre_en_tope ? `, o en cualquier momento si llegas a ${TOPE_PUNTOS.toLocaleString('es-CO')}` : ''}.`
              : 'Administración avisa las fechas de canje.'}
            {reglasCanje.minimo ? ` Necesitas al menos ${reglasCanje.minimo.toLocaleString('es-CO')} puntos.` : ''}
          </li>
          <li>Esperar vale más: cada tramo paga más por punto que el anterior.</li>
          <li>Lo que no canjees vence el 31 de diciembre.</li>
          <li>Si te retiras, te pagamos tus puntos con esta misma escala en tu última nómina.</li>
        </ul>
      </Tarjeta>
      <Tarjeta titulo="Historial">
        {historial.length === 0 ? (
          <p className="text-sm text-neutral-500">Todavía no tienes movimientos.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {historial.map((r, i) => (
              <li key={`${r.fecha}-${i}`} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <span>
                  <span className="font-medium text-tinta">{formatoFecha(r.fecha)}</span>
                  {r.detalle.map((d) => (
                    <span key={d} className="block text-xs text-neutral-600">
                      {d}
                    </span>
                  ))}
                </span>
                <Puntos n={r.puntos} />
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
      {!enPrueba ? (
        <CelebrarMetas
          empleadoId={empleado.id}
          ciclo={ciclo}
          logradas={metas.filter((m) => m.estado === 'lograda').map((m) => ({ puntos: m.puntos, valor: formatoCOP(m.valor) }))}
          tope={metas.at(-1)?.puntos ?? 0}
        />
      ) : null}
    </div>
  );
}
