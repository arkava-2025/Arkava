'use server';

import { revalidatePath } from 'next/cache';
import { hashSecreto } from '@/lib/credenciales';
import { auditar } from '@/lib/db/auditoria';
import {
  actualizarDatos,
  agregarHorario,
  agregarTarifa,
  cambiarEstado,
  cambiarTipoPago,
  ErrorBd,
  guardarCuenta,
  nuevoContrato,
  obtenerFicha,
  restablecerPin,
  terminarHorario,
} from '@/lib/db/empleados';
import { errorCambioTipoPago } from '@/lib/empleados/ficha';
import { pinInicial } from '@/lib/empleados/pin';
import { tarifaVigente } from '@/lib/empleados/tarifas';
import { TIPOS_PAGO, type TipoPago } from '@/lib/empleados/tipos';
import {
  mensajeErrorBd,
  validarContrato,
  validarCuenta,
  validarDatosPersonales,
  validarHorario,
  validarRetiro,
  validarTarifa,
} from '@/lib/empleados/validar';
import { asignarEmpleado, cancelarAsignacion, obraDeAsignacion, terminarAsignacion } from '@/lib/db/proyectos';
import { esFechaValida, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { validarObraDeEmpleado } from '@/lib/proyectos/validar';
import { valoresDe, type EstadoFormulario } from '../estado-formulario';

/**
 * Acciones de la ficha. Cada una recibe el id del empleado ligado con
 * .bind(null, id), verifica la sesión de admin, valida, escribe y audita.
 */

const refrescar = (id: string) => revalidatePath(`/admin/empleados/${id}`);

/** Corre la escritura y traduce errores de la base al mensaje del formulario. */
const guardar = async (fd: FormData, escribir: () => Promise<void>, exito: string): Promise<EstadoFormulario> => {
  try {
    await escribir();
  } catch (e) {
    if (e instanceof ErrorBd) return { error: mensajeErrorBd(e), valores: valoresDe(fd) };
    throw e;
  }
  return { exito };
};

export const guardarDatosPersonales = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarDatosPersonales(fd);
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const estado = await guardar(fd, () => actualizarDatos(id, r.datos), 'Datos actualizados.');
  if (estado.exito) {
    await auditar({ actorId: admin.id, accion: 'actualizar_datos', tabla: 'empleados', registroId: id });
    refrescar(id);
  }
  return estado;
};

export const guardarTipoPago = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const tipo = String(fd.get('tipo_pago') ?? '') as TipoPago;
  if (!TIPOS_PAGO.includes(tipo)) return { errores: { tipo_pago: 'Elige el tipo de pago.' } };
  const ficha = await obtenerFicha(id);
  if (!ficha) return { error: 'El empleado no existe.' };
  const sinDiaria = errorCambioTipoPago(tipo, tarifaVigente(ficha.tarifas, hoyBogota()));
  if (sinDiaria) return { errores: { tipo_pago: sinDiaria } };
  const estado = await guardar(fd, () => cambiarTipoPago(id, tipo), 'Tipo de pago actualizado.');
  if (estado.exito) {
    await auditar({ actorId: admin.id, accion: 'cambiar_tipo_pago', tabla: 'empleados', registroId: id, datos: { tipo_pago: tipo } });
    refrescar(id);
  }
  return estado;
};

export const crearTarifa = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const ficha = await obtenerFicha(id);
  if (!ficha) return { error: 'El empleado no existe.' };
  const r = validarTarifa(fd, ficha.empleado.tipo_pago, hoyBogota());
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const estado = await guardar(fd, () => agregarTarifa(id, r.datos, admin.id), 'Tarifa agregada.');
  if (estado.error?.startsWith('Ese registro')) return { error: 'Ya hay una tarifa con esa fecha de vigencia.', valores: valoresDe(fd) };
  if (estado.exito) {
    await auditar({ actorId: admin.id, accion: 'agregar_tarifa', tabla: 'tarifas', registroId: id, datos: { ...r.datos } });
    refrescar(id);
  }
  return estado;
};

export const guardarCuentaPago = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarCuenta(fd);
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const estado = await guardar(fd, () => guardarCuenta(id, r.datos), 'Cuenta guardada.');
  if (estado.exito) {
    await auditar({
      actorId: admin.id,
      accion: 'guardar_cuenta',
      tabla: 'cuentas_pago',
      registroId: id,
      datos: { banco: r.datos.banco, tipo_cuenta: r.datos.tipo_cuenta, numero: `•••• ${r.datos.numero.slice(-4)}` },
    });
    refrescar(id);
  }
  return estado;
};

export const crearContrato = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const ficha = await obtenerFicha(id);
  if (!ficha) return { error: 'El empleado no existe.' };
  if (ficha.empleado.estado === 'retirado') return { error: 'El empleado está retirado: reactívalo antes de registrar un contrato.' };
  const r = validarContrato(fd);
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const estado = await guardar(fd, () => nuevoContrato(id, r.datos), 'Contrato registrado.');
  if (estado.error) return { error: 'No se pudo registrar: el nuevo contrato debe empezar después del inicio del actual.', valores: valoresDe(fd) };
  await auditar({ actorId: admin.id, accion: 'nuevo_contrato', tabla: 'contratos', registroId: id, datos: { ...r.datos } });
  refrescar(id);
  return estado;
};

export interface EstadoPinAccion {
  pin?: string;
  error?: string;
}

/** El PIN en claro solo vive en esta respuesta: no se guarda, no se audita, no se registra. */
export const generarNuevoPin = async (id: string): Promise<EstadoPinAccion> => {
  const admin = await requireAdmin();
  const ficha = await obtenerFicha(id);
  if (!ficha) return { error: 'El empleado no existe.' };
  if (ficha.empleado.estado !== 'activo') return { error: 'Solo se genera PIN a empleados activos.' };
  const pin = pinInicial(ficha.empleado.documento);
  await restablecerPin(id, await hashSecreto(pin));
  await auditar({ actorId: admin.id, accion: 'restablecer_pin', tabla: 'empleados', registroId: id });
  refrescar(id);
  return { pin };
};

export const crearHorario = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarHorario(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const estado = await guardar(fd, () => agregarHorario(id, r.datos, admin.id), 'Horario especial agregado.');
  if (estado.exito) {
    await auditar({ actorId: admin.id, accion: 'agregar_horario', tabla: 'horarios_especiales', registroId: id, datos: { ...r.datos } });
    refrescar(id);
  }
  return estado;
};

export const finalizarHorario = async (id: string, horarioId: string): Promise<void> => {
  const admin = await requireAdmin();
  const terminado = await terminarHorario(id, horarioId, hoyBogota());
  if (!terminado) return;
  await auditar({ actorId: admin.id, accion: 'terminar_horario', tabla: 'horarios_especiales', registroId: horarioId });
  refrescar(id);
};

export const retirar = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarRetiro(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const estado = await guardar(fd, () => cambiarEstado(id, 'retirado', r.datos.fecha, r.datos.motivo), 'Empleado retirado.');
  if (estado.error) return { error: 'No se pudo retirar: revisa que la fecha no sea anterior al inicio del contrato.', valores: valoresDe(fd) };
  await auditar({ actorId: admin.id, accion: 'retirar', tabla: 'empleados', registroId: id, datos: { ...r.datos } });
  refrescar(id);
  return estado;
};

/** Asigna o mueve a otra obra: la obra anterior se cierra el día previo (ver asignar_empleado). */
export const asignarObra = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarObraDeEmpleado(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const { proyecto_id, desde, rol } = r.datos;
  const estado = await guardar(fd, () => asignarEmpleado(proyecto_id, { empleado_id: id, desde, rol }, admin.id), 'Obra asignada.');
  if (estado.exito) {
    await auditar({ actorId: admin.id, accion: 'asignar_empleado', tabla: 'asignaciones', registroId: proyecto_id, datos: { empleado_id: id, desde, rol } });
    refrescar(id);
    revalidatePath(`/admin/proyectos/${proyecto_id}`);
  }
  return estado;
};

export const terminarObra = async (id: string, asignacionId: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const hasta = String(fd.get('hasta') ?? '');
  if (!esFechaValida(hasta)) return { errores: { hasta: 'Fecha inválida.' } };
  const proyectoId = await obraDeAsignacion(id, asignacionId);
  if (!proyectoId) return { error: 'La asignación no existe.' };
  const estado = await guardar(fd, async () => {
    await terminarAsignacion(proyectoId, asignacionId, hasta);
  }, 'Asignación terminada.');
  if (estado.exito) {
    await auditar({ actorId: admin.id, accion: 'terminar_asignacion', tabla: 'asignaciones', registroId: proyectoId, datos: { asignacion: asignacionId, hasta } });
    refrescar(id);
    revalidatePath(`/admin/proyectos/${proyectoId}`);
  }
  return estado;
};

export const cancelarObra = async (id: string, asignacionId: string): Promise<void> => {
  const admin = await requireAdmin();
  const proyectoId = await obraDeAsignacion(id, asignacionId);
  if (!proyectoId) return;
  try {
    if (!(await cancelarAsignacion(proyectoId, asignacionId, hoyBogota()))) return;
  } catch (e) {
    // Ya empezó (carrera o pestaña vieja): no hay nada que cancelar; la ficha se refresca.
    if (e instanceof ErrorBd) return refrescar(id);
    throw e;
  }
  await auditar({ actorId: admin.id, accion: 'cancelar_asignacion', tabla: 'asignaciones', registroId: asignacionId });
  refrescar(id);
  revalidatePath(`/admin/proyectos/${proyectoId}`);
};

export const reactivar = async (id: string): Promise<void> => {
  const admin = await requireAdmin();
  await cambiarEstado(id, 'activo', null, null);
  await auditar({ actorId: admin.id, accion: 'reactivar', tabla: 'empleados', registroId: id });
  refrescar(id);
};
