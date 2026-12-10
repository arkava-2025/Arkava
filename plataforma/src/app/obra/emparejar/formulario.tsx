'use client';

import { useActionState } from 'react';
import { AlertaError, BotonEnviar, Campo } from '@/components/acceso';
import { emparejar, type EstadoEmparejar } from './acciones';

export const FormularioEmparejar = () => {
  const [estado, accion] = useActionState<EstadoEmparejar, FormData>(emparejar, {});
  return (
    <form action={accion} className="flex flex-col gap-4">
      <Campo
        etiqueta="Código de emparejamiento"
        name="codigo"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={12}
        required
      />
      <AlertaError mensaje={estado.error} />
      <BotonEnviar texto="Emparejar tablet" pendiente="Emparejando…" />
    </form>
  );
};
