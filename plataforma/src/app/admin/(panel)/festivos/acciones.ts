'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { ErrorBd } from '@/lib/db/empleados';
import { guardarFestivos, quitarFestivo } from '@/lib/db/proyectos';
import { esFechaValida } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { festivosColombia } from '@/lib/proyectos/festivos';
import type { EstadoFormulario } from '../empleados/estado-formulario';

export const generar = async (anio: number): Promise<void> => {
  const admin = await requireAdmin();
  if (!Number.isInteger(anio) || anio < 2025 || anio > 2100) return;
  await guardarFestivos(festivosColombia(anio).map((f) => ({ ...f, origen: 'calculado' as const })));
  await auditar({ actorId: admin.id, accion: 'generar_festivos', tabla: 'festivos', registroId: admin.id, datos: { anio } });
  revalidatePath('/admin/festivos');
};

export const agregar = async (_p: EstadoFormulario, fd: FormData): Promise<EstadoFormulario> => {
  const admin = await requireAdmin();
  const fecha = String(fd.get('fecha') ?? '');
  const nombre = String(fd.get('nombre') ?? '').trim();
  const errores: Record<string, string> = {};
  if (!esFechaValida(fecha)) errores.fecha = 'Fecha inválida.';
  if (!nombre) errores.nombre = 'Escribe el nombre.';
  if (Object.keys(errores).length) return { errores, valores: { fecha, nombre } };
  try {
    await guardarFestivos([{ fecha, nombre, origen: 'manual' }]);
  } catch (e) {
    if (e instanceof ErrorBd) return { error: 'No se pudo guardar. Intenta de nuevo.', valores: { fecha, nombre } };
    throw e;
  }
  await auditar({ actorId: admin.id, accion: 'agregar_festivo', tabla: 'festivos', registroId: admin.id, datos: { fecha, nombre } });
  revalidatePath('/admin/festivos');
  return { exito: 'Festivo agregado (si ya existía esa fecha, se conservó el anterior).' };
};

export const quitar = async (fecha: string): Promise<void> => {
  const admin = await requireAdmin();
  if (!esFechaValida(fecha)) return;
  await quitarFestivo(fecha);
  await auditar({ actorId: admin.id, accion: 'quitar_festivo', tabla: 'festivos', registroId: admin.id, datos: { fecha } });
  revalidatePath('/admin/festivos');
};
