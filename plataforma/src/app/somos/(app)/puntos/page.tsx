import type { Metadata } from 'next';
import { Puntos, Tarjeta } from '@/components/somos/piezas';
import { movimientosEmpleado, resumenEmpleado } from '@/lib/db/somos';
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha } from '@/lib/fechas';
import { requireEmpleado } from '@/lib/guardias';
import { valorPuntos } from '@/lib/reglas/valor';
import { historialEmpleado } from '@/lib/somos/puntos';

export const metadata: Metadata = { title: 'Mis puntos — Somos Arkava' };

export default async function MisPuntos() {
  const empleado = await requireEmpleado();
  const [resumen, movimientos] = await Promise.all([resumenEmpleado(empleado.id), movimientosEmpleado(empleado.id)]);
  const historial = historialEmpleado(movimientos);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold text-tinta">Mis puntos</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Saldo <strong>{resumen.saldo}</strong> · valen hoy <strong>{formatoCOP(valorPuntos(resumen.saldo, resumen.escala))}</strong>
        </p>
      </div>
      <Tarjeta titulo="Cómo se ganan">
        <ul className="space-y-1 text-sm text-neutral-700">
          <li>Llegar hasta 10 minutos después de la hora de entrada y marcar la salida: <strong>+10</strong> por día.</li>
          <li>Llegar entre 10 y 20 minutos tarde: no suma ni resta.</li>
          <li>Llegar más de 20 minutos tarde o salir antes sin permiso: resta 1 por minuto, máximo 10.</li>
          <li>Domingos y festivos suman si trabajas a tiempo y nunca restan.</li>
          <li>El tope es 2.400 puntos y vencen el 31 de diciembre.</li>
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
