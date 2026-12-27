/**
 * Carga masiva de empleados desde Excel (.xlsx) o CSV. Cada fila pasa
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
    } else if (c === '"' && celda.trim() === '') comillas = true;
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
    .replace(/^_|_$/g, '')
    // "Fecha de ingreso", "Número de cuenta", "Tipo del contrato"…
    .replace(/_(de|del)_/g, '_');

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
  obra: 'obra',
  proyecto: 'obra',
  rol: 'rol',
  rol_obra: 'rol',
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
  // La tarifa pasa tal cual: la lee leerMonto como en el formulario ($, puntos de miles, coma decimal).
  return valor;
};

export interface ObraImportable {
  id: string;
  nombre: string;
  codigo: string;
}

export interface AsignacionImportada {
  proyecto_id: string;
  obra: string;
  rol: 'trabajador' | 'encargado';
  /** Desde el inicio del contrato. */
  desde: string;
}

export interface Importacion {
  /** Columnas obligatorias que no trae el archivo. */
  faltan: string[];
  /** Encabezados que no se reconocen (se ignoran). */
  ignoradas: string[];
  /** Filas que no se leyeron por pasar del máximo. */
  recortadas: number;
  /** El archivo no está en UTF-8 (Excel "CSV delimitado por comas" de Windows). */
  noUtf8: boolean;
  validas: { fila: number; datos: NuevoEmpleado; obra: AsignacionImportada | null }[];
  errores: { fila: number; nombre: string; mensajes: string[] }[];
}

const CIENTIFICA = /\d[.,]?\d*e\+\d+/i;
const NOMBRE_NUMERO: Record<string, string> = { documento: 'La cédula', cuenta_numero: 'El número de cuenta', telefono: 'El teléfono' };

const ROLES: Record<string, AsignacionImportada['rol']> = { trabajador: 'trabajador', encargado: 'encargado', oficial: 'trabajador', ayudante: 'trabajador' };

/** Siempre listas nuevas: las de un resultado no se comparten con otro. */
const vacia = (): Importacion => ({ faltan: [], ignoradas: [], recortadas: 0, noUtf8: false, validas: [], errores: [] });

export const validarImportacion = (texto: string, hoy: string, existentes: Set<string>, obras: ObraImportable[] = []): Importacion =>
  texto.includes('\uFFFD') ? { ...vacia(), noUtf8: true } : validarFilas(leerCsv(texto), hoy, existentes, obras);

/** Valida filas ya leídas (de CSV o de .xlsx); la primera es el encabezado. */
export const validarFilas = (todas: string[][], hoy: string, existentes: Set<string>, obras: ObraImportable[] = []): Importacion => {
  const [encabezado = [], ...filas] = todas;
  const obraPor = new Map<string, ObraImportable>();
  for (const o of obras) {
    obraPor.set(clave(o.nombre), o);
    obraPor.set(clave(o.codigo), o);
  }
  const encargadoEn = new Map<string, number>();
  const campos = encabezado.map((h) => COLUMNAS[clave(h)] ?? null);
  const ignoradas = encabezado.filter((h, i) => h && !campos[i]);
  const faltan = OBLIGATORIAS.filter(([c]) => !campos.includes(c)).map(([, n]) => n);
  if (faltan.length) return { ...vacia(), faltan, ignoradas };

  const vistos = new Set<string>();
  const r: Importacion = { ...vacia(), ignoradas, recortadas: Math.max(0, filas.length - MAX_FILAS) };
  filas.slice(0, MAX_FILAS).forEach((celdas, i) => {
    const numero = i + 2; // fila 1 = encabezado, como en Excel
    const fd = new FormData();
    campos.forEach((c, j) => {
      if (c) fd.set(c, normalizar(c, celdas[j] ?? ''));
    });
    const documento = normalizarDocumento(String(fd.get('documento') ?? ''));
    const nombre = `${fd.get('nombres') ?? ''} ${fd.get('apellidos') ?? ''}`.trim() || `Fila ${numero}`;
    const mensajes: string[] = [];
    // Excel muestra números largos como 1,23457E+11 y así los guarda: el número real se perdió.
    for (const [c, n] of Object.entries(NOMBRE_NUMERO)) {
      const v = String(fd.get(c) ?? '');
      if (CIENTIFICA.test(v)) mensajes.push(`${n} salió de Excel como ${v}: formatea esa columna como Texto y vuelve a guardar.`);
    }
    if (documento && vistos.has(documento)) mensajes.push(`La cédula ${documento} está repetida en el archivo.`);
    else if (existentes.has(documento)) mensajes.push(`La cédula ${documento} ya existe en la plataforma.`);
    if (documento) vistos.add(documento);
    const v = validarNuevoEmpleado(fd, hoy);
    if (!v.ok) mensajes.push(...Object.values(v.errores));

    const nombreObra = String(fd.get('obra') ?? '').trim();
    const textoRol = String(fd.get('rol') ?? '').trim();
    const rol = textoRol ? ROLES[clave(textoRol)] : 'trabajador';
    const obra = nombreObra ? obraPor.get(clave(nombreObra)) : undefined;
    if (nombreObra && !obra) mensajes.push(`No hay una obra activa llamada "${nombreObra}" (usa el nombre o el código de Obras).`);
    if (textoRol && !rol) mensajes.push(`El rol "${textoRol}" no existe: escribe trabajador o encargado.`);
    if (!nombreObra && textoRol) mensajes.push('Pusiste rol pero no la obra.');
    if (obra && rol === 'encargado') {
      const otra = encargadoEn.get(obra.id);
      if (otra) mensajes.push(`La obra ${obra.nombre} ya tiene encargado en la fila ${otra}: solo puede haber uno.`);
      else encargadoEn.set(obra.id, numero);
    }

    if (mensajes.length || !v.ok) r.errores.push({ fila: numero, nombre, mensajes });
    else
      r.validas.push({
        fila: numero,
        datos: v.datos,
        obra: obra && rol ? { proyecto_id: obra.id, obra: obra.nombre, rol, desde: v.datos.contrato.fecha_inicio } : null,
      });
  });
  return r;
};
