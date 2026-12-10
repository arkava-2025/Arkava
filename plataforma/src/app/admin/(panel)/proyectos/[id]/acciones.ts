'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { ErrorBd } from '@/lib/db/empleados';
import {
  actualizarActividadDeProyecto,
  actualizarProyecto,
  agregarActividadAProyecto,
  asignarEmpleado,
  cancelarAsignacion,
  obtenerProyecto,
  terminarAsignacion,
  terminarProyecto,
} from '@/lib/db/proyectos';
import { mensajeErrorBd } from '@/lib/empleados/validar';
import { esFechaValida, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import {
  validarAsignacion,
  validarHorarioProyecto,
  validarProyecto,
  validarProyectoActividad,
  validarValoresActividad,
} from '@/lib/proyectos/validar';
import { valoresDe, type EstadoFormulario } from '../../empleados/estado-formulario';

/** Acciones de la ficha de obra; el id se liga con .bind(null, id). */

const refrescar = (id: string) => revalidatePath(`/admin/proyectos/${id}`);

const guardar = async (fd: FormData, escribir: () => Promise<void>, exito: string): Promise<EstadoFormulario> => {
  try {
    await escribir();
  } catch (e) {
    if (e instanceof ErrorBd) return { error: mensajeErrorBd(e), valores: valoresDe(fd) };
    throw e;
  }
  return { exito };
};

const conAuditoria = async (
  id: string,
  estado: EstadoFormulario,
  evento: { actorId: string; accion: string; tabla: string; datos?: Record<string, unknown> },
): Promise<EstadoFormulario> => {
  if (estado.exito) {
    await auditar({ ...evento, registroId: id });
    refrescar(id);
  }
  return estado;
};

export const guardarDatos = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarProyecto(fd);
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const actual = await obtenerProyecto(id);
  if (!actual) return { error: 'La obra no existe.' };
  // Terminar una obra no es solo cambiar el estado: cierra su equipo hoy (ver terminar_proyecto).
  const termina = r.datos.estado === 'terminado' && actual.proyecto.estado !== 'terminado';
  const { estado: nuevoEstado, ...resto } = r.datos;
  const estado = await guardar(
    fd,
    async () => {
      await actualizarProyecto(id, termina ? resto : { ...resto, estado: nuevoEstado });
      if (termina) await terminarProyecto(id, hoyBogota());
    },
    termina ? 'Obra terminada: su equipo quedó cerrado hoy.' : 'Datos actualizados.',
  );
  return conAuditoria(id, estado, {
    actorId: admin.id,
    accion: termina ? 'terminar_proyecto' : 'actualizar_proyecto',
    tabla: 'proyectos',
    datos: { estado: nuevoEstado },
  });
};

export const guardarHorario = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarHorarioProyecto(fd);
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const estado = await guardar(fd, () => actualizarProyecto(id, r.datos), 'Horario actualizado.');
  return conAuditoria(id, estado, { actorId: admin.id, accion: 'actualizar_horario', tabla: 'proyectos', datos: { ...r.datos } });
};

export const agregarActividad = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarProyectoActividad(fd);
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const estado = await guardar(fd, () => agregarActividadAProyecto(id, r.datos), 'Actividad agregada.');
  if (estado.error === 'Ese registro ya existe.') {
    return { error: 'Esa actividad ya está en la obra. Usa una descripción distinta (ej. "piso 2").', valores: valoresDe(fd) };
  }
  return conAuditoria(id, estado, { actorId: admin.id, accion: 'agregar_actividad', tabla: 'proyecto_actividades', datos: { ...r.datos } });
};

export const editarActividad = async (id: string, paId: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarValoresActividad(fd);
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const { descripcion, cantidad_meta, valor_unitario } = r.datos;
  const estado = await guardar(
    fd,
    () => actualizarActividadDeProyecto(id, paId, { descripcion, cantidad_meta, valor_unitario }),
    'Actividad actualizada.',
  );
  return conAuditoria(id, estado, {
    actorId: admin.id,
    accion: 'editar_actividad',
    tabla: 'proyecto_actividades',
    datos: { proyecto_actividad: paId, cantidad_meta, valor_unitario },
  });
};

export const alternarActividad = async (id: string, paId: string, activa: boolean): Promise<void> => {
  const admin = await requireAdmin();
  await actualizarActividadDeProyecto(id, paId, { activa });
  await auditar({ actorId: admin.id, accion: activa ? 'activar_actividad' : 'desactivar_actividad', tabla: 'proyecto_actividades', registroId: paId });
  refrescar(id);
};

export const asignar = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarAsignacion(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  const estado = await guardar(fd, () => asignarEmpleado(id, r.datos, admin.id), 'Empleado asignado.');
  if (estado.exito) revalidatePath(`/admin/empleados/${r.datos.empleado_id}`);
  return conAuditoria(id, estado, { actorId: admin.id, accion: 'asignar_empleado', tabla: 'asignaciones', datos: { ...r.datos } });
};

export const terminar = async (id: string, asignacionId: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const hasta = String(fd.get('hasta') ?? '');
  if (!esFechaValida(hasta)) return { errores: { hasta: 'Fecha inválida.' } };
  let terminada = false;
  const estado = await guardar(fd, async () => {
    terminada = await terminarAsignacion(id, asignacionId, hasta);
  }, 'Asignación terminada.');
  if (estado.exito && !terminada) return { error: 'La asignación no existe.' };
  return conAuditoria(id, estado, { actorId: admin.id, accion: 'terminar_asignacion', tabla: 'asignaciones', datos: { asignacion: asignacionId, hasta } });
};

export const cancelar = async (id: string, asignacionId: string): Promise<void> => {
  const admin = await requireAdmin();
  try {
    if (!(await cancelarAsignacion(id, asignacionId, hoyBogota()))) return;
  } catch (e) {
    // Ya empezó (carrera o pestaña vieja): no hay nada que cancelar; la ficha se refresca.
    if (e instanceof ErrorBd) return refrescar(id);
    throw e;
  }
  await auditar({ actorId: admin.id, accion: 'cancelar_asignacion', tabla: 'asignaciones', registroId: asignacionId });
  refrescar(id);
};
