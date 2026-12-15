import type { EstadoPeriodo } from '@/lib/db/nomina';

export const ESTADO_PERIODO: Record<EstadoPeriodo, { texto: string; color: 'ambar' | 'marca' | 'verde' | 'gris' }> = {
  abierto: { texto: 'Abierto', color: 'ambar' },
  en_revision: { texto: 'En revisión', color: 'marca' },
  cerrado: { texto: 'Cerrado', color: 'verde' },
  pagado: { texto: 'Pagado', color: 'gris' },
};
