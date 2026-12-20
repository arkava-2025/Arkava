'use client';

import { useActionState } from 'react';
import { Aviso, BotonPrimario } from '@/components/panel/ui';
import { HojaPines } from '@/components/panel/hoja-pines';
import type { EstadoPinEmpleado } from '@/lib/db/empleados';
import { generarPines, type EstadoPines } from './acciones';

const ETIQUETA = { sin_pin: 'Sin PIN', temporal: 'PIN inicial (cédula)', propio: 'PIN propio' } as const;

export const FormPines = ({ empleados }: { empleados: EstadoPinEmpleado[] }) => {
  const [estado, accion] = useActionState<EstadoPines, FormData>(generarPines, {});
  if (estado.pines) {
    return (
      <div className="flex flex-col gap-4">
        {estado.fallidos?.length ? (
          <div className="print:hidden">
            <Aviso>No se pudo cambiar el PIN de: {estado.fallidos.join(', ')}. Conservan el anterior; inténtalo de nuevo con ellos.</Aviso>
          </div>
        ) : null}
        <HojaPines pines={estado.pines} />
      </div>
    );
  }
  return (
    <form action={accion} className="flex flex-col gap-4">
      <p className="text-sm text-neutral-600">
        Por defecto están marcados quienes no tienen PIN. Si alguien olvidó el PIN que eligió, márcalo: vuelve a quedar con los últimos 4 de su cédula.
      </p>
      <ul className="grid gap-1 rounded-2xl border border-neutral-200 bg-white p-4 text-sm sm:grid-cols-2">
        {empleados.map((e) => (
          <li key={e.id}>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="empleado" value={e.id} defaultChecked={e.pin === 'sin_pin'} />
              <span>{e.nombre}</span>
              <span className={`text-xs ${e.pin === 'propio' ? 'text-neutral-400' : 'text-marca'}`}>· {ETIQUETA[e.pin]}</span>
            </label>
          </li>
        ))}
      </ul>
      <label className="flex items-start gap-2 text-sm text-neutral-700">
        <input type="checkbox" name="confirmo" className="mt-1" />
        Entiendo que los elegidos quedan con el PIN inicial (últimos 4 de su cédula) y el que tenían deja de servir (en la tablet y en Somos).
      </label>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <div><BotonPrimario pendiente="Generando…">Generar PIN e imprimir hoja</BotonPrimario></div>
    </form>
  );
};
