import type { Metadata } from 'next';
import { Puntos, Tarjeta } from '@/components/somos/piezas';
import { leerReglasCanjes, listarCanjes, type CanjeFila } from '@/lib/db/canjes';
import { movimientosEmpleado, reglasDelEmpleado, resumenEmpleado } from '@/lib/db/somos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { tramosConAcumulado, valorPuntos } from '@/lib/reglas/valor';
import { estadoCanje, textoVentana, TOPE_PUNTOS } from '@/lib/somos/canjes';
import { historialEmpleado, reglasEnPalabras } from '@/lib/somos/puntos';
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
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-tinta">Mis puntos</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Saldo <strong>{resumen.saldo}</strong> · valen hoy <strong>{formatoCOP(valorPuntos(resumen.saldo, resumen.escala))}</strong>
        </p>
      </div>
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
        {reglas.nombreObra ? <p className="mb-2 text-xs text-neutral-500">Con el horario de {reglas.nombreObra}.</p> : null}
        <ul className="space-y-1 text-sm text-neutral-700">
          {reglasEnPalabras(reglas.obra, reglas.reglas).map((r) => (
            <li key={r}>{r}</li>
          ))}
          <li>Domingos y festivos suman si trabajas a tiempo y nunca restan.</li>
        </ul>
      </Tarjeta>
      <Tarjeta titulo="Cuánto valen y cómo se cobran">
        <p className="text-sm text-neutral-700">Entre más puntos juntes, más vale cada punto:</p>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-xs text-neutral-500">
            <tr>
              <th className="py-1 font-medium">Puntos</th>
              <th className="py-1 text-right font-medium">Cada punto</th>
              <th className="py-1 text-right font-medium">Llegas a</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 tabular-nums">
            {tramosConAcumulado(resumen.escala).map((t) => (
              <tr key={t.desde}>
                <td className="py-1.5">
                  {t.desde.toLocaleString('es-CO')} a {t.hasta.toLocaleString('es-CO')}
                </td>
                <td className="py-1.5 text-right">{formatoCOP(t.valor_por_punto)}</td>
                <td className="py-1.5 text-right font-medium text-tinta">{formatoCOP(t.acumulado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="mt-3 space-y-1 text-sm text-neutral-700">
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
    </div>
  );
}
