/** Validación de formularios de obras. Mismo contrato que empleados/validar.ts. */
import { leerMonto } from '@/lib/dinero';
import type { Resultado } from '@/lib/empleados/validar';
import { esFechaValida } from '@/lib/fechas';
import {
  ESTADOS_PROYECTO,
  ROLES,
  TIPOS_PROYECTO,
  UNIDADES,
  type EstadoProyecto,
  type RolAsignacion,
  type TipoProyecto,
  type UnidadMedida,
} from './tipos';

const texto = (fd: FormData, campo: string) => String(fd.get(campo) ?? '').trim();
const opcional = (fd: FormData, campo: string) => texto(fd, campo) || null;
const de = <T extends string>(valores: readonly T[], v: string): T | null => (valores.includes(v as T) ? (v as T) : null);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const resultado = <T>(errores: Record<string, string>, datos: () => T): Resultado<T> =>
  Object.keys(errores).length > 0 ? { ok: false, errores } : { ok: true, datos: datos() };

export interface DatosProyecto {
  nombre: string;
  cliente: string | null;
  direccion: string | null;
  tipo: TipoProyecto;
  estado: EstadoProyecto;
  fecha_inicio: string | null;
  fecha_fin_estimada: string | null;
}

export const validarProyecto = (fd: FormData): Resultado<DatosProyecto> => {
  const errores: Record<string, string> = {};
  const nombre = texto(fd, 'nombre');
  if (!nombre) errores.nombre = 'Escribe el nombre de la obra.';
  const tipo = de(TIPOS_PROYECTO, texto(fd, 'tipo'));
  if (!tipo) errores.tipo = 'Elige el tipo.';
  const estado = de(ESTADOS_PROYECTO, texto(fd, 'estado'));
  if (!estado) errores.estado = 'Elige el estado.';
  const fecha_inicio = opcional(fd, 'fecha_inicio');
  if (fecha_inicio && !esFechaValida(fecha_inicio)) errores.fecha_inicio = 'Fecha inválida.';
  const fecha_fin_estimada = opcional(fd, 'fecha_fin_estimada');
  if (fecha_fin_estimada && (!esFechaValida(fecha_fin_estimada) || (fecha_inicio && fecha_fin_estimada < fecha_inicio))) {
    errores.fecha_fin_estimada = 'Debe ser posterior al inicio.';
  }
  return resultado(errores, () => ({
    nombre,
    cliente: opcional(fd, 'cliente'),
    direccion: opcional(fd, 'direccion'),
    tipo: tipo as TipoProyecto,
    estado: estado as EstadoProyecto,
    fecha_inicio,
    fecha_fin_estimada,
  }));
};

export interface HorarioProyecto {
  hora_entrada: string;
  hora_salida: string;
  hora_salida_sabado: string;
  corte_puntos_min: number;
  corte_tarde_min: number;
  corte_grave_min: number;
}

const minutos = (fd: FormData, campo: string, errores: Record<string, string>): number => {
  const crudo = texto(fd, campo);
  const n = Number(crudo);
  if (!/^\d{1,3}$/.test(crudo) || n > 120) errores[campo] = 'Minutos entre 0 y 120.';
  return n;
};

export const validarHorarioProyecto = (fd: FormData): Resultado<HorarioProyecto> => {
  const errores: Record<string, string> = {};
  const hora_entrada = texto(fd, 'hora_entrada').slice(0, 5);
  const hora_salida = texto(fd, 'hora_salida').slice(0, 5);
  if (!HORA.test(hora_entrada)) errores.hora_entrada = 'Hora inválida.';
  if (!HORA.test(hora_salida)) errores.hora_salida = 'Hora inválida.';
  else if (HORA.test(hora_entrada) && hora_salida <= hora_entrada) errores.hora_salida = 'La salida debe ser después de la entrada.';
  const hora_salida_sabado = (texto(fd, 'hora_salida_sabado') || '12:00').slice(0, 5);
  if (!HORA.test(hora_salida_sabado)) errores.hora_salida_sabado = 'Hora inválida.';
  else if (HORA.test(hora_entrada) && hora_salida_sabado <= hora_entrada) errores.hora_salida_sabado = 'La salida del sábado debe ser después de la entrada.';
  const corte_puntos_min = minutos(fd, 'corte_puntos_min', errores);
  const corte_tarde_min = minutos(fd, 'corte_tarde_min', errores);
  const corte_grave_min = minutos(fd, 'corte_grave_min', errores);
  if (!errores.corte_tarde_min && corte_tarde_min <= corte_puntos_min) {
    errores.corte_tarde_min = 'Debe ser mayor que el corte de puntos.';
  }
  if (!errores.corte_grave_min && corte_grave_min <= corte_tarde_min) {
    errores.corte_grave_min = 'Debe ser mayor que el corte de tardanza.';
  }
  return resultado(errores, () => ({ hora_entrada, hora_salida, hora_salida_sabado, corte_puntos_min, corte_tarde_min, corte_grave_min }));
};

export interface DatosActividad {
  nombre: string;
  unidad: UnidadMedida;
}

export const validarActividad = (fd: FormData): Resultado<DatosActividad> => {
  const errores: Record<string, string> = {};
  const nombre = texto(fd, 'nombre');
  if (!nombre) errores.nombre = 'Escribe el nombre de la actividad.';
  const unidad = de(UNIDADES, texto(fd, 'unidad'));
  if (!unidad) errores.unidad = 'Elige la unidad.';
  return resultado(errores, () => ({ nombre, unidad: unidad as UnidadMedida }));
};

export interface DatosProyectoActividad {
  actividad_id: string;
  descripcion: string | null;
  cantidad_meta: number | null;
  valor_unitario: number | null;
}

/** Monto opcional > 0. El destajo puede valer menos de $1.000 por unidad (ej. $500/ml). */
const montoOpcional = (fd: FormData, campo: string, errores: Record<string, string>): number | null => {
  const crudo = texto(fd, campo);
  if (!crudo) return null;
  const v = leerMonto(crudo);
  if (v === null) errores[campo] = 'Escribe solo números, por ejemplo 1.500.';
  return v;
};

const leerValores = (fd: FormData, errores: Record<string, string>) => {
  const valor_unitario = montoOpcional(fd, 'valor_unitario', errores);
  const metaCruda = texto(fd, 'cantidad_meta').replace(',', '.');
  const cantidad_meta = metaCruda ? Number(metaCruda) : null;
  if (cantidad_meta !== null && !(cantidad_meta > 0)) errores.cantidad_meta = 'Cantidad mayor que cero.';
  return { descripcion: opcional(fd, 'descripcion'), cantidad_meta, valor_unitario };
};

/** Lo editable de una actividad ya agregada a la obra (la actividad en sí no cambia). */
export const validarValoresActividad = (fd: FormData): Resultado<Omit<DatosProyectoActividad, 'actividad_id'>> => {
  const errores: Record<string, string> = {};
  const valores = leerValores(fd, errores);
  return resultado(errores, () => valores);
};

export const validarProyectoActividad = (fd: FormData): Resultado<DatosProyectoActividad> => {
  const errores: Record<string, string> = {};
  const actividad_id = texto(fd, 'actividad_id');
  if (!UUID.test(actividad_id)) errores.actividad_id = 'Elige una actividad.';
  const valores = leerValores(fd, errores);
  return resultado(errores, () => ({ actividad_id, ...valores }));
};

export interface DatosAsignacion {
  empleado_id: string;
  desde: string;
  rol: RolAsignacion;
}

export const validarAsignacion = (fd: FormData, hoy: string): Resultado<DatosAsignacion> => {
  const errores: Record<string, string> = {};
  const empleado_id = texto(fd, 'empleado_id');
  if (!UUID.test(empleado_id)) errores.empleado_id = 'Elige un empleado.';
  const desde = texto(fd, 'desde') || hoy;
  if (!esFechaValida(desde)) errores.desde = 'Fecha inválida.';
  const rol = de(ROLES, texto(fd, 'rol'));
  if (!rol) errores.rol = 'Elige el rol.';
  return resultado(errores, () => ({ empleado_id, desde, rol: rol as RolAsignacion }));
};

export interface DatosObraDeEmpleado {
  proyecto_id: string;
  desde: string;
  rol: RolAsignacion;
}

/**
 * Obra para un empleado (desde su ficha o al crearlo). Con `opcional`, sin obra
 * elegida devuelve null: el empleado queda sin asignar.
 */
export function validarObraDeEmpleado(fd: FormData, hoy: string): Resultado<DatosObraDeEmpleado>;
export function validarObraDeEmpleado(fd: FormData, hoy: string, opcional: true): Resultado<DatosObraDeEmpleado | null>;
export function validarObraDeEmpleado(fd: FormData, hoy: string, opcional = false): Resultado<DatosObraDeEmpleado | null> {
  const errores: Record<string, string> = {};
  const proyecto_id = texto(fd, 'proyecto_id');
  if (!proyecto_id && opcional) return { ok: true, datos: null };
  if (!UUID.test(proyecto_id)) errores.proyecto_id = 'Elige una obra.';
  const desde = texto(fd, 'desde_obra') || hoy;
  if (!esFechaValida(desde)) errores.desde_obra = 'Fecha inválida.';
  const rol = de(ROLES, texto(fd, 'rol') || 'trabajador');
  if (!rol) errores.rol = 'Elige el rol.';
  return resultado(errores, () => ({ proyecto_id, desde, rol: rol as RolAsignacion }));
}
