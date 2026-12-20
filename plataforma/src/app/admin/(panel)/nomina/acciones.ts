'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auditar } from '@/lib/db/auditoria';
import {
  abrirPeriodo,
  agregarLineaManual,
  aprobarLiquidacion,
  cerrarPeriodo,
  marcarPagado,
  borrarLineaManual,
  desaprobarLiquidacion,
  empleadosPorDocumento,
  guardarParalelo,
  guardarParametro,
  liquidacionesDe,
  obtenerPeriodo,
  recalcularColilla,
  recalcularPeriodo,
} from '@/lib/db/nomina';
import { guardarReglasAdelantos } from '@/lib/db/prestamos';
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
  const pendientes = (await liquidacionesDe(periodoId)).filter((l) => l.estado === 'borrador' && l.avisos.length === 0 && l.neto >= 0);
  let aprobadas = 0;
  for (const l of pendientes) if (!(await aprobarLiquidacion(l.id, admin.id)).error) aprobadas += 1;
  await auditar({ actorId: admin.id, accion: 'aprobar_colillas', tabla: 'nomina_liquidaciones', registroId: periodoId, datos: { cantidad: aprobadas } }).catch(() => {});
  revalidatePath(`/admin/nomina/${periodoId}`);
  return { exito: `Aprobadas ${aprobadas} colillas sin avisos. Revisa una por una las que tienen avisos.` };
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
  const aviso = await ajustarColilla(liq);
  revalidatePath(ruta);
  return { exito: `Línea agregada.${aviso}` };
};

/** Los préstamos se ajustan a lo que queda del neto: tras tocar una línea manual se recalcula la colilla. */
const ajustarColilla = async (liq: string): Promise<string> => {
  try {
    await recalcularColilla(liq);
    return '';
  } catch {
    return ' No se pudo recalcular la colilla: pulsa "Recalcular borradores" para ajustar los préstamos.';
  }
};

export const borrarLinea = async (linea: string, liq: string, ruta: string): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(linea) || !UUID.test(liq)) return { error: 'Línea inválida.' };
  const r = await borrarLineaManual(linea);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'borrar_linea_nomina', tabla: 'nomina_lineas', registroId: linea }).catch(() => {});
  const aviso = await ajustarColilla(liq);
  revalidatePath(ruta);
  return aviso ? { error: aviso.trim() } : {};
};

export const aprobar = async (liq: string, ruta: string): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(liq)) return { error: 'Colilla inválida.' };
  const r = await aprobarLiquidacion(liq, admin.id);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'aprobar_colilla', tabla: 'nomina_liquidaciones', registroId: liq }).catch(() => {});
  revalidatePath(ruta);
  return {};
};

export const desaprobar = async (liq: string, ruta: string): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(liq)) return { error: 'Colilla inválida.' };
  const r = await desaprobarLiquidacion(liq);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'desaprobar_colilla', tabla: 'nomina_liquidaciones', registroId: liq }).catch(() => {});
  revalidatePath(ruta);
  return {};
};

/** Neto del Excel: acepta $, puntos de miles, 0 y negativos. */
const leerNeto = (s: string): number | null => {
  const limpio = s.trim().replace(/^\$\s*/, '');
  const negativo = /^[-−]/.test(limpio);
  const sinSigno = limpio.replace(/^[-−]\s*\$?\s*/, '');
  if (/^0+([.,]0+)?$/.test(sinSigno)) return 0;
  const v = leerMonto(sinSigno);
  return v === null ? null : negativo ? -v : v;
};

/**
 * Paralelo: admin pega del Excel una persona por línea, separada por ";" o tabulador.
 * Sirve "cédula;neto" o "nombre;cédula;neto": la última columna es el neto y la
 * anterior la cédula. Las filas sin número (encabezados) se ignoran.
 */
export const cargarParalelo = async (periodoId: string, _p: EstadoNomina, fd: FormData): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(periodoId)) return { error: 'Periodo inválido.' };
  const leidas: { documento: string; neto: number }[] = [];
  const invalidas: string[] = [];
  for (const linea of String(fd.get('texto') ?? '').split(/\r?\n/)) {
    const partes = linea.split(/[;\t]/).map((x) => x.trim());
    if (partes.length < 2) continue;
    const documento = normalizarDocumento(partes.at(-2) ?? '');
    const netoTexto = partes.at(-1) ?? '';
    if (!documento && !/\d/.test(netoTexto)) continue;
    const neto = leerNeto(netoTexto);
    if (!documento || neto === null) invalidas.push(partes.at(-2) || linea.slice(0, 20));
    else leidas.push({ documento, neto });
  }
  const ids = await empleadosPorDocumento([...new Set(leidas.map((l) => l.documento))]);
  // Si una cédula se repite, vale la última.
  const porEmpleado = new Map<string, number>();
  for (const l of leidas) {
    const id = ids.get(l.documento);
    if (id) porEmpleado.set(id, l.neto);
    else invalidas.push(l.documento);
  }
  const filas = [...porEmpleado].map(([empleado_id, neto_excel]) => ({ empleado_id, neto_excel }));
  await guardarParalelo(periodoId, filas);
  await auditar({ actorId: admin.id, accion: 'paralelo_nomina', tabla: 'nomina_paralelo', registroId: periodoId, datos: { filas: filas.length } }).catch(() => {});
  revalidatePath(`/admin/nomina/${periodoId}/paralelo`);
  return invalidas.length
    ? { exito: `Cargadas ${filas.length}. Cédula desconocida o valor inválido: ${invalidas.length} (${invalidas.slice(0, 5).join(', ')}${invalidas.length > 5 ? '…' : ''}).` }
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
  const seguridad = !v('seguridad_social_periodo') ? null : /^0+$/.test(v('seguridad_social_periodo')) ? 0 : leerMonto(v('seguridad_social_periodo'));
  const [dominical, festivo, extra, retenido] = [pct('recargo_dominical'), pct('recargo_festivo'), pct('recargo_extra_diurna'), pct('porcentaje_retenido')];
  const tolerancia = Number(v('tolerancia_extra_min'));
  if (!esFechaValida(vigente_desde) || smmlv === null || auxilio === null || dominical === null || festivo === null || extra === null || retenido === null || retenido > 1 || !v('tolerancia_extra_min') || !Number.isInteger(tolerancia) || tolerancia < 0 || tolerancia > 240) {
    return { error: 'Revisa los valores: fechas válidas, montos en pesos, porcentajes entre 0 y 100 y tolerancia entre 0 y 240 minutos.' };
  }
  if (v('seguridad_social_periodo') && seguridad === null) return { error: 'Seguridad social inválida.' };
  const valores = {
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
  };
  await guardarParametro(valores);
  await auditar({ actorId: admin.id, accion: 'parametros_nomina', tabla: 'parametros_nomina', registroId: admin.id, datos: valores }).catch(() => {});
  revalidatePath('/admin/nomina/parametros');
  return { exito: 'Guardado. Recalcula los periodos abiertos para aplicarlo.' };
};

export const guardarAdelantos = async (_p: EstadoNomina, fd: FormData): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  const maximoTexto = String(fd.get('maximo') ?? '').trim();
  const maximo = maximoTexto ? leerMonto(maximoTexto) : null;
  const maxActivos = Number(String(fd.get('max_activos') ?? ''));
  if (maximoTexto && maximo === null) return { error: 'Monto máximo inválido (o déjalo vacío para no poner tope).' };
  if (!Number.isInteger(maxActivos) || maxActivos < 1 || maxActivos > 5) return { error: 'Los préstamos a la vez deben ser entre 1 y 5.' };
  const porcentajeTexto = String(fd.get('porcentaje') ?? '').trim().replace(',', '.');
  const porcentaje = porcentajeTexto ? Number(porcentajeTexto) : null;
  if (porcentaje !== null && (!Number.isFinite(porcentaje) || porcentaje <= 0 || porcentaje > 100)) return { error: 'El porcentaje va de 1 a 100 (o vacío para no usarlo).' };
  const dias = Number(String(fd.get('dias_catorcena') ?? ''));
  if (!Number.isInteger(dias) || dias < 1 || dias > 14) return { error: 'Los días de la catorcena van de 1 a 14.' };
  const reglas = { habilitados: fd.get('habilitados') === 'on', maximo, max_activos: maxActivos, porcentaje, dias_catorcena: dias };
  await guardarReglasAdelantos(reglas);
  await auditar({ actorId: admin.id, accion: 'reglas_adelantos', tabla: 'parametros', registroId: admin.id, datos: reglas }).catch(() => {});
  revalidatePath('/admin/nomina/parametros');
  return { exito: reglas.habilitados ? 'Guardado. Los empleados ya pueden pedir préstamos desde Somos.' : 'Guardado. Los préstamos desde Somos están apagados.' };
};

export const cerrar = async (periodoId: string, _p: EstadoNomina, fd: FormData): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(periodoId)) return { error: 'Periodo inválido.' };
  if (fd.get('confirmo') !== 'on') return { error: 'Marca la casilla para confirmar: después no se puede editar.' };
  const r = await cerrarPeriodo(periodoId, admin.id);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'cerrar_periodo_nomina', tabla: 'nomina_periodos', registroId: periodoId, datos: { colillas: r.data } }).catch(() => {});
  revalidatePath(`/admin/nomina/${periodoId}`);
  return { exito: `Periodo cerrado con ${r.data} colillas. Descarga los pagos y las colillas.` };
};

export const pagado = async (periodoId: string): Promise<EstadoNomina> => {
  const admin = await requireAdmin();
  if (!UUID.test(periodoId)) return { error: 'Periodo inválido.' };
  const r = await marcarPagado(periodoId);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'marcar_pagado_nomina', tabla: 'nomina_periodos', registroId: periodoId }).catch(() => {});
  revalidatePath(`/admin/nomina/${periodoId}`);
  return {};
};
