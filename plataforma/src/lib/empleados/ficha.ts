export type EstadoPin = 'activo' | 'bloqueado';

export const ETIQUETA_PIN: Record<EstadoPin, string> = {
  activo: 'Últimos 4 de la cédula',
  bloqueado: 'Bloqueado',
};

/** 'infinity' = bloqueado por el tope diario hasta que admin lo desbloquee. */
export const estadoPin = (e: { pin_bloqueado_hasta: string | null }, ahora: Date): EstadoPin => {
  const hasta = e.pin_bloqueado_hasta;
  if (hasta === 'infinity' || (hasta !== null && new Date(hasta).getTime() > ahora.getTime())) return 'bloqueado';
  return 'activo';
};

export const enmascararCuenta = (numero: string): string => `•••• ${numero.slice(-4)}`;

export const horarioVigente = (h: { desde: string; hasta: string | null }, hoy: string): boolean =>
  h.desde <= hoy && (h.hasta === null || h.hasta >= hoy);

/** Por día o mixto sin tarifa diaria vigente dejaría a la nómina sin con qué liquidar. */
export const errorCambioTipoPago = (tipo: 'dia' | 'destajo' | 'mixto', vigente: { diaria: number | null } | null): string | null =>
  tipo !== 'destajo' && !vigente?.diaria
    ? 'Para pago por día o mixto agrega primero una tarifa diaria vigente.'
    : null;
