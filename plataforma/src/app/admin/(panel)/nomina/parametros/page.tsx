import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { listarParametros } from '@/lib/db/nomina';
import { leerReglasAdelantos } from '@/lib/db/prestamos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { FormAdelantos, FormParametros } from '../formularios';

export const metadata: Metadata = { title: 'Parámetros de nómina — Admin Arkava' };
const pct = (n: number) => `${Math.round(n * 10000) / 100} %`;

export default async function Parametros() {
  await requireAdmin();
  const [parametros, adelantos] = await Promise.all([listarParametros(), leerReglasAdelantos()]);
  const hoy = hoyBogota();
  const vigente = parametros.find((p) => p.vigente_desde <= hoy) ?? null;
  return (
    <div className="max-w-5xl">
      <Link href="/nomina" className="text-sm text-neutral-500 hover:text-marca">← Nómina</Link>
      <h1 className="mt-2 text-2xl font-semibold text-tinta">Parámetros de nómina</h1>
      <p className="mt-1 text-sm text-neutral-500">Valores por vigencia (la ley los cambia por etapas). Cada periodo usa la vigencia que corresponde a sus fechas. Valídalos con el contador y márcalos como confirmados.</p>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-3 py-3 font-medium">Desde</th>
              <th className="px-3 py-3 text-right font-medium">Mínimo</th>
              <th className="px-3 py-3 text-right font-medium">Auxilio</th>
              <th className="px-3 py-3 text-right font-medium">Seg. social</th>
              <th className="px-3 py-3 text-right font-medium">Dominical</th>
              <th className="px-3 py-3 text-right font-medium">Festivo</th>
              <th className="px-3 py-3 text-right font-medium">Extra</th>
              <th className="px-3 py-3 text-right font-medium">Retenido</th>
              <th className="px-3 py-3 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {parametros.map((p) => (
              <tr key={p.id} className={p.id === vigente?.id ? 'bg-suave/50' : ''}>
                <td className="px-3 py-2.5">{formatoFecha(p.vigente_desde)}{p.id === vigente?.id ? ' (vigente)' : ''}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatoCOP(p.smmlv)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatoCOP(p.auxilio_transporte_mes)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{p.seguridad_social_periodo === null ? 'No se descuenta' : formatoCOP(p.seguridad_social_periodo)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{pct(p.recargo_dominical)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{pct(p.recargo_festivo)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{pct(p.recargo_extra_diurna)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{pct(p.porcentaje_retenido)}</td>
                <td className="px-3 py-2.5">{p.confirmado ? <Etiqueta color="verde">Confirmado</Etiqueta> : <Etiqueta color="ambar">Por confirmar</Etiqueta>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-6">
        <Seccion titulo="Agregar o corregir una vigencia" descripcion="Si la fecha ya existe, se reemplazan sus valores. Viene llenado con la vigencia actual.">
          <FormParametros base={vigente} />
        </Seccion>
      </div>
      <div className="mt-6">
        <Seccion titulo="Préstamos desde Somos" descripcion="Reglas de la empresa (no legales). Cada préstamo lo aprueba admin en Solicitudes y se descuenta completo en la siguiente nómina.">
          <FormAdelantos reglas={adelantos} />
        </Seccion>
      </div>
    </div>
  );
}
