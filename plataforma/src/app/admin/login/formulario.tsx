'use client';

import { useActionState } from 'react';
import { AlertaError, BotonEnviar, Campo } from '@/components/acceso';
import { iniciarSesion, type EstadoLogin } from './acciones';

export const FormularioLogin = ({ next }: { next: string }) => {
  const [estado, accion] = useActionState<EstadoLogin, FormData>(iniciarSesion, {});
  return (
    <form action={accion} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Campo etiqueta="Correo" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      <Campo etiqueta="Contraseña" name="password" type="password" autoComplete="current-password" required />
      <AlertaError mensaje={estado.error} />
      <BotonEnviar texto="Entrar" pendiente="Entrando…" />
    </form>
  );
};
