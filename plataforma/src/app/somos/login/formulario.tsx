'use client';

import { useActionState } from 'react';
import { AlertaError, BotonEnviar, Campo } from '@/components/acceso';
import { iniciarSesion, type EstadoLogin } from './acciones';

export const FormularioLogin = ({ next }: { next: string }) => {
  const [estado, accion] = useActionState<EstadoLogin, FormData>(iniciarSesion, {});
  return (
    <form action={accion} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Campo etiqueta="Cédula" name="documento" inputMode="numeric" autoComplete="username" required />
      <Campo
        etiqueta="PIN (últimos 4 de tu cédula)"
        name="pin"
        type="password"
        inputMode="numeric"
        pattern="\d{4}"
        maxLength={4}
        autoComplete="current-password"
        required
      />
      <AlertaError mensaje={estado.error} />
      <BotonEnviar texto="Entrar" pendiente="Entrando…" />
    </form>
  );
};
