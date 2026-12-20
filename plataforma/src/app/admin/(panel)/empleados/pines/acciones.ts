'use server';

import { auditar } from '@/lib/db/auditoria';
import { estadoPines, restablecerPin } from '@/lib/db/empleados';
import { hashSecreto } from '@/lib/credenciales';
import { pinInicial } from '@/lib/empleados/pin';
import { requireAdmin } from '@/lib/guardias';
import type { PinEntregado } from '@/components/panel/hoja-pines';

export interface EstadoPines {
  error?: string;
  pines?: PinEntregado[];
  /** No se les pudo cambiar el PIN: conservan el anterior. */
  fallidos?: string[];
}

/** Deja a cada empleado elegido con el PIN inicial (últimos 4 de su cédula) y devuelve la hoja. */
export const generarPines = async (_p: EstadoPines, fd: FormData): Promise<EstadoPines> => {
  const admin = await requireAdmin();
  const elegidos = new Set(fd.getAll('empleado').map(String));
  if (elegidos.size === 0) return { error: 'Elige al menos un empleado.' };
  if (fd.get('confirmo') !== 'on') return { error: 'Confirma que entiendes que el PIN actual de los elegidos deja de servir.' };
  const activos = (await estadoPines()).filter((e) => elegidos.has(e.id));
  const pines: PinEntregado[] = [];
  const fallidos: string[] = [];
  // Uno por uno: si alguno falla, la hoja de los demás no se pierde.
  for (const e of activos) {
    try {
      const pin = pinInicial(e.documento);
      await restablecerPin(e.id, await hashSecreto(pin));
      pines.push({ nombre: e.nombre, documento: e.documento, pin });
      await auditar({ actorId: admin.id, accion: 'restablecer_pin', tabla: 'empleados', registroId: e.id, datos: { origen: 'hoja_de_pin' } }).catch(() => {});
    } catch {
      fallidos.push(e.nombre);
    }
  }
  await auditar({ actorId: admin.id, accion: 'generar_pines', tabla: 'empleados', registroId: admin.id, datos: { cantidad: pines.length, fallidos: fallidos.length } }).catch(() => {});
  return { pines, fallidos };
};
