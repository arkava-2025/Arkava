'use server';

import { redirect } from 'next/navigation';
import { verificarSecreto } from '@/lib/credenciales';
import { buscarAdminPorEmail, confirmarIntentoAdmin, reservarIntentoAdmin } from '@/lib/db/identidad';
import { resolverLoginAdmin } from '@/lib/login-admin';
import { safeNext } from '@/lib/safe-next';
import { borrarCookie, guardarCookieSesion } from '@/lib/sesion';

export interface EstadoLogin {
  error?: string;
}

export const iniciarSesion = async (_previo: EstadoLogin, datos: FormData): Promise<EstadoLogin> => {
  const resultado = await resolverLoginAdmin(
    { email: String(datos.get('email') ?? ''), password: String(datos.get('password') ?? '') },
    {
      buscar: buscarAdminPorEmail,
      verificar: verificarSecreto,
      reservarIntento: reservarIntentoAdmin,
      confirmarIntento: confirmarIntentoAdmin,
    },
  );
  if (!resultado.ok) return { error: resultado.error };

  await guardarCookieSesion({ sub: resultado.admin.id, portal: 'admin', v: resultado.admin.sesion_version });
  redirect(safeNext(datos.get('next')));
};

export const cerrarSesion = async (): Promise<void> => {
  await borrarCookie('admin');
  redirect('/login');
};
