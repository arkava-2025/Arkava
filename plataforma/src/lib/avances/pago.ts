/**
 * Lo que se pagaría por un avance: cantidad medida × el valor unitario GUARDADO
 * en el avance al medirlo (no el precio actual de la obra). Rechazado, sin medir
 * o sin valor guardado → nada que mostrar como pago.
 */
export const montoAPagar = (a: { estado: string; cantidad_medida: number | null; valor_unitario: number | null }): number | null =>
  a.estado === 'rechazado' || a.cantidad_medida === null || a.valor_unitario === null ? null : a.cantidad_medida * a.valor_unitario;
