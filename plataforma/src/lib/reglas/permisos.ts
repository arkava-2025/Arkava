/** Validación del formulario de permisos (admin). */
import type { Resultado } from '@/lib/empleados/validar';
import { esFechaValida } from '@/lib/fechas';
import type { TipoPermiso } from './jornada';

export const TIPOS_PERMISO: TipoPermiso[] = ['dias', 'salida_temprana', 'llegada_tarde'];
export const ETIQUETA_PERMISO: Record<TipoPermiso, string> = {
  dias: 'Día(s) completo(s)',
  salida_temprana: 'Salida temprana',
  llegada_tarde: 'Llegada tarde',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface DatosPermiso {
  empleado_id: string;
  tipo: TipoPermiso;
  fecha_inicio: string;
  fecha_fin: string;
  hora: string | null;
  motivo: string;
  remunerado: boolean;
}

export const validarPermiso = (fd: FormData): Resultado<DatosPermiso> => {
  const errores: Record<string, string> = {};
  const t = (c: string) => String(fd.get(c) ?? '').trim();
  const empleado_id = t('empleado_id');
  if (!UUID.test(empleado_id)) errores.empleado_id = 'Elige el empleado.';
  const tipo = t('tipo') as TipoPermiso;
  if (!TIPOS_PERMISO.includes(tipo)) errores.tipo = 'Elige el tipo de permiso.';
  const fecha_inicio = t('fecha_inicio');
  if (!esFechaValida(fecha_inicio)) errores.fecha_inicio = 'Fecha inválida.';
  // Salida temprana o llegada tarde son de un solo día.
  const fecha_fin = tipo === 'dias' ? t('fecha_fin') || fecha_inicio : fecha_inicio;
  if (!esFechaValida(fecha_fin) || fecha_fin < fecha_inicio) errores.fecha_fin = 'Debe ser igual o posterior al inicio.';
  const hora = t('hora').slice(0, 5) || null;
  if (tipo !== 'dias' && (!hora || !HORA.test(hora))) errores.hora = 'Indica la hora.';
  const motivo = t('motivo');
  if (!motivo) errores.motivo = 'Escribe el motivo.';
  return Object.keys(errores).length
    ? { ok: false, errores }
    : { ok: true, datos: { empleado_id, tipo, fecha_inicio, fecha_fin, hora: tipo === 'dias' ? null : hora, motivo, remunerado: fd.get('remunerado') === 'on' } };
};
