export type EstadoPin = 'sin_pin' | 'temporal' | 'definido' | 'bloqueado';

export const ETIQUETA_PIN: Record<EstadoPin, string> = {
  sin_pin: 'Sin PIN',
  temporal: 'Inicial (últimos 4 de la cédula)',
  definido: 'Definido',
  bloqueado: 'Bloqueado',
};

/** 'infinity' = bloqueado por el tope diario hasta que admin restablezca. */
export const estadoPin = (
  e: { tiene_pin: boolean; pin_temporal: boolean; pin_bloqueado_hasta: string | null },
  ahora: Date,
): EstadoPin => {
  const hasta = e.pin_bloqueado_hasta;
  if (hasta === 'infinity' || (hasta !== null && new Date(hasta).getTime() > ahora.getTime())) return 'bloqueado';
  if (!e.tiene_pin) return 'sin_pin';
  return e.pin_temporal ? 'temporal' : 'definido';
};

export const enmascararCuenta = (numero: string): string => `•••• ${numero.slice(-4)}`;

export const horarioVigente = (h: { desde: string; hasta: string | null }, hoy: string): boolean =>
  h.desde <= hoy && (h.hasta === null || h.hasta >= hoy);

/** Por día o mixto sin tarifa diaria vigente dejaría a la nómina sin con qué liquidar. */
export const errorCambioTipoPago = (tipo: 'dia' | 'destajo' | 'mixto', vigente: { diaria: number | null } | null): string | null =>
  tipo !== 'destajo' && !vigente?.diaria
    ? 'Para pago por día o mixto agrega primero una tarifa diaria vigente.'
    : null;
