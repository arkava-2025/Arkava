'use server';

import { auditar } from '@/lib/db/auditoria';
import { crearEmpleado, documentosExistentes, ErrorBd } from '@/lib/db/empleados';
import { asignarEmpleado, obrasParaAsignar } from '@/lib/db/proyectos';
import { pinInicial } from '@/lib/empleados/pin';
import { validarImportacion, type Importacion } from '@/lib/empleados/importar';
import { aCsv, leerXlsx } from '@/lib/empleados/xlsx';
import { mensajeErrorBd } from '@/lib/empleados/validar';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { ETIQUETAS } from '@/lib/empleados/tipos';
import { requireAdmin } from '@/lib/guardias';
import type { PinEntregado } from '@/components/panel/hoja-pines';

export interface FilaPrevia {
  fila: number;
  nombre: string;
  documento: string;
  pago: string;
  tarifa: number | null;
  contrato: string;
  cuenta: string | null;
  obra: string | null;
}

export interface EstadoImportar {
  error?: string;
  texto?: string;
  resumen?: { faltan: string[]; ignoradas: string[]; recortadas: number; validas: FilaPrevia[]; errores: Importacion['errores'] };
  pines?: PinEntregado[];
  fallidos?: { nombre: string; error: string }[];
  /** Quedaron creados pero sin la obra del archivo. */
  sinObra?: { nombre: string; obra: string; error: string }[];
  /** Filas que dejaron de ser válidas entre la revisión y la creación. */
  invalidas?: number;
}

const MAX_BYTES = 1_000_000;

/** Paso 1: lee el archivo y muestra qué se va a crear (no escribe nada). */
export const previsualizar = async (_p: EstadoImportar, fd: FormData): Promise<EstadoImportar> => {
  await requireAdmin();
  const archivo = fd.get('archivo');
  if (!(archivo instanceof File) || archivo.size === 0) return { error: 'Elige el archivo de Excel (.xlsx) o CSV.' };
  if (archivo.size > MAX_BYTES) return { error: 'El archivo pesa más de 1 MB.' };
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  // Un .xlsx es un zip (empieza por "PK"): se lee la primera hoja y se guarda como CSV para el paso 2.
  let texto: string;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try {
      texto = aCsv(leerXlsx(bytes));
    } catch {
      return { error: 'No se pudo leer el archivo de Excel. Guárdalo de nuevo como "Libro de Excel (.xlsx)" o como CSV UTF-8.' };
    }
  } else if (/\.xls$/i.test(archivo.name)) {
    return { error: 'Ese es el formato viejo de Excel (.xls). Guárdalo como "Libro de Excel (.xlsx)".' };
  } else texto = new TextDecoder().decode(bytes);
  if (texto.length > MAX_BYTES) return { error: 'El archivo trae demasiados datos: divídelo.' };
  const r = validarImportacion(texto, hoyBogota(), await documentosExistentes(), await obrasParaAsignar());
  if (r.noUtf8) return { error: 'El archivo no está en UTF-8 y se dañarían las tildes y la ñ. En Excel: Guardar como → "CSV UTF-8 (delimitado por comas)".' };
  return {
    texto,
    resumen: {
      faltan: r.faltan,
      ignoradas: r.ignoradas,
      recortadas: r.recortadas,
      validas: r.validas.map(({ fila, datos: d, obra }) => ({
        fila,
        nombre: `${d.nombres} ${d.apellidos}`,
        documento: d.documento,
        pago: ETIQUETAS[d.tipo_pago],
        tarifa: d.tarifa?.diaria ?? null,
        contrato: `${ETIQUETAS[d.contrato.tipo]} desde ${formatoFecha(d.contrato.fecha_inicio)}${d.contrato.fecha_fin ? ` hasta ${formatoFecha(d.contrato.fecha_fin)}` : ''}`,
        cuenta: d.cuenta ? `${ETIQUETAS[d.cuenta.banco]} ${ETIQUETAS[d.cuenta.tipo_cuenta].toLowerCase()} •••• ${d.cuenta.numero.slice(-4)}` : null,
        obra: obra ? `${obra.obra}${obra.rol === 'encargado' ? ' (encargado)' : ''}` : null,
      })),
      errores: r.errores,
    },
  };
};

/** Paso 2: crea los válidos. El PIN queda siendo los últimos 4 de la cédula, sin generarlo. */
export const importar = async (_p: EstadoImportar, fd: FormData): Promise<EstadoImportar> => {
  const admin = await requireAdmin();
  const texto = String(fd.get('texto') ?? '');
  if (!texto || texto.length > MAX_BYTES) return { error: 'Vuelve a cargar el archivo.' };
  const r = validarImportacion(texto, hoyBogota(), await documentosExistentes(), await obrasParaAsignar());
  const pines: PinEntregado[] = [];
  const fallidos: { nombre: string; error: string }[] = [];
  const sinObra: { nombre: string; obra: string; error: string }[] = [];
  // Cada fila por separado: un error no hace perder la hoja de los que sí quedaron.
  for (const { datos, obra } of r.validas) {
    const nombre = `${datos.nombres} ${datos.apellidos}`;
    let id: string;
    try {
      id = await crearEmpleado(datos, admin.id);
    } catch (e) {
      fallidos.push({ nombre, error: e instanceof ErrorBd ? mensajeErrorBd(e) : 'No se pudo guardar. Intenta de nuevo con esta persona.' });
      continue;
    }
    await auditar({
      actorId: admin.id,
      accion: 'crear_empleado',
      tabla: 'empleados',
      registroId: id,
      datos: { origen: 'importacion', tipo_pago: datos.tipo_pago, contrato: datos.contrato.tipo, cuenta: datos.cuenta ? `•••• ${datos.cuenta.numero.slice(-4)}` : null },
    }).catch(() => {});
    pines.push({ nombre, documento: datos.documento, pin: pinInicial(datos.documento) });
    if (obra) {
      try {
        await asignarEmpleado(obra.proyecto_id, { empleado_id: id, desde: obra.desde, rol: obra.rol }, admin.id);
      } catch (e) {
        sinObra.push({ nombre, obra: obra.obra, error: e instanceof ErrorBd ? mensajeErrorBd(e) : 'No se pudo asignar.' });
      }
    }
  }
  await auditar({
    actorId: admin.id,
    accion: 'importar_empleados',
    tabla: 'empleados',
    registroId: admin.id,
    datos: { creados: pines.length, fallidos: fallidos.length, con_errores: r.errores.length, sin_obra: sinObra.length },
  }).catch(() => {});
  return { pines, fallidos, sinObra, invalidas: r.errores.length };
};
