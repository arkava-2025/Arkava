'use client';

import { useActionState } from 'react';
import { Aviso, BotonPrimario } from '@/components/panel/ui';
import { cargar, type EstadoCaspete } from './acciones';

export const FormCaspete = ({ periodoId }: { periodoId: string }) => {
  const [estado, accion] = useActionState<EstadoCaspete, FormData>(cargar.bind(null, periodoId), {});
  return (
    <form action={accion} className="flex flex-col gap-2">
      <textarea
        name="texto"
        rows={6}
        className="w-full rounded-lg border border-neutral-300 px-3 py-2 font-mono text-sm outline-none focus:border-marca"
        placeholder={'Una persona por línea: cédula;monto;detalle (opcional)\n1036000000;35.000;Almuerzos semana 1'}
      />
      <div><BotonPrimario pendiente="Cargando…">Cargar caspete</BotonPrimario></div>
      {estado.error ? <Aviso>{estado.error}</Aviso> : estado.exito ? <Aviso tipo="exito">{estado.exito}</Aviso> : null}
    </form>
  );
};
