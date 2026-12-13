/** Validación de los formularios de llamados (admin). */
import type { Resultado } from '@/lib/empleados/validar';
import { esFechaValida } from '@/lib/fechas';
import { ETIQUETA_MOTIVO, type MotivoLlamado } from './memorando';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MOTIVOS = Object.keys(ETIQUETA_MOTIVO) as MotivoLlamado[];

export interface DatosLlamado {
  empleado_id: string;
  fecha: string;
  motivo: MotivoLlamado;
  descripcion: string;
}

export const validarLlamado = (fd: FormData, hoy: string): Resultado<DatosLlamado> => {
  const errores: Record<string, string> = {};
  const t = (c: string) => String(fd.get(c) ?? '').trim();
  const empleado_id = t('empleado_id');
  if (!UUID.test(empleado_id)) errores.empleado_id = 'Elige el empleado.';
  const fecha = t('fecha');
  if (!esFechaValida(fecha) || fecha > hoy) errores.fecha = 'Fecha del hecho: hoy o antes.';
  const motivo = t('motivo') as MotivoLlamado;
  if (!MOTIVOS.includes(motivo)) errores.motivo = 'Elige el motivo.';
  const descripcion = t('descripcion');
  if (!descripcion) errores.descripcion = 'Describe el hecho.';
  else if (descripcion.length > 1200) errores.descripcion = 'Máximo 1.200 caracteres.';
  return Object.keys(errores).length ? { ok: false, errores } : { ok: true, datos: { empleado_id, fecha, motivo, descripcion } };
};

const TIPOS_FIRMA: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

/** Foto o escaneo del memorando firmado: opcional, hasta 1,5 MB (el límite de la acción es 2 MB). */
export const validarArchivoFirma = (
  valor: FormDataEntryValue | null,
): { ok: true; archivo: null } | { ok: true; archivo: File; extension: string; tipo: string } | { ok: false; error: string } => {
  if (!(valor instanceof File) || valor.size === 0) return { ok: true, archivo: null };
  const extension = TIPOS_FIRMA[valor.type];
  if (!extension) return { ok: false, error: 'Sube una foto (JPG o PNG) o un PDF.' };
  if (valor.size > 1_500_000) return { ok: false, error: 'El archivo pesa más de 1,5 MB.' };
  return { ok: true, archivo: valor, extension, tipo: valor.type };
};

const FIRMAS: Record<string, number[]> = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46],
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47],
};

/** El tipo que declara el navegador no basta: el contenido debe empezar con la firma del formato. */
export const contenidoCoincide = (inicio: Uint8Array, tipo: string): boolean => {
  const firma = FIRMAS[tipo];
  return Boolean(firma) && firma.every((b, i) => inicio[i] === b);
};
