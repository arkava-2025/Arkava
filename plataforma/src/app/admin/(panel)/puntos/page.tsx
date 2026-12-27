import type { Metadata } from 'next';
import Link from 'next/link';
import { Seccion } from '@/components/panel/ui';
import { leerParametro } from '@/lib/db/cierre';
import { escalaVigente, reglasDePuntos, saldosDeEmpleados } from '@/lib/db/puntos';
import { listarEmpleados } from '@/lib/db/empleados';
import { tramosConAcumulado, valorPuntos } from '@/lib/reglas/valor';
import { textoVentana, TOPE_PUNTOS } from '@/lib/somos/canjes';
import { leerReglasCanjes } from '@/lib/db/canjes';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { avisoVencimiento } from '@/lib/reglas/calendario';
import { FormArranque, FormCanjes, FormRegla } from './formularios';

export const metadata: Metadata = { title: 'Puntos — Admin Arkava' };

export default async function Puntos() {
  await requireAdmin();
  const [{ saldos, pasivo }, reglas, arranque, canjes, escala, empleados] = await Promise.all([
    saldosDeEmpleados(),
    reglasDePuntos(),
    leerParametro<string>('puntos_arranque'),
    leerReglasCanjes(),
    escalaVigente(),
    listarEmpleados(),
  ]);
  const maximo = valorPuntos(TOPE_PUNTOS, escala);
  const regla = (codigo: string) => reglas.find((r) => r.codigo === codigo);
  const activos = empleados.filter((e) => e.estado === 'activo').length;
  const enPrueba = !arranque || arranque > hoyBogota();
  const vence = avisoVencimiento(hoyBogota());
  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-semibold text-tinta">Puntos</h1>
      <p className="mt-1 text-sm text-neutral-500">El sistema los calcula cada noche desde la asistencia.</p>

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

      <section className="mt-3 rounded-2xl border border-neutral-200 bg-white p-4">
        <h2 className="font-semibold text-tinta">Valor y topes</h2>
        <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,22rem)_1fr]">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="py-1 font-medium">Puntos</th>
                <th className="py-1 text-right font-medium">Por punto</th>
                <th className="py-1 text-right font-medium">Acumulado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 tabular-nums">
              {tramosConAcumulado(escala).map((t) => (
                <tr key={t.desde}>
                  <td className="py-1.5">
                    {t.desde.toLocaleString('es-CO')} – {t.hasta.toLocaleString('es-CO')}
                  </td>
                  <td className="py-1.5 text-right">{formatoCOP(t.valor_por_punto)}</td>
                  <td className="py-1.5 text-right font-medium text-tinta">{formatoCOP(t.acumulado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="space-y-1.5 text-sm text-neutral-700">
            <li>
              <strong>Tope: {TOPE_PUNTOS.toLocaleString('es-CO')} puntos.</strong> En el tope los puntos nuevos no suman hasta que el empleado canjee.
            </li>
            <li>
              <strong>Máximo por canje: {formatoCOP(maximo)}.</strong> Se canjea todo el saldo, queda en cero y la escala vuelve a empezar.
            </li>
            <li>
              Si los {activos} empleados activos llegaran al tope: <strong>{formatoCOP(maximo * activos)}</strong>.
            </li>
            <li>
              Se gana {regla('puntualidad_diaria')?.puntos ?? 0} por día a tiempo con salida marcada; la tardanza resta {Math.abs(regla('tardanza_minuto')?.puntos ?? 0)} por minuto
              (hasta {regla('tardanza_minuto')?.tope ?? '—'}) y la salida temprana {Math.abs(regla('salida_temprana_minuto')?.puntos ?? 0)} por minuto (hasta {regla('salida_temprana_minuto')?.tope ?? '—'}).
            </li>
            <li>
              Canje {canjes.habilitados ? 'encendido' : 'apagado'}
              {canjes.ventanas.length ? `; ventanas: ${canjes.ventanas.map(textoVentana).join(' · ')}` : ''}
              {canjes.libre_en_tope ? '; en el tope, en cualquier momento' : ''}
              {canjes.minimo ? `; mínimo ${canjes.minimo.toLocaleString('es-CO')} puntos` : ''}. Se paga en la siguiente nómina.
            </li>
            <li>Vencen el 31 de diciembre. Al retiro se liquidan con la escala en la siguiente nómina.</li>
          </ul>
        </div>
      </section>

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
                <td className={`px-4 py-3 text-right tabular-nums ${s.saldo < 0 ? 'text-alerta-tinta' : ''}`}>{s.saldo}</td>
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
