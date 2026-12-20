'use server';

import { redirect } from 'next/navigation';
import { auditar } from '@/lib/db/auditoria';
import { crearEmpleado, ErrorBd } from '@/lib/db/empleados';
import { asignarEmpleado } from '@/lib/db/proyectos';
import { mensajeErrorBd, validarNuevoEmpleado } from '@/lib/empleados/validar';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { validarObraDeEmpleado } from '@/lib/proyectos/validar';
import { valoresDe, type EstadoFormulario } from '../estado-formulario';

export const crear = async (_previo: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const valores = valoresDe(fd);
  const hoy = hoyBogota();
  const r = validarNuevoEmpleado(fd, hoy);
  const obra = validarObraDeEmpleado(fd, hoy, true);
  if (!r.ok || !obra.ok) return { errores: { ...(r.ok ? {} : r.errores), ...(obra.ok ? {} : obra.errores) }, valores };

  let id: string;
  try {
    id = await crearEmpleado(r.datos, admin.id);
  } catch (e) {
    if (e instanceof ErrorBd) return { error: mensajeErrorBd(e), valores };
    throw e;
  }
  await auditar({
    actorId: admin.id,
    accion: 'crear_empleado',
    tabla: 'empleados',
    registroId: id,
    datos: { tipo_pago: r.datos.tipo_pago, contrato: r.datos.contrato.tipo, cuenta: r.datos.cuenta ? `•••• ${r.datos.cuenta.numero.slice(-4)}` : null },
  });

  // El empleado ya existe: si la asignación falla no se devuelve el formulario
  // (crearía un duplicado); se avisa en la ficha para asignarlo desde allí.
  if (obra.datos) {
    try {
      await asignarEmpleado(obra.datos.proyecto_id, { empleado_id: id, desde: obra.datos.desde, rol: obra.datos.rol }, admin.id);
    } catch (e) {
      if (e instanceof ErrorBd) redirect(`/empleados/${id}?obra=error`);
      throw e;
    }
    await auditar({ actorId: admin.id, accion: 'asignar_empleado', tabla: 'asignaciones', registroId: obra.datos.proyecto_id, datos: { empleado_id: id, ...obra.datos } });
  }
  redirect(`/empleados/${id}`);
};
