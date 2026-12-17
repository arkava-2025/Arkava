import type { EstadoPeriodo } from '@/lib/db/nomina';

export const ESTADO_PERIODO: Record<EstadoPeriodo, { texto: string; color: 'ambar' | 'marca' | 'verde' | 'gris' }> = {
  abierto: { texto: 'Abierto', color: 'ambar' },
  en_revision: { texto: 'En revisión', color: 'marca' },
  cerrado: { texto: 'Cerrado', color: 'verde' },
  pagado: { texto: 'Pagado', color: 'gris' },
};

export const TIPO_PRESTAMO = { adelanto: 'Adelanto', prestamo: 'Préstamo', arriendo: 'Arriendo' } as const;

export const ESTADO_PRESTAMO = {
  solicitado: { texto: 'En revisión', color: 'ambar' },
  activo: { texto: 'Activo', color: 'verde' },
  rechazado: { texto: 'Rechazado', color: 'rojo' },
  cancelado: { texto: 'Cancelado', color: 'gris' },
  anulado: { texto: 'Anulado', color: 'gris' },
} as const;

export const ESTADO_CANJE = {
  solicitado: { texto: 'Pendiente', color: 'ambar' },
  aprobado: { texto: 'Aprobado', color: 'verde' },
  rechazado: { texto: 'Rechazado', color: 'rojo' },
  cancelado: { texto: 'Cancelado por el empleado', color: 'gris' },
} as const;
