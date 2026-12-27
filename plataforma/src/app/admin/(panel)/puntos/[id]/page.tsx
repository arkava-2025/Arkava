import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { obtenerFicha } from '@/lib/db/empleados';
import { escalaVigente, movimientosDe } from '@/lib/db/puntos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { valorPuntos } from '@/lib/reglas/valor';
import { FormAjuste } from '../formularios';

export const metadata: Metadata = { title: 'Puntos del empleado — Admin Arkava' };

const TIPO: Record<string, string> = {
  acumulacion: 'Suma',
  penalizacion: 'Resta',
  reverso: 'Corrección',
  ajuste: 'Ajuste',
  canje: 'Canje',
  vencimiento: 'Vencimiento',
  liquidacion_retiro: 'Liquidación',
};

export default async function PuntosEmpleado({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [ficha, movimientos, escala] = await Promise.all([obtenerFicha(id), movimientosDe(id), escalaVigente()]);
  if (!ficha) notFound();
  const saldo = movimientos.filter((m) => !m.prueba).reduce((t, m) => t + m.cantidad, 0);
  return (
    <div className="max-w-4xl">
      <Link href="/puntos" className="text-sm text-neutral-500 hover:text-marca">← Puntos</Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta">{ficha.empleado.nombres} {ficha.empleado.apellidos}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Saldo <strong className={saldo < 0 ? 'text-alerta-tinta' : 'text-tinta'}>{saldo}</strong> · vale hoy {formatoCOP(valorPuntos(saldo, escala))}
      </p>
      <div className="mt-6 flex flex-col gap-5">
        <Seccion titulo="Ajuste manual" descripcion="Para bonos o correcciones. Queda registrado con el motivo; las sumas respetan el tope de 2.400.">
          <FormAjuste empleadoId={id} />
        </Seccion>
        <Seccion titulo={`Movimientos (${movimientos.length})`}>
          {movimientos.length === 0 ? (
            <p className="text-sm text-neutral-500">Sin movimientos.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Fecha</th>
                  <th className="py-2 pr-3 font-medium">Concepto</th>
                  <th className="py-2 pr-3 text-right font-medium">Puntos</th>
                  <th className="py-2 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {movimientos.map((m) => (
                  <tr key={m.id} className={m.anulado ? 'text-neutral-400 line-through' : ''}>
                    <td className="py-2 pr-3 tabular-nums">{formatoFecha(m.referencia?.startsWith('jornada:') ? m.referencia.slice(8) : hoyBogota(new Date(m.creado_en)))}</td>
                    <td className="py-2 pr-3">
                      {TIPO[m.tipo] ?? m.tipo}
                      {m.regla && m.tipo !== 'liquidacion_retiro' && m.tipo !== 'vencimiento' ? ` · ${m.regla}` : ''}
                      {m.motivo ? <span className="text-neutral-500"> · {m.motivo}</span> : null}
                      {m.valor_pesos ? <span className="text-neutral-500"> · {formatoCOP(m.valor_pesos)}</span> : null}
                    </td>
                    <td className={`py-2 pr-3 text-right tabular-nums ${m.cantidad < 0 ? 'text-alerta-tinta' : 'text-exito-tinta'}`}>{m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}</td>
                    <td className="py-2">{m.prueba ? <Etiqueta color="azul">Prueba</Etiqueta> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Seccion>
      </div>
    </div>
  );
}
