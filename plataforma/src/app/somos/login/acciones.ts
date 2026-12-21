'use server';

import { redirect } from 'next/navigation';
import { clienteIp } from '@/lib/cliente-ip';
import { verificarPinCedula } from '@/lib/empleados/pin';
import {
  buscarEmpleadoPorDocumento,
  confirmarIntentoPin,
  liberarIntentoIp,
  reservarIntentoIp,
  reservarIntentoPin,
} from '@/lib/db/identidad';
import { resolverLoginSomos } from '@/lib/login-somos';
import { safeNext } from '@/lib/safe-next';
import { borrarCookie, guardarCookieSesion } from '@/lib/sesion';

export interface EstadoLogin {
  error?: string;
}

export const iniciarSesion = async (_previo: EstadoLogin, datos: FormData): Promise<EstadoLogin> => {
  const resultado = await resolverLoginSomos(
    {
      documento: String(datos.get('documento') ?? ''),
      pin: String(datos.get('pin') ?? ''),
      ip: await clienteIp(),
    },
    {
      buscar: buscarEmpleadoPorDocumento,
      verificar: async (pin, documento) => verificarPinCedula(pin, documento),
      reservarIntento: reservarIntentoPin,
      confirmarIntento: confirmarIntentoPin,
      reservarIp: reservarIntentoIp,
      liberarIp: liberarIntentoIp,
    },
  );
  if (!resultado.ok) return { error: resultado.error };

  await guardarCookieSesion({ sub: resultado.empleado.id, portal: 'somos', v: resultado.empleado.sesion_version });
  redirect(safeNext(datos.get('next')));
};

export const cerrarSesion = async (): Promise<void> => {
  await borrarCookie('somos');
  redirect('/login');
};
