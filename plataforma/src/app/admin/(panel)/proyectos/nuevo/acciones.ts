'use server';

import { redirect } from 'next/navigation';
import { auditar } from '@/lib/db/auditoria';
import { ErrorBd } from '@/lib/db/empleados';
import { crearProyecto } from '@/lib/db/proyectos';
import { mensajeErrorBd } from '@/lib/empleados/validar';
import { validarHorarioProyecto, validarProyecto } from '@/lib/proyectos/validar';
import { requireAdmin } from '@/lib/guardias';
import { valoresDe, type EstadoFormulario } from '../../empleados/estado-formulario';

export const crear = async (_previo: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const valores = valoresDe(fd);
  const datos = validarProyecto(fd);
  const horario = validarHorarioProyecto(fd);
  if (!datos.ok || !horario.ok) {
    return { errores: { ...(datos.ok ? {} : datos.errores), ...(horario.ok ? {} : horario.errores) }, valores };
  }
  let id: string;
  try {
    id = await crearProyecto({ ...datos.datos, ...horario.datos });
  } catch (e) {
    if (e instanceof ErrorBd) return { error: mensajeErrorBd(e), valores };
    throw e;
  }
  await auditar({ actorId: admin.id, accion: 'crear_proyecto', tabla: 'proyectos', registroId: id, datos: { nombre: datos.datos.nombre } });
  redirect(`/proyectos/${id}`);
};
