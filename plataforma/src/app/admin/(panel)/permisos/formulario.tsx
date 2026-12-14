'use client';

import { useActionState, useState } from 'react';
import { Aviso, BotonPrimario, CampoSelect, CampoTexto } from '@/components/panel/ui';
import { ETIQUETA_PERMISO, TIPOS_PERMISO } from '@/lib/reglas/permisos';
import { registrar, type EstadoPermiso } from './acciones';

export const FormPermiso = ({ empleados, hoy }: { empleados: [string, string][]; hoy: string }) => {
  const [estado, accion] = useActionState<EstadoPermiso, FormData>(registrar, {});
  const [tipo, setTipo] = useState('dias');
  const e = estado.errores;
  return (
    <form action={accion} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <CampoSelect etiqueta="Empleado" name="empleado_id" vacio="Elige…" opciones={empleados} defaultValue="" error={e?.empleado_id} />
        <CampoSelect etiqueta="Tipo" name="tipo" opciones={TIPOS_PERMISO.map((t) => [t, ETIQUETA_PERMISO[t]])} value={tipo} onChange={(ev) => setTipo(ev.target.value)} error={e?.tipo} />
        <CampoTexto etiqueta={tipo === 'dias' ? 'Desde' : 'Fecha'} name="fecha_inicio" type="date" defaultValue={hoy} error={e?.fecha_inicio} required />
        {tipo === 'dias' ? (
          <CampoTexto etiqueta="Hasta" name="fecha_fin" type="date" defaultValue={hoy} error={e?.fecha_fin} />
        ) : (
          <CampoTexto etiqueta={tipo === 'salida_temprana' ? 'Sale a las' : 'Llega a las'} name="hora" type="time" error={e?.hora} required />
        )}
        <div className="sm:col-span-2">
          <CampoTexto etiqueta="Motivo" name="motivo" error={e?.motivo} required />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-neutral-700">
        <input type="checkbox" name="remunerado" /> Remunerado
      </label>
      {estado.exito ? <Aviso tipo="exito">{estado.exito}</Aviso> : null}
      <div><BotonPrimario>Registrar permiso</BotonPrimario></div>
    </form>
  );
};
