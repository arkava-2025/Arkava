import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta, Seccion } from '@/components/panel/ui';
import { lunesDe } from '@/lib/asistencia/semana';
import { listarParametros, listarPeriodos } from '@/lib/db/nomina';
import { ESTADO_PERIODO } from '@/lib/nomina/etiquetas';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { restarDias } from '@/lib/reglas/dias';
import { FormAbrir } from './formularios';

export const metadata: Metadata = { title: 'Nómina — Admin Arkava' };
// Abrir un periodo calcula todas las colillas.
export const maxDuration = 300;

export default async function Nomina() {
  await requireAdmin();
  const [periodos, parametros] = await Promise.all([listarPeriodos(), listarParametros()]);
  const hoy = hoyBogota();
  const vigente = parametros.find((p) => p.vigente_desde <= hoy);
  // El siguiente al último; si no hay, la catorcena que terminó más recientemente.
  const sugerido = periodos[0] ? restarDias(periodos[0].fin, -1) : restarDias(lunesDe(hoy), 14);
  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-tinta">Nómina</h1>
          <p className="mt-1 text-sm text-neutral-500">Catorcenas de lunes a domingo. Cada colilla se pre-carga desde la asistencia, los avances medidos y las tarifas; tú la revisas y la apruebas.</p>
        </div>
        <nav className="flex flex-wrap gap-2">
          {[['/nomina/prestamos', 'Préstamos'], ['/nomina/retenidos', 'Retenidos'], ['/nomina/costos', 'Costos por obra'], ['/nomina/parametros', 'Parámetros']].map(([href, texto]) => (
            <Link key={href} href={href} className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50">{texto}</Link>
          ))}
        </nav>
      </div>

      {!vigente?.confirmado || vigente.seguridad_social_periodo === null ? (
        <p className="mt-4 rounded-xl border border-marca-pastel/40 bg-suave px-4 py-3 text-sm text-marca">
          {!vigente?.confirmado ? <strong>Los parámetros legales (salario mínimo, auxilio, recargos) están por confirmar con el contador. </strong> : null}
          {vigente?.seguridad_social_periodo === null ? 'La seguridad social por catorcena está vacía: no se está descontando. ' : null}
          <Link href="/nomina/parametros" className="underline">Revisar parámetros</Link>
        </p>
      ) : null}

      <div className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        {periodos.length === 0 ? (
          <p className="px-5 py-6 text-sm text-neutral-500">Aún no hay periodos. Abre el primero abajo.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Periodo</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 text-right font-medium">Personas</th>
                <th className="px-4 py-3 text-right font-medium">Neto</th>
                <th className="px-4 py-3 text-right font-medium">vs. anterior</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {periodos.map((p, i) => {
                const anterior = periodos[i + 1];
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3"><Link href={`/nomina/${p.id}`} className="font-medium text-marca hover:underline">{formatoFecha(p.inicio)} al {formatoFecha(p.fin)}</Link></td>
                    <td className="px-4 py-3"><Etiqueta color={ESTADO_PERIODO[p.estado].color}>{ESTADO_PERIODO[p.estado].texto}</Etiqueta></td>
                    <td className="px-4 py-3 text-right tabular-nums">{p.personas}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{formatoCOP(p.neto)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-neutral-500">{anterior ? `${p.neto >= anterior.neto ? '+' : '−'}${formatoCOP(Math.abs(p.neto - anterior.neto))}` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-6">
        <Seccion titulo="Abrir periodo" descripcion="Crea la catorcena y calcula la colilla de cada persona con lo que ya registra la plataforma.">
          <FormAbrir sugerido={sugerido} />
        </Seccion>
      </div>
    </div>
  );
}
