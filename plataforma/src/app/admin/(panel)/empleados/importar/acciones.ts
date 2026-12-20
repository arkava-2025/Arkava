'use server';

import { auditar } from '@/lib/db/auditoria';
import { crearEmpleado, documentosExistentes, ErrorBd, restablecerPin } from '@/lib/db/empleados';
import { hashSecreto } from '@/lib/credenciales';
import { pinInicial } from '@/lib/empleados/pin';
import { validarImportacion, type Importacion } from '@/lib/empleados/importar';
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
}

export interface EstadoImportar {
  error?: string;
  texto?: string;
  resumen?: { faltan: string[]; ignoradas: string[]; recortadas: number; validas: FilaPrevia[]; errores: Importacion['errores'] };
  pines?: PinEntregado[];
  /** Creados pero sin PIN (hay que generarlo desde su ficha o la hoja de PIN). */
  sinPin?: string[];
  fallidos?: { nombre: string; error: string }[];
  /** Filas que dejaron de ser válidas entre la revisión y la creación. */
  invalidas?: number;
}

const MAX_BYTES = 1_000_000;

/** Paso 1: lee el archivo y muestra qué se va a crear (no escribe nada). */
export const previsualizar = async (_p: EstadoImportar, fd: FormData): Promise<EstadoImportar> => {
  await requireAdmin();
  const archivo = fd.get('archivo');
  if (!(archivo instanceof File) || archivo.size === 0) return { error: 'Elige el archivo CSV.' };
  if (archivo.size > MAX_BYTES) return { error: 'El archivo pesa más de 1 MB.' };
  const texto = await archivo.text();
  const r = validarImportacion(texto, hoyBogota(), await documentosExistentes());
  if (r.noUtf8) return { error: 'El archivo no está en UTF-8 y se dañarían las tildes y la ñ. En Excel: Guardar como → "CSV UTF-8 (delimitado por comas)".' };
  return {
    texto,
    resumen: {
      faltan: r.faltan,
      ignoradas: r.ignoradas,
      recortadas: r.recortadas,
      validas: r.validas.map(({ fila, datos: d }) => ({
        fila,
        nombre: `${d.nombres} ${d.apellidos}`,
        documento: d.documento,
        pago: ETIQUETAS[d.tipo_pago],
        tarifa: d.tarifa?.diaria ?? null,
        contrato: `${ETIQUETAS[d.contrato.tipo]} desde ${formatoFecha(d.contrato.fecha_inicio)}${d.contrato.fecha_fin ? ` hasta ${formatoFecha(d.contrato.fecha_fin)}` : ''}`,
        cuenta: d.cuenta ? `${ETIQUETAS[d.cuenta.banco]} ${ETIQUETAS[d.cuenta.tipo_cuenta].toLowerCase()} •••• ${d.cuenta.numero.slice(-4)}` : null,
      })),
      errores: r.errores,
    },
  };
};

/** Paso 2: crea los válidos, cada uno con el PIN inicial (últimos 4 de su cédula). */
export const importar = async (_p: EstadoImportar, fd: FormData): Promise<EstadoImportar> => {
  const admin = await requireAdmin();
  const texto = String(fd.get('texto') ?? '');
  if (!texto || texto.length > MAX_BYTES) return { error: 'Vuelve a cargar el archivo.' };
  const r = validarImportacion(texto, hoyBogota(), await documentosExistentes());
  const pines: PinEntregado[] = [];
  const sinPin: string[] = [];
  const fallidos: { nombre: string; error: string }[] = [];
  // Cada fila por separado: un error no hace perder la hoja de los que sí quedaron.
  for (const { datos } of r.validas) {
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
    try {
      const pin = pinInicial(datos.documento);
      await restablecerPin(id, await hashSecreto(pin));
      pines.push({ nombre, documento: datos.documento, pin });
      await auditar({ actorId: admin.id, accion: 'restablecer_pin', tabla: 'empleados', registroId: id }).catch(() => {});
    } catch {
      sinPin.push(nombre);
    }
  }
  await auditar({
    actorId: admin.id,
    accion: 'importar_empleados',
    tabla: 'empleados',
    registroId: admin.id,
    datos: { creados: pines.length + sinPin.length, sin_pin: sinPin.length, fallidos: fallidos.length, con_errores: r.errores.length },
  }).catch(() => {});
  return { pines, sinPin, fallidos, invalidas: r.errores.length };
};
