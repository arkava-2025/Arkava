import type { Metadata } from 'next';
import Link from 'next/link';
import { datosSemana } from '@/lib/db/asistencia';
import { lunesDe, tableroSemana, type EstadoCelda } from '@/lib/asistencia/semana';
import { esFechaValida, formatoFecha, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { restarDias } from '@/lib/reglas/dias';

export const metadata: Metadata = { title: 'Asistencia de la semana — Admin Arkava' };

const ESTILO: Record<EstadoCelda, { clase: string; texto: string }> = {
  a_tiempo: { clase: 'bg-exito-fondo text-exito-tinta', texto: 'A tiempo' },
  tarde: { clase: 'bg-atencion-fondo text-atencion-tinta', texto: 'Tarde' },
  muy_tarde: { clase: 'bg-alerta-fondo text-alerta-tinta', texto: 'Muy tarde' },
  revision: { clase: 'bg-suave text-marca', texto: 'En revisión' },
  ausente: { clase: 'bg-alerta-fondo text-alerta-tinta font-semibold', texto: 'Ausente' },
  permiso: { clase: 'bg-suave text-marca', texto: 'Permiso' },
  opcional: { clase: 'text-neutral-400', texto: 'Opcional' },
  pendiente: { clase: 'text-neutral-400', texto: 'Hoy' },
  futuro: { clase: 'text-neutral-300', texto: '' },
  no_vinculado: { clase: 'text-neutral-300', texto: '—' },
  sin_obra: { clase: 'text-neutral-400', texto: 'Sin obra' },
};
const DIA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default async function Semana({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  await requireAdmin();
  const { fecha } = await searchParams;
  const hoy = hoyBogota();
  const lunes = lunesDe(fecha && esFechaValida(fecha) && fecha <= hoy ? fecha : hoy);
  const dias = Array.from({ length: 7 }, (_, i) => restarDias(lunes, -i));
  const filas = tableroSemana(await datosSemana(dias, hoy));
  const totales = filas.reduce((t, f) => ({ tardes: t.tardes + f.resumen.tardes, ausencias: t.ausencias + f.resumen.ausencias }), { tardes: 0, ausencias: 0 });
  const siguiente = restarDias(lunes, -7);
  return (
    <div className="max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/asistencia" className="text-sm text-neutral-500 hover:text-marca">← Asistencia del día</Link>
          <h1 className="mt-1 text-2xl font-semibold text-tinta">Asistencia de la semana</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {formatoFecha(dias[0])} al {formatoFecha(dias[6])} · {filas.length} personas · {totales.tardes} llegadas tarde · {totales.ausencias} ausencias
          </p>
        </div>
        <nav className="flex gap-2 text-sm">
          <Link href={`/asistencia/semana?fecha=${restarDias(lunes, 7)}`} className="rounded-lg border border-neutral-300 bg-white px-3 py-2 hover:bg-neutral-50">← Anterior</Link>
          {siguiente <= hoy ? (
            <Link href={`/asistencia/semana?fecha=${siguiente}`} className="rounded-lg border border-neutral-300 bg-white px-3 py-2 hover:bg-neutral-50">Siguiente →</Link>
          ) : null}
        </nav>
      </div>

      <div className="mt-5 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="sticky left-0 bg-neutral-50 px-3 py-3 font-medium">Empleado</th>
              {dias.map((d, i) => (
                <th key={d} className={`px-2 py-3 text-center font-medium ${d === hoy ? 'text-marca' : ''}`}>
                  {DIA[i]} {Number(d.slice(8))}
                </th>
              ))}
              <th className="px-2 py-3 text-center font-medium">Días</th>
              <th className="px-2 py-3 text-center font-medium">Tardes</th>
              <th className="px-2 py-3 text-center font-medium">Ausencias</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {filas.map((f) => (
              <tr key={f.empleado_id}>
                <td className="sticky left-0 bg-white px-3 py-2 font-medium">
                  <Link href={`/empleados/${f.empleado_id}`} className="hover:underline">{f.nombre}</Link>
                </td>
                {f.celdas.map((c) => (
                  <td key={c.fecha} className="px-1 py-1.5 text-center">
                    <span
                      title={[ESTILO[c.estado].texto, c.obra, c.entrada && `Entrada ${c.entrada}`, c.salida && `Salida ${c.salida}`, c.sinSalida && 'Sin salida'].filter(Boolean).join(' · ')}
                      className={`inline-block min-w-16 rounded-md px-1.5 py-1 text-xs ${ESTILO[c.estado].clase}`}
                    >
                      {c.entrada ?? ESTILO[c.estado].texto}
                      {c.sinSalida ? <span className="block text-[10px] font-semibold text-alerta-tinta">sin salida</span> : null}
                    </span>
                  </td>
                ))}
                <td className="px-2 py-2 text-center tabular-nums">{f.resumen.trabajados}</td>
                <td className={`px-2 py-2 text-center tabular-nums ${f.resumen.tardes ? 'text-atencion-tinta' : ''}`}>{f.resumen.tardes}</td>
                <td className={`px-2 py-2 text-center tabular-nums ${f.resumen.ausencias ? 'font-semibold text-alerta-tinta' : ''}`}>{f.resumen.ausencias}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-neutral-500">
        Cada casilla muestra la hora de entrada con su color (verde a tiempo, ámbar tarde, rojo muy tarde). Pasa el mouse para ver la obra y la salida. Domingos y festivos sin venir no son falta, ni los días sin obra asignada.
      </p>
    </div>
  );
}
