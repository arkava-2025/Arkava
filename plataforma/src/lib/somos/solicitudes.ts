/** Solicitudes que hace el empleado desde Somos Arkava: permisos e incapacidades. */
import type { Resultado } from '@/lib/empleados/validar';
import { esFechaValida } from '@/lib/fechas';
import type { TipoPermiso } from '@/lib/reglas/jornada';
import { restarDias } from '@/lib/reglas/dias';
import { TIPOS_PERMISO } from '@/lib/reglas/permisos';

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const dias = (desde: string, hasta: string) => Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86_400_000);
const texto = (fd: FormData, c: string) => String(fd.get(c) ?? '').trim();

export interface SolicitudPermiso {
  tipo: TipoPermiso;
  fecha_inicio: string;
  fecha_fin: string;
  hora: string | null;
  motivo: string;
}

/** Desde 7 días atrás (para justificar) hasta 90 días adelante; máximo 30 días seguidos. */
export const validarSolicitudPermiso = (fd: FormData, hoy: string): Resultado<SolicitudPermiso> => {
  const errores: Record<string, string> = {};
  const tipo = texto(fd, 'tipo') as TipoPermiso;
  if (!TIPOS_PERMISO.includes(tipo)) errores.tipo = 'Elige qué tipo de permiso necesitas.';
  const fecha_inicio = texto(fd, 'fecha_inicio');
  if (!esFechaValida(fecha_inicio)) errores.fecha_inicio = 'Elige la fecha.';
  else if (fecha_inicio < restarDias(hoy, 7)) errores.fecha_inicio = 'Solo puedes justificar hasta 7 días atrás. Para algo anterior habla con administración.';
  else if (fecha_inicio > restarDias(hoy, -90)) errores.fecha_inicio = 'Puedes pedir permisos hasta con 90 días de anticipación.';
  const fecha_fin = tipo === 'dias' ? texto(fd, 'fecha_fin') || fecha_inicio : fecha_inicio;
  if (!errores.fecha_inicio && (!esFechaValida(fecha_fin) || fecha_fin < fecha_inicio)) errores.fecha_fin = 'La fecha final debe ser igual o posterior a la inicial.';
  else if (!errores.fecha_inicio && dias(fecha_inicio, fecha_fin) >= 30) errores.fecha_fin = 'Máximo 30 días seguidos. Para más, habla con administración.';
  const hora = texto(fd, 'hora').slice(0, 5) || null;
  if (tipo !== 'dias' && (!hora || !HORA.test(hora))) errores.hora = tipo === 'salida_temprana' ? '¿A qué hora sales?' : '¿A qué hora llegas?';
  const motivo = texto(fd, 'motivo').slice(0, 300);
  if (!motivo) errores.motivo = 'Cuéntanos el motivo.';
  return Object.keys(errores).length
    ? { ok: false, errores }
    : { ok: true, datos: { tipo, fecha_inicio, fecha_fin, hora: tipo === 'dias' ? null : hora, motivo } };
};

export type TipoIncapacidad = 'enfermedad_general' | 'accidente_laboral' | 'licencia';
export const ETIQUETA_INCAPACIDAD: Record<TipoIncapacidad, string> = {
  enfermedad_general: 'Enfermedad general',
  accidente_laboral: 'Accidente de trabajo',
  licencia: 'Licencia (maternidad, paternidad, luto…)',
};

export interface Incapacidad {
  tipo: TipoIncapacidad;
  fecha_inicio: string;
  fecha_fin: string;
  entidad: string;
  observacion: string | null;
}

/** Inicio desde 30 días atrás hasta 30 adelante; hasta 180 días. */
export const validarIncapacidad = (fd: FormData, hoy: string): Resultado<Incapacidad> => {
  const errores: Record<string, string> = {};
  const tipo = texto(fd, 'tipo') as TipoIncapacidad;
  if (!Object.hasOwn(ETIQUETA_INCAPACIDAD, tipo)) errores.tipo = 'Elige el tipo.';
  const fecha_inicio = texto(fd, 'fecha_inicio');
  if (!esFechaValida(fecha_inicio)) errores.fecha_inicio = 'Elige la fecha de inicio.';
  else if (fecha_inicio < restarDias(hoy, 30) || fecha_inicio > restarDias(hoy, -30)) errores.fecha_inicio = 'La incapacidad debe empezar entre 30 días atrás y 30 días adelante.';
  const fecha_fin = texto(fd, 'fecha_fin');
  if (!esFechaValida(fecha_fin) || fecha_fin < fecha_inicio) errores.fecha_fin = 'La fecha final debe ser igual o posterior a la inicial.';
  else if (dias(fecha_inicio, fecha_fin) >= 180) errores.fecha_fin = 'Máximo 180 días.';
  const entidad = texto(fd, 'entidad').slice(0, 80);
  if (!entidad) errores.entidad = 'Escribe la EPS o ARL que la expidió.';
  const observacion = texto(fd, 'observacion').slice(0, 500) || null;
  return Object.keys(errores).length ? { ok: false, errores } : { ok: true, datos: { tipo, fecha_inicio, fecha_fin, entidad, observacion } };
};
