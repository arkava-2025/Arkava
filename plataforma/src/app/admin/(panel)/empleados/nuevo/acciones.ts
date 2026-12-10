'use server';

import { redirect } from 'next/navigation';
import { auditar } from '@/lib/db/auditoria';
import { crearEmpleado, ErrorBd } from '@/lib/db/empleados';
import { mensajeErrorBd, validarNuevoEmpleado } from '@/lib/empleados/validar';
import { hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { valoresDe, type EstadoFormulario } from '../estado-formulario';

export const crear = async (_previo: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const valores = valoresDe(fd);
  const r = validarNuevoEmpleado(fd, hoyBogota());
  if (!r.ok) return { errores: r.errores, valores };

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
  redirect(`/empleados/${id}`);
};
