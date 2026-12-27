'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { aceptarAutorizacionDatos } from '@/lib/db/consentimientos';
import { clienteIp } from '@/lib/cliente-ip';
import { bloqueoVistaAdmin, requireEmpleado } from '@/lib/guardias';
import { VERSION_AUTORIZACION_DATOS } from '@/lib/legal/autorizacion-datos';

export interface EstadoAutorizacion {
  error?: string;
}

export const aceptarAutorizacion = async (_p: EstadoAutorizacion, fd: FormData): Promise<EstadoAutorizacion> => {
  const empleado = await requireEmpleado();
  const bloqueo = await bloqueoVistaAdmin();
  if (bloqueo) return { error: bloqueo };
  if (fd.get('leido') !== 'si') return { error: 'Marca la casilla para confirmar que leíste la autorización.' };
  if (fd.get('version') !== VERSION_AUTORIZACION_DATOS) return { error: 'El documento se actualizó mientras lo leías. Recarga la página y revísalo de nuevo.' };
  const agente = (await headers()).get('user-agent');
  await aceptarAutorizacionDatos(empleado.id, { ip: await clienteIp(), agente });
  await auditar({
    actorId: empleado.id,
    accion: 'aceptar_autorizacion_datos',
    tabla: 'consentimientos',
    registroId: empleado.id,
    datos: { portal: 'somos', version: VERSION_AUTORIZACION_DATOS },
  }).catch(() => {});
  revalidatePath('/somos', 'layout');
  return {};
};
