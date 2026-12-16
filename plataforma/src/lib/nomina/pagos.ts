/**
 * Archivos para pagar una catorcena cerrada. Formatos provisionales hasta recibir las
 * plantillas de Bancolombia y Nequi (pregunta N7): CSV con ";" que abre Excel. Llevan
 * números de cuenta: se generan al descargar y no se guardan.
 */

export interface PagoPersona {
  documento: string;
  nombre: string;
  banco: 'bancolombia' | 'nequi' | 'otro' | null;
  tipo_cuenta: 'ahorros' | 'corriente' | 'deposito' | null;
  numero: string | null;
  neto: number;
}

/** Bancolombia, Nequi y el resto (otro banco o sin cuenta: se paga a mano). Netos en cero no se pagan. */
export const agruparPagos = (pagos: PagoPersona[]) => {
  const conPago = pagos.filter((p) => p.neto > 0).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const bancolombia = conPago.filter((p) => p.banco === 'bancolombia' && p.numero);
  const nequi = conPago.filter((p) => p.banco === 'nequi' && p.numero);
  const otros = conPago.filter((p) => !bancolombia.includes(p) && !nequi.includes(p));
  const suma = (l: PagoPersona[]) => l.reduce((t, p) => t + p.neto, 0);
  return { bancolombia, nequi, otros, totales: { bancolombia: suma(bancolombia), nequi: suma(nequi), otros: suma(otros) }, enCero: pagos.length - conPago.length };
};

/** Escapa un campo; evita que Excel lo tome como fórmula. */
const campo = (v: string | number): string => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (filas: (string | number)[][]) => `﻿${filas.map((f) => f.map(campo).join(';')).join('\r\n')}\r\n`;
const TIPO = { ahorros: 'Ahorros', corriente: 'Corriente', deposito: 'Depósito' } as const;

/** Referencia corta para el extracto: NOMINA 0102-1402 (día y mes de inicio y fin). */
export const referenciaPago = (inicio: string, fin: string) => `NOMINA ${inicio.slice(8, 10)}${inicio.slice(5, 7)}-${fin.slice(8, 10)}${fin.slice(5, 7)}`;

export const csvBancolombia = (pagos: PagoPersona[], referencia: string) =>
  csv([
    ['Tipo documento', 'Documento', 'Nombre', 'Tipo de cuenta', 'Número de cuenta', 'Valor', 'Referencia'],
    ...pagos.map((p) => ['CC', p.documento, p.nombre, p.tipo_cuenta ? TIPO[p.tipo_cuenta] : '', p.numero ?? '', Math.round(p.neto), referencia]),
  ]);

export const csvNequi = (pagos: PagoPersona[], referencia: string) =>
  csv([['Celular', 'Nombre', 'Documento', 'Valor', 'Referencia'], ...pagos.map((p) => [p.numero ?? '', p.nombre, p.documento, Math.round(p.neto), referencia])]);

export const csvOtros = (pagos: PagoPersona[]) =>
  csv([
    ['Nombre', 'Documento', 'Banco', 'Tipo de cuenta', 'Número', 'Valor', 'Observación'],
    ...pagos.map((p) => [p.nombre, p.documento, p.banco ?? '', p.tipo_cuenta ? TIPO[p.tipo_cuenta] : '', p.numero ?? '', Math.round(p.neto), p.numero ? 'Otro banco: pagar a mano' : 'Sin cuenta registrada']),
  ]);
