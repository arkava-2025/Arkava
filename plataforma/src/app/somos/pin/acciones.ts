'use server';

import { redirect } from 'next/navigation';
import { hashSecreto, verificarSecreto } from '@/lib/credenciales';
import { auditar } from '@/lib/db/auditoria';
import { confirmarIntentoPin, guardarPinEmpleado, reservarIntentoPin } from '@/lib/db/identidad';
import { bloqueoVistaAdmin, requireEmpleado } from '@/lib/guardias';
import { guardarCookieSesion } from '@/lib/sesion';
import { resolverCambioPin } from '@/lib/somos/cambio-pin';

export interface EstadoPin {
  error?: string;
}

export const cambiarPin = async (_p: EstadoPin, fd: FormData): Promise<EstadoPin> => {
  const empleado = await requireEmpleado();
  const bloqueo = await bloqueoVistaAdmin();
  if (bloqueo) return { error: bloqueo };
  const r = await resolverCambioPin(
    {
      empleado,
      actual: String(fd.get('actual') ?? ''),
      nuevo: String(fd.get('nuevo') ?? ''),
      confirmacion: String(fd.get('confirmacion') ?? ''),
    },
    { verificar: verificarSecreto, reservarIntento: reservarIntentoPin, confirmarIntento: confirmarIntentoPin, hash: hashSecreto, guardar: guardarPinEmpleado },
  );
  if (!r.ok) return { error: r.error };
  await guardarCookieSesion({ sub: empleado.id, portal: 'somos', v: r.version });
  // El PIN ya cambió: si la auditoría falla no se le muestra un error al empleado.
  await auditar({ actorId: empleado.id, accion: 'cambiar_pin', tabla: 'empleados', registroId: empleado.id, datos: { era_temporal: empleado.pin_temporal } }).catch(() => {});
  redirect('/?pin=1');
};
