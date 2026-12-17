import type { Metadata } from 'next';
import Link from 'next/link';
import { Seccion } from '@/components/panel/ui';
import { leerParametro } from '@/lib/db/cierre';
import { reglasDePuntos, saldosDeEmpleados } from '@/lib/db/puntos';
import { leerReglasCanjes } from '@/lib/db/canjes';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { avisoVencimiento } from '@/lib/reglas/calendario';
import { FormArranque, FormCanjes, FormRegla } from './formularios';

export const metadata: Metadata = { title: 'Puntos — Admin Arkava' };

export default async function Puntos() {
  await requireAdmin();
  const [{ saldos, pasivo }, reglas, arranque, canjes] = await Promise.all([saldosDeEmpleados(), reglasDePuntos(), leerParametro<string>('puntos_arranque'), leerReglasCanjes()]);
  const enPrueba = !arranque || arranque > hoyBogota();
  const vence = avisoVencimiento(hoyBogota());
  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold text-tinta">Puntos</h1>
      <p className="mt-1 text-sm text-neutral-500">El sistema los calcula cada noche desde la asistencia. Escala: 1–800 a $150, 801–1.600 a $300, 1.601–2.400 a $500.</p>

      {vence ? (
        <p className="mt-4 rounded-xl border border-marca-pastel/40 bg-suave px-4 py-3 text-sm text-marca">
          <strong>Los puntos de {vence.anio} vencen el 31 de diciembre</strong>
          {vence.dias > 0 ? ` (faltan ${vence.dias} días)` : ' (hoy)'}. En enero el sistema deja todos los saldos en cero y registra cuánto valía lo que venció.
        </p>
      ) : null}

      {enPrueba ? (
        <p className="mt-4 rounded-xl border border-marca-pastel/40 bg-suave px-4 py-3 text-sm text-marca">
          <strong>Modo prueba.</strong> {arranque ? `Los puntos empiezan a contar el ${formatoFecha(arranque)}.` : 'Aún no hay fecha de arranque oficial.'} Mientras tanto se calculan para revisar, pero no cuentan en el saldo de los empleados.
        </p>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-sm text-neutral-500">Pasivo de puntos (si todos canjearan hoy)</p>
          <p className="mt-1 text-2xl font-semibold text-marca">{formatoCOP(pasivo)}</p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-sm text-neutral-500">Empleados con saldo</p>
          <p className="mt-1 text-2xl font-semibold text-tinta">{saldos.filter((s) => s.saldo !== 0).length}</p>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-medium">Empleado</th>
              <th className="px-4 py-3 text-right font-medium">Saldo</th>
              <th className="px-4 py-3 text-right font-medium">Vale hoy</th>
              {enPrueba ? <th className="px-4 py-3 text-right font-medium">En prueba</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {saldos.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3"><Link href={`/puntos/${s.id}`} className="font-medium text-marca hover:underline">{s.nombre}</Link></td>
                <td className={`px-4 py-3 text-right tabular-nums ${s.saldo < 0 ? 'text-red-700' : ''}`}>{s.saldo}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatoCOP(s.valor)}</td>
                {enPrueba ? <td className="px-4 py-3 text-right tabular-nums text-neutral-500">{s.saldoPrueba}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 flex flex-col gap-5">
        <Seccion titulo="Arranque oficial" descripcion="Antes de esta fecha los puntos son de prueba (solo los ve administración). Debe ser hoy o una fecha futura.">
          <FormArranque actual={arranque ?? null} />
        </Seccion>
        <Seccion titulo="Reglas" descripcion="Valores que usa el cierre diario. Los cambios aplican desde el próximo cierre; los días ya cerrados no cambian.">
          <div className="divide-y divide-neutral-100">
            {reglas.filter((r) => ['puntualidad_diaria', 'tardanza_minuto', 'salida_temprana_minuto'].includes(r.codigo)).map((r) => (
              <FormRegla key={r.id} r={r} />
            ))}
          </div>
        </Seccion>
        <Seccion
          titulo="Canje por bono en dinero"
          descripcion="El empleado canjea todo su saldo desde Somos; queda reservado hasta que lo apruebes en Solicitudes y se paga en la siguiente nómina con la escala. Fechas por confirmar con Arkava."
        >
          <FormCanjes reglas={canjes} />
        </Seccion>
      </div>
    </div>
  );
}
