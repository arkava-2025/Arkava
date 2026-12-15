'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auditar } from '@/lib/db/auditoria';
import {
  abrirPeriodo,
  agregarLineaManual,
  aprobarLiquidacion,
  borrarLineaManual,
  desaprobarLiquidacion,
  guardarParalelo,
  guardarParametro,
  liquidacionesDe,
  obtenerPeriodo,
  recalcularPeriodo,
} from '@/lib/db/nomina';
import { leerMonto } from '@/lib/dinero';
import { normalizarDocumento } from '@/lib/credenciales';
import { esFechaValida } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EstadoNomina {
  error?: string;
  exito?: string;
}

export const abrir = async (_p: EstadoNomina, fd: FormData): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  const inicio = String(fd.get('inicio') ?? '');
  if (!esFechaValida(inicio)) return { error: 'Elige el lunes en que empieza.' };
  const r = await abrirPeriodo(inicio, admin.id);
  if (r.error || !r.data) return { error: r.error ?? 'No se pudo abrir.' };
  await auditar({ actorId: admin.id, accion: 'abrir_periodo_nomina', tabla: 'nomina_periodos', registroId: r.data, datos: { inicio } }).catch(() => {});
  const periodo = await obtenerPeriodo(r.data);
  if (periodo) await recalcularPeriodo(periodo);
  redirect(`/nomina/${r.data}`);
};

export const recalcular = async (periodoId: string): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(periodoId)) return { error: 'Periodo inválido.' };
  const periodo = await obtenerPeriodo(periodoId);
  if (!periodo || periodo.estado !== 'abierto') return { error: 'Solo se recalcula un periodo abierto.' };
  const r = await recalcularPeriodo(periodo);
  await auditar({ actorId: admin.id, accion: 'recalcular_nomina', tabla: 'nomina_periodos', registroId: periodoId, datos: r }).catch(() => {});
  revalidatePath(`/admin/nomina/${periodoId}`);
  return { exito: `Recalculado: ${r.colillas} colillas. Las aprobadas y las líneas manuales no cambiaron.` };
};

export const aprobarSinAvisos = async (periodoId: string): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(periodoId)) return { error: 'Periodo inválido.' };
  const pendientes = (await liquidacionesDe(periodoId)).filter((l) => l.estado === 'borrador' && l.avisos.length === 0);
  for (const l of pendientes) await aprobarLiquidacion(l.id, admin.id);
  await auditar({ actorId: admin.id, accion: 'aprobar_colillas', tabla: 'nomina_liquidaciones', registroId: periodoId, datos: { cantidad: pendientes.length } }).catch(() => {});
  revalidatePath(`/admin/nomina/${periodoId}`);
  return { exito: `Aprobadas ${pendientes.length} colillas sin avisos. Revisa una por una las que tienen avisos.` };
};

export const agregarLinea = async (liq: string, ruta: string, _p: EstadoNomina, fd: FormData): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(liq)) return { error: 'Colilla inválida.' };
  const [clase, concepto] = String(fd.get('concepto') ?? '').split(':');
  if ((clase !== 'devengo' && clase !== 'deduccion') || !concepto) return { error: 'Elige el concepto.' };
  const detalle = String(fd.get('detalle') ?? '').trim().slice(0, 120);
  const cantidad = Number(String(fd.get('cantidad') ?? '').replace(',', '.'));
  const valor = leerMonto(String(fd.get('valor') ?? ''));
  if (!detalle) return { error: 'Escribe el detalle.' };
  if (!Number.isFinite(cantidad) || cantidad <= 0 || cantidad > 10000) return { error: 'Cantidad inválida.' };
  if (valor === null || valor > 100_000_000) return { error: 'Valor inválido.' };
  const r = await agregarLineaManual(liq, { clase, concepto, detalle, unidad: String(fd.get('unidad') ?? 'UND').trim().slice(0, 8) || 'UND', cantidad, valor }, admin.id);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'linea_nomina', tabla: 'nomina_lineas', registroId: liq, datos: { clase, concepto, detalle, cantidad, valor } }).catch(() => {});
  revalidatePath(ruta);
  return { exito: 'Línea agregada.' };
};

export const borrarLinea = async (linea: string, ruta: string): Promise<void> => {
  const admin = await requireAdmin();
  if (!UUID.test(linea)) return;
  const r = await borrarLineaManual(linea);
  if (!r.error) await auditar({ actorId: admin.id, accion: 'borrar_linea_nomina', tabla: 'nomina_lineas', registroId: linea }).catch(() => {});
  revalidatePath(ruta);
};

export const aprobar = async (liq: string, ruta: string): Promise<void> => {
  const admin = await requireAdmin();
  if (!UUID.test(liq)) return;
  const r = await aprobarLiquidacion(liq, admin.id);
  if (!r.error) await auditar({ actorId: admin.id, accion: 'aprobar_colilla', tabla: 'nomina_liquidaciones', registroId: liq }).catch(() => {});
  revalidatePath(ruta);
};

export const desaprobar = async (liq: string, ruta: string): Promise<void> => {
  const admin = await requireAdmin();
  if (!UUID.test(liq)) return;
  const r = await desaprobarLiquidacion(liq);
  if (!r.error) await auditar({ actorId: admin.id, accion: 'desaprobar_colilla', tabla: 'nomina_liquidaciones', registroId: liq }).catch(() => {});
  revalidatePath(ruta);
};

/** Paralelo: admin pega "cédula;neto" (o "cédula<TAB>neto") del Excel, una persona por línea. */
export const cargarParalelo = async (periodoId: string, _p: EstadoNomina, fd: FormData): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(periodoId)) return { error: 'Periodo inválido.' };
  const porDocumento = new Map((await liquidacionesDe(periodoId)).map((l) => [l.documento, l.empleado_id]));
  const filas: { empleado_id: string; neto_excel: number }[] = [];
  const noEncontradas: string[] = [];
  for (const linea of String(fd.get('texto') ?? '').split(/\r?\n/)) {
    const [doc, neto] = linea.split(/[;\t]/).map((x) => x.trim());
    if (!doc || !neto) continue;
    const id = porDocumento.get(normalizarDocumento(doc));
    const valor = leerMonto(neto);
    if (!id || valor === null) noEncontradas.push(doc);
    else filas.push({ empleado_id: id, neto_excel: valor });
  }
  await guardarParalelo(periodoId, filas);
  await auditar({ actorId: admin.id, accion: 'paralelo_nomina', tabla: 'nomina_paralelo', registroId: periodoId, datos: { filas: filas.length } }).catch(() => {});
  revalidatePath(`/admin/nomina/${periodoId}/paralelo`);
  return noEncontradas.length
    ? { exito: `Cargadas ${filas.length}. Sin colilla en la plataforma o valor inválido: ${noEncontradas.length} (${noEncontradas.slice(0, 5).join(', ')}${noEncontradas.length > 5 ? '…' : ''}).` }
    : { exito: `Cargadas ${filas.length}.` };
};

export const guardarParametros = async (_p: EstadoNomina, fd: FormData): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  const v = (c: string) => String(fd.get(c) ?? '').trim();
  const pct = (c: string) => {
    const n = Number(v(c).replace(',', '.'));
    return Number.isFinite(n) && n >= 0 && n <= 300 ? n / 100 : null;
  };
  const vigente_desde = v('vigente_desde');
  const smmlv = leerMonto(v('smmlv'));
  const auxilio = leerMonto(v('auxilio_transporte_mes'));
  const seguridad = v('seguridad_social_periodo') ? leerMonto(v('seguridad_social_periodo')) : null;
  const [dominical, festivo, extra, retenido] = [pct('recargo_dominical'), pct('recargo_festivo'), pct('recargo_extra_diurna'), pct('porcentaje_retenido')];
  const tolerancia = Number(v('tolerancia_extra_min'));
  if (!esFechaValida(vigente_desde) || smmlv === null || auxilio === null || dominical === null || festivo === null || extra === null || retenido === null || retenido > 1 || !Number.isInteger(tolerancia)) {
    return { error: 'Revisa los valores: fechas válidas, montos en pesos y porcentajes entre 0 y 100.' };
  }
  if (v('seguridad_social_periodo') && seguridad === null) return { error: 'Seguridad social inválida.' };
  await guardarParametro({
    vigente_desde,
    smmlv,
    auxilio_transporte_mes: auxilio,
    seguridad_social_periodo: seguridad,
    recargo_dominical: dominical,
    recargo_festivo: festivo,
    recargo_extra_diurna: extra,
    porcentaje_retenido: retenido,
    tolerancia_extra_min: tolerancia,
    confirmado: fd.get('confirmado') === 'on',
    nota: v('nota') || null,
  });
  await auditar({ actorId: admin.id, accion: 'parametros_nomina', tabla: 'parametros_nomina', registroId: admin.id, datos: { vigente_desde } }).catch(() => {});
  revalidatePath('/admin/nomina/parametros');
  return { exito: 'Guardado. Recalcula los periodos abiertos para aplicarlo.' };
};
