/**
 * Validación de los formularios de empleados: FormData → datos tipados o
 * errores por campo (para mostrarlos debajo de cada input). Sin Next ni
 * Supabase para poder probarla.
 */
import { normalizarDocumento } from '@/lib/credenciales';
import { leerMonto } from '@/lib/dinero';
import {
  BANCOS,
  TIPOS_CONTRATO,
  TIPOS_CUENTA,
  TIPOS_PAGO,
  type Banco,
  type TipoContrato,
  type TipoCuenta,
  type TipoPago,
} from './tipos';

export type Resultado<T> = { ok: true; datos: T } | { ok: false; errores: Record<string, string> };

export interface DatosPersonales {
  documento: string;
  nombres: string;
  apellidos: string;
  telefono: string | null;
  email: string | null;
  cargo: string | null;
  fecha_ingreso: string | null;
}

export interface Tarifa {
  vigente_desde: string;
  diaria: number | null;
  hora_extra: number | null;
  dominical: number | null;
  festivo: number | null;
  auxilio_transporte_dia: number | null;
}

export interface Contrato {
  tipo: TipoContrato;
  fecha_inicio: string;
  fecha_fin: string | null;
}

export interface Cuenta {
  banco: Banco;
  tipo_cuenta: TipoCuenta;
  numero: string;
}

export interface NuevoEmpleado extends DatosPersonales {
  tipo_pago: TipoPago;
  contrato: Contrato;
  tarifa: Tarifa | null;
  cuenta: Cuenta | null;
}

export interface Horario {
  dias_semana: number[];
  hora_entrada: string | null;
  hora_salida: string | null;
  motivo: string;
  desde: string;
  hasta: string | null;
}

export interface Retiro {
  fecha: string;
  motivo: string;
}

const texto = (fd: FormData, campo: string): string => String(fd.get(campo) ?? '').trim();
const opcional = (fd: FormData, campo: string): string | null => texto(fd, campo) || null;
const esFecha = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const de = <T extends string>(valores: readonly T[], v: string): T | null => (valores.includes(v as T) ? (v as T) : null);

const resultado = <T>(errores: Record<string, string>, datos: () => T): Resultado<T> =>
  Object.keys(errores).length > 0 ? { ok: false, errores } : { ok: true, datos: datos() };

/** Ninguna tarifa de Arkava baja de $1.000: algo menor es casi seguro un error de digitación. */
const MONTO_MINIMO = 1000;

/** Monto opcional: vacío → null; con texto debe ser un valor claro de al menos $1.000. */
const monto = (fd: FormData, campo: string, errores: Record<string, string>): number | null => {
  const crudo = texto(fd, campo);
  if (!crudo) return null;
  const valor = leerMonto(crudo);
  if (valor === null) {
    errores[campo] = 'Escribe solo números, por ejemplo 80.000.';
    return null;
  }
  if (valor < MONTO_MINIMO) {
    errores[campo] = 'Revisa el valor: parece muy bajo (mínimo $1.000).';
    return null;
  }
  return valor;
};

const leerDatosPersonales = (fd: FormData, errores: Record<string, string>): DatosPersonales => {
  const documento = normalizarDocumento(texto(fd, 'documento'));
  if (documento.length < 5) errores.documento = 'Escribe la cédula completa.';
  const nombres = texto(fd, 'nombres');
  if (!nombres) errores.nombres = 'Escribe los nombres.';
  const apellidos = texto(fd, 'apellidos');
  if (!apellidos) errores.apellidos = 'Escribe los apellidos.';
  const email = opcional(fd, 'email');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errores.email = 'Correo inválido.';
  const fecha_ingreso = opcional(fd, 'fecha_ingreso');
  if (fecha_ingreso && !esFecha(fecha_ingreso)) errores.fecha_ingreso = 'Fecha inválida.';
  return {
    documento,
    nombres,
    apellidos,
    telefono: opcional(fd, 'telefono'),
    email: email?.toLowerCase() ?? null,
    cargo: opcional(fd, 'cargo'),
    fecha_ingreso,
  };
};

export const validarDatosPersonales = (fd: FormData): Resultado<DatosPersonales> => {
  const errores: Record<string, string> = {};
  const datos = leerDatosPersonales(fd, errores);
  return resultado(errores, () => datos);
};

const leerTarifa = (fd: FormData, tipoPago: TipoPago, hoy: string, errores: Record<string, string>): Tarifa | null => {
  const vigente_desde = texto(fd, 'tarifa_vigente_desde') || hoy;
  if (!esFecha(vigente_desde)) errores.tarifa_vigente_desde = 'Fecha inválida.';
  const tarifa: Tarifa = {
    vigente_desde,
    diaria: monto(fd, 'tarifa_diaria', errores),
    hora_extra: monto(fd, 'tarifa_hora_extra', errores),
    dominical: monto(fd, 'tarifa_dominical', errores),
    festivo: monto(fd, 'tarifa_festivo', errores),
    auxilio_transporte_dia: monto(fd, 'tarifa_auxilio_transporte_dia', errores),
  };
  if (tipoPago !== 'destajo' && tarifa.diaria === null && !errores.tarifa_diaria) {
    errores.tarifa_diaria = 'La tarifa diaria es obligatoria para pago por día o mixto.';
  }
  const vacia = [tarifa.diaria, tarifa.hora_extra, tarifa.dominical, tarifa.festivo, tarifa.auxilio_transporte_dia].every(
    (v) => v === null,
  );
  return vacia ? null : tarifa;
};

export const validarTarifa = (fd: FormData, tipoPago: TipoPago, hoy: string): Resultado<Tarifa> => {
  const errores: Record<string, string> = {};
  const tarifa = leerTarifa(fd, tipoPago, hoy, errores);
  if (!tarifa && !errores.tarifa_diaria) errores.tarifa_diaria = 'Escribe al menos un valor.';
  return resultado(errores, () => tarifa as Tarifa);
};

const leerCuenta = (fd: FormData, errores: Record<string, string>, obligatoria: boolean): Cuenta | null => {
  const numero = normalizarDocumento(texto(fd, 'cuenta_numero'));
  const banco = de(BANCOS, texto(fd, 'cuenta_banco'));
  const tipo_cuenta = de(TIPOS_CUENTA, texto(fd, 'cuenta_tipo'));
  if (!numero && !obligatoria) return null;
  if (!numero) errores.cuenta_numero = 'Escribe el número de cuenta.';
  if (!banco) errores.cuenta_banco = 'Elige el banco.';
  if (!tipo_cuenta) errores.cuenta_tipo = 'Elige el tipo de cuenta.';
  if (banco === 'nequi' && numero && numero.length !== 10) errores.cuenta_numero = 'Nequi es el celular: 10 dígitos.';
  return banco && tipo_cuenta && numero ? { banco, tipo_cuenta, numero } : null;
};

export const validarCuenta = (fd: FormData): Resultado<Cuenta> => {
  const errores: Record<string, string> = {};
  const cuenta = leerCuenta(fd, errores, true);
  return resultado(errores, () => cuenta as Cuenta);
};

const leerContrato = (fd: FormData, errores: Record<string, string>): Contrato | null => {
  const tipo = de(TIPOS_CONTRATO, texto(fd, 'contrato_tipo'));
  if (!tipo) errores.contrato_tipo = 'Elige el tipo de contrato.';
  const fecha_inicio = texto(fd, 'contrato_fecha_inicio');
  if (!esFecha(fecha_inicio)) errores.contrato_fecha_inicio = 'Fecha de inicio obligatoria.';
  const fecha_fin = opcional(fd, 'contrato_fecha_fin');
  if (fecha_fin && (!esFecha(fecha_fin) || fecha_fin < fecha_inicio)) {
    errores.contrato_fecha_fin = 'La fecha de fin debe ser posterior al inicio.';
  }
  return tipo ? { tipo, fecha_inicio, fecha_fin } : null;
};

export const validarContrato = (fd: FormData): Resultado<Contrato> => {
  const errores: Record<string, string> = {};
  const contrato = leerContrato(fd, errores);
  return resultado(errores, () => contrato as Contrato);
};

export const validarNuevoEmpleado = (fd: FormData, hoy: string): Resultado<NuevoEmpleado> => {
  const errores: Record<string, string> = {};
  const personales = leerDatosPersonales(fd, errores);
  const tipo_pago = de(TIPOS_PAGO, texto(fd, 'tipo_pago'));
  if (!tipo_pago) errores.tipo_pago = 'Elige el tipo de pago.';
  const contrato = leerContrato(fd, errores);
  // La tarifa inicial arranca con el contrato, salvo que se indique otra fecha.
  if (!texto(fd, 'tarifa_vigente_desde') && contrato) fd.set('tarifa_vigente_desde', contrato.fecha_inicio);
  const tarifa = tipo_pago ? leerTarifa(fd, tipo_pago, hoy, errores) : null;
  const cuenta = leerCuenta(fd, errores, false);
  return resultado(errores, () => ({
    ...personales,
    tipo_pago: tipo_pago as TipoPago,
    contrato: contrato as Contrato,
    tarifa,
    cuenta,
  }));
};

export const validarHorario = (fd: FormData, hoy: string): Resultado<Horario> => {
  const errores: Record<string, string> = {};
  const dias_semana = [...new Set(fd.getAll('dias').map(Number))].filter((d) => d >= 1 && d <= 7).sort();
  if (dias_semana.length === 0) errores.dias = 'Elige al menos un día.';
  const hora_entrada = opcional(fd, 'hora_entrada');
  const hora_salida = opcional(fd, 'hora_salida');
  if (!hora_entrada && !hora_salida) errores.hora_salida = 'Indica la hora de entrada, de salida o ambas.';
  const motivo = texto(fd, 'motivo');
  if (!motivo) errores.motivo = 'Escribe el motivo.';
  const desde = texto(fd, 'desde') || hoy;
  if (!esFecha(desde)) errores.desde = 'Fecha inválida.';
  const hasta = opcional(fd, 'hasta');
  if (hasta && (!esFecha(hasta) || hasta < desde)) errores.hasta = 'Debe ser igual o posterior a "desde".';
  return resultado(errores, () => ({ dias_semana, hora_entrada, hora_salida, motivo, desde, hasta }));
};

export const validarRetiro = (fd: FormData, hoy: string): Resultado<Retiro> => {
  const errores: Record<string, string> = {};
  const fecha = texto(fd, 'fecha');
  if (!esFecha(fecha)) errores.fecha = 'Fecha de retiro obligatoria.';
  else if (fecha > hoy) errores.fecha = 'La fecha de retiro no puede ser futura.';
  const motivo = texto(fd, 'motivo');
  if (!motivo) errores.motivo = 'Escribe el motivo del retiro.';
  return resultado(errores, () => ({ fecha, motivo }));
};

/** Errores de Postgres → mensaje para el formulario (nunca el texto técnico). */
export const mensajeErrorBd = (e: { code?: string; message: string }): string => {
  if (e.code === '23505') {
    return e.message.includes('documento') ? 'Ya existe un empleado con esa cédula.' : 'Ese registro ya existe.';
  }
  if (e.code === '23P01') {
    return e.message.includes('asignaciones_un_encargado')
      ? 'La obra ya tiene encargado en esas fechas. Termina primero su asignación.'
      : 'Ese empleado ya está asignado a otra obra en esas fechas.';
  }
  // Errores de negocio lanzados por las funciones SQL (raise exception): ya vienen en español.
  if (e.code === 'P0001') return e.message;
  return 'No se pudo guardar. Intenta de nuevo.';
};
