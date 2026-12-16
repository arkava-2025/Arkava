import type { Metadata } from 'next';
import { Tarjeta } from '@/components/somos/piezas';
import { saldosRetenidos } from '@/lib/db/nomina-cargos';
import { listarPrestamos } from '@/lib/db/prestamos';
import { colillasEmpleado } from '@/lib/db/somos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { TIPO_PRESTAMO } from '@/lib/nomina/etiquetas';

export const metadata: Metadata = { title: 'Mis pagos — Somos Arkava' };

export default async function MisPagos() {
  const empleado = await requireEmpleado();
  const [colillas, prestamos, retenidos] = await Promise.all([colillasEmpleado(empleado.id), listarPrestamos({ empleadoId: empleado.id, estados: ['activo'] }), saldosRetenidos(empleado.id)]);
  const deudas = prestamos.filter((p) => p.saldo > 0);
  const conRetenido = retenidos.filter((r) => r.saldo > 0);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-tinta">Mis pagos</h1>
        <p className="mt-1 text-sm text-neutral-600">Tus colillas de nómina y lo que tienes por descontar o por recibir.</p>
      </div>

      <Tarjeta titulo="Colillas">
        {colillas.length === 0 ? (
          <p className="text-sm text-neutral-500">Todavía no tienes colillas cerradas en la plataforma.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {colillas.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>
                  <span className="font-medium text-tinta">
                    {formatoFecha(c.inicio)} al {formatoFecha(c.fin)}
                  </span>
                  <span className="block text-xs text-neutral-500">
                    Recibes {formatoCOP(c.neto)}
                    {c.pagado ? ' · pagado' : ' · por pagar'}
                  </span>
                </span>
                <a href={`/pagos/${c.id}`} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-marca hover:bg-neutral-50">
                  Ver PDF
                </a>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta titulo="Préstamos y adelantos">
        {deudas.length === 0 ? (
          <p className="text-sm text-neutral-500">No tienes nada por descontar.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {deudas.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <span>
                  <span className="font-medium text-tinta">
                    {TIPO_PRESTAMO[p.tipo]} · {p.motivo}
                  </span>
                  <span className="block text-xs text-neutral-500">
                    De {formatoCOP(p.monto)}
                    {p.cuota ? ` · cuota de ${formatoCOP(p.cuota)} por nómina` : ' · se descuenta en la siguiente nómina'}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold tabular-nums text-tinta">{formatoCOP(p.saldo)}</span>
                  <span className="block text-xs text-neutral-500">por descontar</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      {conRetenido.length ? (
        <Tarjeta titulo="Retenido">
          <p className="mb-2 text-xs text-neutral-500">Lo que se guarda de tu destajo en cada obra; se te devuelve al terminarla.</p>
          <ul className="divide-y divide-neutral-100">
            {conRetenido.map((r) => (
              <li key={r.proyecto_id ?? 'excel'} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="font-medium text-tinta">{r.proyecto_id ? r.obra : 'Saldo anterior'}</span>
                <span className="font-semibold tabular-nums text-tinta">{formatoCOP(r.saldo)}</span>
              </li>
            ))}
          </ul>
        </Tarjeta>
      ) : null}
    </div>
  );
}
