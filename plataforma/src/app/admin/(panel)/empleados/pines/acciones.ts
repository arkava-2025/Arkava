'use server';

import { estadoPines } from '@/lib/db/empleados';
import { pinInicial } from '@/lib/empleados/pin';
import { requireAdmin } from '@/lib/guardias';
import type { PinEntregado } from '@/components/panel/hoja-pines';

export interface EstadoPines {
  error?: string;
  pines?: PinEntregado[];
}

/** Arma la hoja con los últimos 4 de la cédula. No genera ni cambia ningún PIN. */
export const generarPines = async (_p: EstadoPines, fd: FormData): Promise<EstadoPines> => {
  await requireAdmin();
  const elegidos = new Set(fd.getAll('empleado').map(String));
  if (elegidos.size === 0) return { error: 'Elige al menos un empleado.' };
  const activos = (await estadoPines()).filter((e) => elegidos.has(e.id));
  return {
    pines: activos.map((e) => ({ nombre: e.nombre, documento: e.documento, pin: pinInicial(e.documento) })),
  };
};
