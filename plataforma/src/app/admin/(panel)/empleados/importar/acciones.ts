'use server';

import { auditar } from '@/lib/db/auditoria';
import { crearEmpleado, documentosExistentes, ErrorBd, restablecerPin } from '@/lib/db/empleados';
import { hashSecreto } from '@/lib/credenciales';
import { generarPin } from '@/lib/empleados/pin';
import { validarImportacion, type Importacion } from '@/lib/empleados/importar';
import { mensajeErrorBd } from '@/lib/empleados/validar';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import type { PinEntregado } from '@/components/panel/hoja-pines';

export interface EstadoImportar {
  error?: string;
  texto?: string;
  resumen?: { faltan: string[]; validas: { fila: number; nombre: string; documento: string }[]; errores: Importacion['errores'] };
  pines?: PinEntregado[];
  fallidos?: { nombre: string; error: string }[];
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
  return {
    texto,
    resumen: {
      faltan: r.faltan,
      validas: r.validas.map((v) => ({ fila: v.fila, nombre: `${v.datos.nombres} ${v.datos.apellidos}`, documento: v.datos.documento })),
      errores: r.errores,
    },
  };
};

/** Paso 2: crea los válidos y genera a cada uno un PIN temporal. */
export const importar = async (_p: EstadoImportar, fd: FormData): Promise<EstadoImportar> => {
  const admin = await requireAdmin();
  const texto = String(fd.get('texto') ?? '');
  if (!texto || texto.length > MAX_BYTES) return { error: 'Vuelve a cargar el archivo.' };
  const r = validarImportacion(texto, hoyBogota(), await documentosExistentes());
  const pines: PinEntregado[] = [];
  const fallidos: { nombre: string; error: string }[] = [];
  for (const { datos } of r.validas) {
    const nombre = `${datos.nombres} ${datos.apellidos}`;
    try {
      const id = await crearEmpleado(datos, admin.id);
      const pin = generarPin(datos.documento);
      await restablecerPin(id, await hashSecreto(pin));
      pines.push({ nombre, documento: datos.documento, pin });
    } catch (e) {
      if (e instanceof ErrorBd) fallidos.push({ nombre, error: mensajeErrorBd(e) });
      else throw e;
    }
  }
  await auditar({ actorId: admin.id, accion: 'importar_empleados', tabla: 'empleados', registroId: admin.id, datos: { creados: pines.length, fallidos: fallidos.length, con_errores: r.errores.length } });
  return { pines, fallidos };
};
