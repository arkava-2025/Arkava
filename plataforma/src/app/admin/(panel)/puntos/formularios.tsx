'use client';

import { useActionState } from 'react';
import { Aviso, BotonPrimario, CampoTexto } from '@/components/panel/ui';
import type { ReglaPuntos } from '@/lib/db/puntos';
import type { ReglasCanjes } from '@/lib/somos/canjes';
import { ajustar, guardarArranque, guardarCanjes, guardarRegla, type EstadoPuntos } from './acciones';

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

const dm = (mmdd: string) => `${mmdd.slice(3)}/${mmdd.slice(0, 2)}`;

export const FormCanjes = ({ reglas }: { reglas: ReglasCanjes }) => {
  const [estado, accion] = useActionState<EstadoPuntos, FormData>(guardarCanjes, {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <label className="flex items-center gap-2 text-sm text-neutral-700">
        <input type="checkbox" name="habilitados" defaultChecked={reglas.habilitados} /> Los empleados pueden canjear sus puntos desde Somos
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-tinta">Ventanas de canje</span>
        <textarea
          name="ventanas"
          rows={3}
          defaultValue={reglas.ventanas.map((v) => `${dm(v.desde)} - ${dm(v.hasta)}`).join('\n')}
          className="w-full max-w-xs rounded-lg border border-neutral-300 px-3 py-2 font-mono text-sm outline-none focus:border-marca"
        />
        <span className="text-xs text-neutral-500">Una por línea, día/mes: 18/03 - 31/03. Se repiten cada año.</span>
      </label>
      <label className="flex items-center gap-2 text-sm text-neutral-700">
        <input type="checkbox" name="libre_en_tope" defaultChecked={reglas.libre_en_tope} /> Con el saldo en el tope (2.400) se puede canjear en cualquier momento
      </label>
      <div className="w-48">
        <CampoTexto etiqueta="Puntos mínimos para canjear" name="minimo" inputMode="numeric" defaultValue={reglas.minimo === null ? '' : String(reglas.minimo)} ayuda="Vacío = sin mínimo" />
      </div>
      <div><BotonPrimario>Guardar reglas</BotonPrimario></div>
      <Mensaje e={estado} />
    </form>
  );
};
