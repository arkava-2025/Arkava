'use client';

import { useActionState } from 'react';
import { Aviso, BotonPrimario, CampoTexto } from '@/components/panel/ui';
import type { ReglaPuntos } from '@/lib/db/puntos';
import { ajustar, guardarArranque, guardarRegla, type EstadoPuntos } from './acciones';

const Mensaje = ({ e }: { e: EstadoPuntos }) =>
  e.error ? <Aviso>{e.error}</Aviso> : e.exito ? <Aviso tipo="exito">{e.exito}</Aviso> : null;

export const FormArranque = ({ actual }: { actual: string | null }) => {
  const [estado, accion] = useActionState<EstadoPuntos, FormData>(guardarArranque, {});
  return (
    <form action={accion} className="flex flex-wrap items-end gap-3">
      <div className="w-48">
        <CampoTexto etiqueta="Fecha de arranque oficial" name="arranque" type="date" defaultValue={actual ?? ''} />
      </div>
      <BotonPrimario>Guardar</BotonPrimario>
      <div className="w-full"><Mensaje e={estado} /></div>
    </form>
  );
};

export const FormRegla = ({ r }: { r: ReglaPuntos }) => {
  const [estado, accion] = useActionState<EstadoPuntos, FormData>(guardarRegla.bind(null, r.id), {});
  return (
    <form action={accion} className="flex flex-wrap items-end gap-3 py-2">
      <p className="w-48 text-sm font-medium text-tinta">{r.nombre}</p>
      <div className="w-28"><CampoTexto etiqueta={r.codigo === 'puntualidad_diaria' ? 'Puntos' : 'Por minuto'} name="puntos" inputMode="numeric" defaultValue={String(r.puntos)} /></div>
      {r.codigo !== 'puntualidad_diaria' ? <div className="w-28"><CampoTexto etiqueta="Tope" name="tope" inputMode="numeric" defaultValue={r.tope === null ? '' : String(r.tope)} /></div> : null}
      <BotonPrimario>Guardar</BotonPrimario>
      <div className="w-full"><Mensaje e={estado} /></div>
    </form>
  );
};

export const FormAjuste = ({ empleadoId }: { empleadoId: string }) => {
  const [estado, accion] = useActionState<EstadoPuntos, FormData>(ajustar.bind(null, empleadoId), {});
  return (
    <form action={accion} className="grid gap-3 sm:grid-cols-[8rem_1fr_auto] sm:items-end">
      <CampoTexto etiqueta="Puntos (+ / −)" name="cantidad" inputMode="numeric" placeholder="Ej. 20 o -10" required />
      <CampoTexto etiqueta="Motivo (lo verá el empleado)" name="motivo" required />
      <BotonPrimario>Registrar ajuste</BotonPrimario>
      <div className="sm:col-span-3"><Mensaje e={estado} /></div>
    </form>
  );
};
