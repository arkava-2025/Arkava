import type { Metadata } from 'next';
import Link from 'next/link';
import { IconoSenal } from '@/components/panel/iconos';
import { Seccion } from '@/components/panel/ui';
import { contarAlertas, ESTADOS_ALERTA, listarAlertas, reglasDeAlertas, type EstadoAlerta } from '@/lib/db/alertas';
import { requireAdmin } from '@/lib/guardias';
import { vista } from './acciones';
import { FormAtender, FormReglaAlerta } from './formularios';

export const metadata: Metadata = { title: 'Alertas — Admin Arkava' };

const TITULO: Record<EstadoAlerta, string> = { nueva: 'Nuevas', vista: 'Vistas', atendida: 'Atendidas', retirada: 'Retiradas' };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesLargo = (periodo: string) => `${MESES[Number(periodo.slice(5, 7)) - 1]} de ${periodo.slice(0, 4)}`;

export default async function Alertas({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  await requireAdmin();
  const { estado: crudo } = await searchParams;
  const estado = ESTADOS_ALERTA.find((e) => e === crudo) ?? 'nueva';
  const [alertas, cuentas, reglas] = await Promise.all([listarAlertas(estado), contarAlertas(), reglasDeAlertas()]);
  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold text-tinta">Alertas</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Cada noche el sistema cuenta, por empleado y por mes, tardanzas, ausencias, salidas sin marcar y avances reportados de más. Al llegar al
        número de cada regla aparece una alerta. Si el conteo baja (por ejemplo, se justificó una ausencia), la alerta se retira sola.
      </p>

      <nav aria-label="Estado" className="mt-5 flex flex-wrap gap-2">
        {ESTADOS_ALERTA.map((e) => (
          <Link
            key={e}
            href={e === 'nueva' ? '/alertas' : `/alertas?estado=${e}`}
            aria-current={e === estado ? 'page' : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${e === estado ? 'bg-marca text-white' : 'border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'}`}
          >
            {TITULO[e]} ({cuentas[e]})
          </Link>
        ))}
      </nav>

      <div className="mt-4 flex flex-col gap-3">
        {alertas.length === 0 ? (
          <p className="rounded-2xl border border-neutral-200 bg-white px-5 py-6 text-sm text-neutral-500">No hay alertas {TITULO[estado].toLowerCase()}.</p>
        ) : (
          alertas.map((a) => (
            <article key={a.id} className={`rounded-2xl border bg-white p-4 ${a.estado === 'nueva' ? 'border-alerta-borde shadow-[0_1px_3px_rgba(140,29,24,0.08)]' : 'border-neutral-200'}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="flex items-baseline gap-2 text-sm">
                  {a.estado === 'nueva' ? <IconoSenal tono="alerta" className="h-4 w-4 translate-y-0.5 text-alerta" /> : null}
                  <span>
                  <Link href={`/empleados/${a.empleado_id}`} className="font-semibold text-marca hover:underline">{a.empleado}</Link>
                  {' · '}
                  {a.regla}: <strong>{a.conteo}</strong> en {mesLargo(a.periodo)} <span className="text-neutral-500">(alerta desde {a.umbral})</span>
                  </span>
                </p>
                {a.estado === 'nueva' ? (
                  <form action={vista.bind(null, a.id)}>
                    <button type="submit" className="accion accion-neutra text-xs">Marcar vista</button>
                  </form>
                ) : null}
              </div>
              {a.nota ? <p className="mt-1 text-sm text-neutral-600">Nota: {a.nota}</p> : null}
              {a.estado === 'nueva' || a.estado === 'vista' ? <div className="mt-3"><FormAtender id={a.id} /></div> : null}
            </article>
          ))
        )}
      </div>

      <div className="mt-6">
        <Seccion titulo="Reglas" descripcion="A partir de cuántas veces en el mismo mes aparece la alerta. Los cambios aplican desde el próximo cierre.">
          <div className="divide-y divide-neutral-100">
            {reglas.map((r) => (
              <FormReglaAlerta key={r.id} r={r} />
            ))}
          </div>
        </Seccion>
      </div>
    </div>
  );
}
