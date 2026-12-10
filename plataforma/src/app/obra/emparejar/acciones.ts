'use server';

import { redirect } from 'next/navigation';
import { clienteIp } from '@/lib/cliente-ip';
import {
  buscarDispositivoPorCodigo,
  guardarTokenDispositivo,
  liberarIntentoIp,
  reservarIntentoIp,
} from '@/lib/db/identidad';
import { resolverEmparejamiento } from '@/lib/emparejar';
import { guardarCookieDispositivo } from '@/lib/sesion';

export interface EstadoEmparejar {
  error?: string;
}

export const emparejar = async (_previo: EstadoEmparejar, datos: FormData): Promise<EstadoEmparejar> => {
  const resultado = await resolverEmparejamiento(
    { codigo: String(datos.get('codigo') ?? ''), ip: await clienteIp() },
    {
      buscarPorCodigo: buscarDispositivoPorCodigo,
      guardarToken: guardarTokenDispositivo,
      reservarIp: reservarIntentoIp,
      liberarIp: liberarIntentoIp,
      ahora: new Date(),
    },
  );
  if (!resultado.ok) return { error: resultado.error };

  await guardarCookieDispositivo(resultado.token);
  redirect('/');
};
