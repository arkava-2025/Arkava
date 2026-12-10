'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { ErrorBd } from '@/lib/db/empleados';
import { actualizarActividad, crearActividad } from '@/lib/db/proyectos';
import { mensajeErrorBd } from '@/lib/empleados/validar';
import { requireAdmin } from '@/lib/guardias';
import { validarActividad } from '@/lib/proyectos/validar';
import { valoresDe, type EstadoFormulario } from '../empleados/estado-formulario';

const duplicada = 'Ya existe una actividad con ese nombre y unidad.';

export const crear = async (_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarActividad(fd);
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  try {
    await crearActividad(r.datos);
  } catch (e) {
    if (e instanceof ErrorBd) return { error: e.code === '23505' ? duplicada : mensajeErrorBd(e), valores: valoresDe(fd) };
    throw e;
  }
  await auditar({ actorId: admin.id, accion: 'crear_actividad', tabla: 'actividades', registroId: admin.id, datos: { ...r.datos } });
  revalidatePath('/admin/actividades');
  return { exito: `Actividad "${r.datos.nombre}" creada.` };
};

export const renombrar = async (id: string, _p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const r = validarActividad(fd);
  if (!r.ok) return { errores: r.errores, valores: valoresDe(fd) };
  try {
    await actualizarActividad(id, r.datos);
  } catch (e) {
    if (e instanceof ErrorBd) return { error: e.code === '23505' ? duplicada : mensajeErrorBd(e), valores: valoresDe(fd) };
    throw e;
  }
  await auditar({ actorId: admin.id, accion: 'editar_actividad_catalogo', tabla: 'actividades', registroId: id, datos: { ...r.datos } });
  revalidatePath('/admin/actividades');
  return { exito: 'Actividad actualizada.' };
};

export const alternar = async (id: string, activa: boolean): Promise<void> => {
  const admin = await requireAdmin();
  await actualizarActividad(id, { activa });
  await auditar({ actorId: admin.id, accion: activa ? 'activar_actividad_catalogo' : 'desactivar_actividad_catalogo', tabla: 'actividades', registroId: id });
  revalidatePath('/admin/actividades');
};
