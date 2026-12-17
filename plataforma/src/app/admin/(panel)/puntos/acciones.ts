'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { liquidarPuntos } from '@/lib/db/mantenimiento';
import { actualizarRegla, ajustarPuntos, guardarParametro } from '@/lib/db/puntos';
import { guardarReglasCanjes } from '@/lib/db/canjes';
import { leerVentanas } from '@/lib/somos/canjes';
import { esFechaValida, hoyBogota } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EstadoPuntos {
  error?: string;
  exito?: string;
}

export const ajustar = async (empleadoId: string, _p: EstadoPuntos, fd: FormData): Promise<EstadoPuntos> => {
  const admin = await requireAdmin();
  if (!UUID.test(empleadoId)) return { error: 'Empleado inválido.' };
  const cantidad = Number(String(fd.get('cantidad') ?? '').trim());
  if (!Number.isInteger(cantidad) || cantidad === 0 || Math.abs(cantidad) > 2400) return { error: 'Escribe un número entero distinto de cero (negativo para restar).' };
  const motivo = String(fd.get('motivo') ?? '').trim();
  const r = await ajustarPuntos(empleadoId, cantidad, motivo, admin.id);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'ajustar_puntos', tabla: 'puntos_movimientos', registroId: empleadoId, datos: { cantidad, aplicado: r.aplicado, motivo } });
  revalidatePath(`/admin/puntos/${empleadoId}`);
  return { exito: r.aplicado === cantidad ? 'Ajuste registrado.' : `Ajuste registrado: se aplicaron ${r.aplicado} por el tope de 2.400.` };
};

export const guardarArranque = async (_p: EstadoPuntos, fd: FormData): Promise<EstadoPuntos> => {
  const admin = await requireAdmin();
  const fecha = String(fd.get('arranque') ?? '').trim();
  if (fecha && !esFechaValida(fecha)) return { error: 'Fecha inválida.' };
  // Solo hacia adelante: los días ya cerrados no cambian de prueba a reales.
  if (fecha && fecha < hoyBogota()) return { error: 'La fecha de arranque debe ser hoy o una fecha futura.' };
  await guardarParametro('puntos_arranque', fecha || null);
  await auditar({ actorId: admin.id, accion: 'puntos_arranque', tabla: 'parametros', registroId: admin.id, datos: { fecha: fecha || null } });
  revalidatePath('/admin/puntos');
  return { exito: fecha ? 'Fecha de arranque guardada.' : 'Sin fecha de arranque: todo queda en modo prueba.' };
};

export const guardarRegla = async (id: string, _p: EstadoPuntos, fd: FormData): Promise<EstadoPuntos> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Regla inválida.' };
  const puntos = Number(fd.get('puntos'));
  const topeCrudo = String(fd.get('tope') ?? '').trim();
  const tope = topeCrudo ? Number(topeCrudo) : null;
  if (!Number.isInteger(puntos) || Math.abs(puntos) > 100) return { error: 'Puntos: entero entre −100 y 100.' };
  if (tope !== null && (!Number.isInteger(tope) || tope < 0 || tope > 100)) return { error: 'Tope: entero entre 0 y 100.' };
  await actualizarRegla(id, puntos, tope);
  await auditar({ actorId: admin.id, accion: 'regla_puntos', tabla: 'puntos_reglas', registroId: id, datos: { puntos, tope } });
  revalidatePath('/admin/puntos');
  return { exito: 'Regla actualizada. Aplica desde el próximo cierre; los días ya cerrados no cambian.' };
};

/** Saldo que quedó en un empleado retirado (por ejemplo, un día corregido después del retiro). */
export const liquidar = async (empleadoId: string): Promise<void> => {
  const admin = await requireAdmin();
  if (!UUID.test(empleadoId)) return;
  const saldo = await liquidarPuntos(empleadoId, admin.id);
  if (saldo === 0) return;
  await auditar({ actorId: admin.id, accion: 'liquidar_puntos', tabla: 'puntos_movimientos', registroId: empleadoId, datos: { saldo } });
  revalidatePath(`/admin/empleados/${empleadoId}`);
  revalidatePath(`/admin/puntos/${empleadoId}`);
};

export const guardarCanjes = async (_p: EstadoPuntos, fd: FormData): Promise<EstadoPuntos> => {
  const admin = await requireAdmin();
  const v = leerVentanas(String(fd.get('ventanas') ?? ''));
  if ('error' in v) return { error: v.error };
  const minimoTexto = String(fd.get('minimo') ?? '').trim();
  const minimo = minimoTexto ? Number(minimoTexto) : null;
  if (minimo !== null && (!Number.isInteger(minimo) || minimo < 1 || minimo > 2400)) return { error: 'Los puntos mínimos van de 1 a 2.400 (o vacío).' };
  const reglas = { habilitados: fd.get('habilitados') === 'on', ventanas: v.ventanas, libre_en_tope: fd.get('libre_en_tope') === 'on', minimo };
  if (reglas.habilitados && !reglas.ventanas.length && !reglas.libre_en_tope) return { error: 'Sin ventanas ni canje en el tope nadie podría canjear: agrega una ventana.' };
  await guardarReglasCanjes(reglas);
  await auditar({ actorId: admin.id, accion: 'reglas_canjes', tabla: 'parametros', registroId: admin.id, datos: reglas }).catch(() => {});
  revalidatePath('/admin/puntos');
  return { exito: reglas.habilitados ? 'Guardado. Los empleados ya pueden canjear desde Somos en las ventanas.' : 'Guardado. Los canjes desde Somos están apagados.' };
};
