'use client';

import { useActionState } from 'react';
import { Aviso, BotonPrimario, CampoTexto } from '@/components/panel/ui';
import type { ReglaAlerta } from '@/lib/db/alertas';
import { atender, guardarRegla, type EstadoAlerta } from './acciones';

const Mensaje = ({ e }: { e: EstadoAlerta }) =>
  e.error ? <Aviso>{e.error}</Aviso> : e.exito ? <Aviso tipo="exito">{e.exito}</Aviso> : null;

export const FormAtender = ({ id }: { id: string }) => {
  const [estado, accion] = useActionState<EstadoAlerta, FormData>(atender.bind(null, id), {});
  return (
    <form action={accion} className="flex flex-wrap items-end gap-2">
      <div className="min-w-56 flex-1">
        <CampoTexto etiqueta="Qué se hizo (opcional)" name="nota" maxLength={500} placeholder="Ej. se habló con él; se emitió llamado" />
      </div>
      <BotonPrimario>Marcar atendida</BotonPrimario>
      <div className="w-full"><Mensaje e={estado} /></div>
    </form>
  );
};

export const FormReglaAlerta = ({ r }: { r: ReglaAlerta }) => {
  const [estado, accion] = useActionState<EstadoAlerta, FormData>(guardarRegla.bind(null, r.id), {});
  return (
    <form action={accion} className="flex flex-wrap items-end gap-3 py-2">
      <div className="w-64">
        <p className="text-sm font-medium text-tinta">{r.nombre}</p>
        {r.descripcion ? <p className="text-xs text-neutral-500">{r.descripcion}</p> : null}
      </div>
      <div className="w-24"><CampoTexto etiqueta="Desde" name="umbral" inputMode="numeric" defaultValue={String(r.umbral)} /></div>
      <label className="flex items-center gap-2 pb-2 text-sm text-neutral-700">
        <input type="checkbox" name="activa" defaultChecked={r.activa} /> Activa
      </label>
      <BotonPrimario>Guardar</BotonPrimario>
      <div className="w-full"><Mensaje e={estado} /></div>
    </form>
  );
};
