'use client';

import { useActionState } from 'react';
import { Aviso, BotonPrimario, CampoTexto } from '@/components/panel/ui';
import type { EstadoFormulario } from '../empleados/estado-formulario';
import { agregar } from './acciones';

export const FormularioFestivo = () => {
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(agregar, {});
  return (
    <form action={accion} className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
      <CampoTexto etiqueta="Fecha" name="fecha" type="date" defaultValue={estado.valores?.fecha} error={estado.errores?.fecha} required />
      <CampoTexto etiqueta="Nombre" name="nombre" placeholder="Ej. Día cívico" defaultValue={estado.valores?.nombre} error={estado.errores?.nombre} required />
      <BotonPrimario>Agregar</BotonPrimario>
      {estado.error ? <div className="sm:col-span-3"><Aviso>{estado.error}</Aviso></div> : null}
      {estado.exito ? <div className="sm:col-span-3"><Aviso tipo="exito">{estado.exito}</Aviso></div> : null}
    </form>
  );
};
