'use client';

import { useActionState } from 'react';
import { AlertaError, BotonEnviar, Campo } from '@/components/acceso';
import { cambiarPin, type EstadoPin } from './acciones';

export const FormularioPin = ({ temporal }: { temporal: boolean }) => {
  const [estado, accion] = useActionState<EstadoPin, FormData>(cambiarPin, {});
  const pin = { type: 'password', inputMode: 'numeric' as const, pattern: '[0-9]{4}', maxLength: 4, required: true, autoComplete: 'off' };
  return (
    <form action={accion} className="flex flex-col gap-4">
      {temporal ? null : <Campo etiqueta="PIN actual" name="actual" {...pin} />}
      <Campo etiqueta="PIN nuevo (4 dígitos)" name="nuevo" {...pin} />
      <Campo etiqueta="Repite el PIN nuevo" name="confirmacion" {...pin} />
      <AlertaError mensaje={estado.error} />
      <BotonEnviar texto="Guardar PIN" pendiente="Guardando…" />
    </form>
  );
};
