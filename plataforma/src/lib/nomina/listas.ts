/**
 * Listas que admin pega desde el Excel o desde lo que envía la tienda: una fila por
 * línea, columnas separadas por ";" o tabulador. Las filas sin cifras (encabezados)
 * se ignoran; las que no se entienden se devuelven para mostrarlas.
 */
import { normalizarDocumento } from '@/lib/credenciales';
import { leerMonto } from '@/lib/dinero';

const filas = (texto: string) =>
  texto
    .split(/\r?\n/)
    .map((l) => l.split(/[;\t]/).map((x) => x.trim()))
    .filter((p) => p.some((x) => x) && p.join('').match(/\d/));

/** Caspete: `cédula;monto;detalle` (el detalle es opcional). */
export const leerListaCaspete = (texto: string): { filas: { documento: string; monto: number; detalle: string }[]; invalidas: string[] } => {
  const r: { documento: string; monto: number; detalle: string }[] = [];
  const invalidas: string[] = [];
  for (const [doc = '', monto = '', ...resto] of filas(texto)) {
    const documento = normalizarDocumento(doc);
    const valor = leerMonto(monto);
    if (documento.length < 5 || valor === null) invalidas.push([doc, monto].join(';'));
    else r.push({ documento, monto: valor, detalle: resto.join(' ').trim().slice(0, 120) });
  }
  return { filas: r, invalidas };
};

export type TipoSaldoInicial = 'prestamo' | 'arriendo' | 'adelanto' | 'retenido';
const TIPOS: Record<string, TipoSaldoInicial> = { prestamo: 'prestamo', arriendo: 'arriendo', arrendo: 'arriendo', adelanto: 'adelanto', retenido: 'retenido' };

/** Saldos iniciales del Excel: `cédula;tipo;monto;detalle` con tipo préstamo, arriendo, adelanto o retenido. */
export const leerSaldosIniciales = (texto: string): { filas: { documento: string; tipo: TipoSaldoInicial; monto: number; detalle: string }[]; invalidas: string[] } => {
  const r: { documento: string; tipo: TipoSaldoInicial; monto: number; detalle: string }[] = [];
  const invalidas: string[] = [];
  for (const [doc = '', tipoTexto = '', monto = '', ...resto] of filas(texto)) {
    const documento = normalizarDocumento(doc);
    const tipo = TIPOS[tipoTexto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')];
    const valor = leerMonto(monto);
    if (documento.length < 5 || !tipo || valor === null) invalidas.push([doc, tipoTexto, monto].join(';'));
    else r.push({ documento, tipo, monto: valor, detalle: resto.join(' ').trim().slice(0, 120) });
  }
  return { filas: r, invalidas };
};
