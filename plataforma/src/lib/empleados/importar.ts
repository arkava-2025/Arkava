/**
 * Carga masiva de empleados desde un CSV (Excel → "CSV UTF-8"). Cada fila pasa
 * por las mismas reglas del formulario de "Nuevo empleado"; aquí solo se lee el
 * archivo, se reconocen las columnas en español y se normalizan los valores.
 */
import { normalizarDocumento } from '@/lib/credenciales';
import { validarNuevoEmpleado, type NuevoEmpleado } from './validar';

export const MAX_FILAS = 500;

/** Filas del CSV (separador `;` o `,`, comillas dobles, sin filas vacías). */
export const leerCsv = (texto: string): string[][] => {
  const limpio = texto.replace(/^﻿/, '');
  const primera = limpio.split(/\r?\n/, 1)[0] ?? '';
  const sep = (primera.match(/;/g)?.length ?? 0) >= (primera.match(/,/g)?.length ?? 0) ? ';' : ',';
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = '';
  let comillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (comillas) {
      if (c === '"' && limpio[i + 1] === '"') {
        celda += '"';
        i++;
      } else if (c === '"') comillas = false;
      else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) {
      fila.push(celda.trim());
      celda = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpio[i + 1] === '\n') i++;
      fila.push(celda.trim());
      if (fila.some(Boolean)) filas.push(fila);
      fila = [];
      celda = '';
    } else celda += c;
  }
  fila.push(celda.trim());
  if (fila.some(Boolean)) filas.push(fila);
  return filas;
};

const clave = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

/** Encabezados aceptados → campo del formulario. */
const COLUMNAS: Record<string, string> = {
  cedula: 'documento',
  documento: 'documento',
  nombres: 'nombres',
  apellidos: 'apellidos',
  telefono: 'telefono',
  celular: 'telefono',
  correo: 'email',
  email: 'email',
  cargo: 'cargo',
  fecha_ingreso: 'fecha_ingreso',
  ingreso: 'fecha_ingreso',
  tipo_pago: 'tipo_pago',
  pago: 'tipo_pago',
  tarifa_diaria: 'tarifa_diaria',
  tarifa: 'tarifa_diaria',
  tipo_contrato: 'contrato_tipo',
  contrato: 'contrato_tipo',
  inicio_contrato: 'contrato_fecha_inicio',
  fecha_inicio_contrato: 'contrato_fecha_inicio',
  fin_contrato: 'contrato_fecha_fin',
  fecha_fin_contrato: 'contrato_fecha_fin',
  banco: 'cuenta_banco',
  tipo_cuenta: 'cuenta_tipo',
  numero_cuenta: 'cuenta_numero',
  cuenta: 'cuenta_numero',
};

/** Columnas obligatorias, con el nombre que se le muestra a admin. */
const OBLIGATORIAS: [string, string][] = [
  ['documento', 'cedula'],
  ['nombres', 'nombres'],
  ['apellidos', 'apellidos'],
  ['tipo_pago', 'tipo_pago'],
  ['contrato_tipo', 'tipo_contrato'],
  ['contrato_fecha_inicio', 'inicio_contrato'],
];

const VALORES: Record<string, Record<string, string>> = {
  tipo_pago: { dia: 'dia', por_dia: 'dia', diario: 'dia', destajo: 'destajo', mixto: 'mixto' },
  contrato_tipo: { obra_labor: 'obra_labor', obra: 'obra_labor', prestacion_servicios: 'prestacion_servicios', prestacion_de_servicios: 'prestacion_servicios' },
  cuenta_banco: { bancolombia: 'bancolombia', nequi: 'nequi', otro: 'otro' },
  cuenta_tipo: { ahorros: 'ahorros', ahorro: 'ahorros', corriente: 'corriente', deposito: 'deposito', deposito_electronico: 'deposito' },
};

const fecha = (s: string) => {
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s;
};

const normalizar = (campo: string, valor: string): string => {
  if (!valor) return '';
  if (VALORES[campo]) return VALORES[campo][clave(valor)] ?? valor;
  if (campo.includes('fecha')) return fecha(valor);
  if (campo === 'tarifa_diaria') return valor.replace(/[^\d]/g, '');
  return valor;
};

export interface Importacion {
  /** Columnas obligatorias que no trae el archivo. */
  faltan: string[];
  validas: { fila: number; datos: NuevoEmpleado }[];
  errores: { fila: number; nombre: string; mensajes: string[] }[];
}

export const validarImportacion = (texto: string, hoy: string, existentes: Set<string>): Importacion => {
  const [encabezado = [], ...filas] = leerCsv(texto);
  const campos = encabezado.map((h) => COLUMNAS[clave(h)] ?? null);
  const faltan = OBLIGATORIAS.filter(([c]) => !campos.includes(c)).map(([, n]) => n);
  if (faltan.length) return { faltan, validas: [], errores: [] };

  const vistos = new Set<string>();
  const r: Importacion = { faltan: [], validas: [], errores: [] };
  filas.slice(0, MAX_FILAS).forEach((celdas, i) => {
    const numero = i + 2; // fila 1 = encabezado, como en Excel
    const fd = new FormData();
    campos.forEach((c, j) => {
      if (c) fd.set(c, normalizar(c, celdas[j] ?? ''));
    });
    const documento = normalizarDocumento(String(fd.get('documento') ?? ''));
    const nombre = `${fd.get('nombres') ?? ''} ${fd.get('apellidos') ?? ''}`.trim() || `Fila ${numero}`;
    const mensajes: string[] = [];
    if (documento && vistos.has(documento)) mensajes.push(`La cédula ${documento} está repetida en el archivo.`);
    else if (existentes.has(documento)) mensajes.push(`La cédula ${documento} ya existe en la plataforma.`);
    if (documento) vistos.add(documento);
    const v = validarNuevoEmpleado(fd, hoy);
    if (!v.ok) mensajes.push(...Object.values(v.errores));
    if (mensajes.length || !v.ok) r.errores.push({ fila: numero, nombre, mensajes });
    else r.validas.push({ fila: numero, datos: v.datos });
  });
  return r;
};
