'use client';

import { useActionState } from 'react';
import { Aviso, BotonPrimario } from '@/components/panel/ui';
import { HojaPines } from '@/components/panel/hoja-pines';
import type { EstadoPinEmpleado } from '@/lib/db/empleados';
import { generarPines, type EstadoPines } from './acciones';

export const FormPines = ({ empleados }: { empleados: EstadoPinEmpleado[] }) => {
  const [estado, accion] = useActionState<EstadoPines, FormData>(generarPines, {});
  if (estado.pines) {
    return <HojaPines pines={estado.pines} />;
  }
  return (
    <form action={accion} className="flex flex-col gap-4">
      <p className="text-sm text-neutral-600">
        El PIN de cada persona son siempre los últimos 4 dígitos de su cédula. Esta hoja solo los imprime para entregar en mano.
      </p>
      <ul className="grid gap-1 rounded-2xl border border-neutral-200 bg-white p-4 text-sm sm:grid-cols-2">
        {empleados.map((e) => (
          <li key={e.id}>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="empleado" value={e.id} defaultChecked />
              <span>{e.nombre}</span>
            </label>
          </li>
        ))}
      </ul>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <div><BotonPrimario pendiente="Preparando…">Imprimir hoja</BotonPrimario></div>
    </form>
  );
};
