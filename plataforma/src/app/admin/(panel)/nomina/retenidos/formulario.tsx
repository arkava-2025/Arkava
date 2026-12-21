'use client';

import { useActionState } from 'react';
import { CampoDinero } from '@/components/campo-dinero';
import { Aviso, BotonPrimario, CampoSelect, CampoTexto } from '@/components/panel/ui';
import { devolver, type EstadoRetenido } from './acciones';

export const FormDevolucion = ({ cuentas, periodos }: { cuentas: [string, string][]; periodos: [string, string][] }) => {
  const [estado, accion] = useActionState<EstadoRetenido, FormData>(devolver, {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <CampoSelect etiqueta="Persona y obra" name="cuenta" vacio="Elige…" opciones={cuentas} defaultValue="" required />
        <CampoSelect etiqueta="Se paga en el periodo" name="periodo_id" opciones={periodos} required />
        <CampoDinero etiqueta="Monto" name="monto" required />
        <CampoTexto etiqueta="Detalle" name="detalle" maxLength={120} placeholder="Ej. Fin de obra" />
      </div>
      <div><BotonPrimario>Programar devolución</BotonPrimario></div>
      {estado.error ? <Aviso>{estado.error}</Aviso> : estado.exito ? <Aviso tipo="exito">{estado.exito}</Aviso> : null}
    </form>
  );
};
