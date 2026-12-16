'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { empleadosPorDocumento, recalcularEmpleado } from '@/lib/db/nomina';
import { registrarRetenidosIniciales } from '@/lib/db/nomina-cargos';
import { abonarPrestamo, anularPrestamo, cambiarCuota, crearPrestamos, empleadoDePrestamo, type TipoPrestamo } from '@/lib/db/prestamos';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { leerMonto } from '@/lib/dinero';
import { esFechaValida } from '@/lib/fechas';
import { requireAdmin } from '@/lib/guardias';
import { leerSaldosIniciales, type TipoSaldoInicial } from '@/lib/nomina/listas';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIPOS: TipoPrestamo[] = ['adelanto', 'prestamo', 'arriendo'];

export interface EstadoPrestamo {
  error?: string;
  exito?: string;
}

/** Recalcula las colillas abiertas de la persona; si falla, lo dice sin perder lo guardado. */
const recalcular = async (empleadoId: string): Promise<string> => {
  try {
    await recalcularEmpleado(empleadoId);
    return '';
  } catch {
    return ' No se pudo recalcular su colilla: pulsa "Recalcular borradores" en el periodo abierto.';
  }
};

/** Cuota opcional: vacía = todo el saldo en la siguiente nómina. */
const leerCuota = (texto: string): number | null | undefined => (texto.trim() ? (leerMonto(texto) ?? undefined) : null);

export const crear = async (_p: EstadoPrestamo, fd: FormData): Promise<EstadoPrestamo> => {
  const admin = await requireAdmin();
  const v = (c: string) => String(fd.get(c) ?? '').trim();
  const empleado_id = v('empleado_id');
  const tipo = v('tipo') as TipoPrestamo;
  const monto = leerMonto(v('monto'));
  const cuota = leerCuota(v('cuota'));
  const cobrar_desde = v('cobrar_desde');
  const motivo = v('motivo').slice(0, 120);
  if (!UUID.test(empleado_id)) return { error: 'Elige el empleado.' };
  if (!TIPOS.includes(tipo)) return { error: 'Elige el tipo.' };
  if (monto === null || monto > 100_000_000) return { error: 'Monto inválido.' };
  if (cuota === undefined || (cuota !== null && cuota > monto)) return { error: 'La cuota debe ser un monto que no pase del total (o vacía para cobrar todo).' };
  if (!esFechaValida(cobrar_desde)) return { error: 'Elige desde cuándo se cobra.' };
  if (!motivo) return { error: 'Escribe el motivo.' };
  const [id] = await crearPrestamos([{ empleado_id, tipo, monto, cuota, cobrar_desde, motivo }], admin.id);
  await auditar({ actorId: admin.id, accion: 'crear_prestamo', tabla: 'prestamos', registroId: id, datos: { tipo, monto, cuota, cobrar_desde } }).catch(() => {});
  const aviso = await recalcular(empleado_id);
  revalidatePath('/admin/nomina/prestamos');
  return { exito: `Registrado. Se descuenta solo en la nómina que termina desde ${cobrar_desde}.${aviso}` };
};

export const actualizarCuota = async (id: string, _p: EstadoPrestamo, fd: FormData): Promise<EstadoPrestamo> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Préstamo inválido.' };
  const cuota = leerCuota(String(fd.get('cuota') ?? ''));
  if (cuota === undefined) return { error: 'Cuota inválida.' };
  const empleado = await cambiarCuota(id, cuota);
  if (!empleado) return { error: 'Solo se cambia la cuota de un préstamo activo.' };
  await auditar({ actorId: admin.id, accion: 'cuota_prestamo', tabla: 'prestamos', registroId: id, datos: { cuota } }).catch(() => {});
  const aviso = await recalcular(empleado);
  revalidatePath(`/admin/nomina/prestamos/${id}`);
  return { exito: `${cuota === null ? 'Se cobrará todo el saldo.' : 'Cuota actualizada.'}${aviso}` };
};

export const abonar = async (id: string, _p: EstadoPrestamo, fd: FormData): Promise<EstadoPrestamo> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Préstamo inválido.' };
  const tipo = fd.get('tipo') === 'condonacion' ? 'condonacion' : 'pago';
  const monto = leerMonto(String(fd.get('monto') ?? ''));
  const fecha = String(fd.get('fecha') ?? '');
  const motivo = String(fd.get('motivo') ?? '').trim().slice(0, 200);
  if (monto === null) return { error: 'Monto inválido.' };
  if (!esFechaValida(fecha)) return { error: 'Elige la fecha.' };
  const r = await abonarPrestamo(id, { tipo, monto, fecha, motivo }, admin.id);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: tipo === 'pago' ? 'abono_prestamo' : 'condonar_prestamo', tabla: 'prestamos', registroId: id, datos: { monto, fecha, motivo } }).catch(() => {});
  const empleado = await empleadoDePrestamo(id);
  const aviso = empleado ? await recalcular(empleado) : '';
  revalidatePath(`/admin/nomina/prestamos/${id}`);
  return { exito: `${tipo === 'pago' ? 'Abono registrado.' : 'Saldo condonado.'}${aviso}` };
};

export const anular = async (id: string, _p: EstadoPrestamo, fd: FormData): Promise<EstadoPrestamo> => {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return { error: 'Préstamo inválido.' };
  const motivo = String(fd.get('motivo') ?? '').trim().slice(0, 200);
  const r = await anularPrestamo(id, motivo, admin.id);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'anular_prestamo', tabla: 'prestamos', registroId: id, datos: { motivo } }).catch(() => {});
  const empleado = await empleadoDePrestamo(id);
  const aviso = empleado ? await recalcular(empleado) : '';
  revalidatePath(`/admin/nomina/prestamos/${id}`);
  return { exito: `Anulado.${aviso}` };
};

// Saldos iniciales del Excel: primero se previsualizan, luego admin confirma fila por fila.
export interface FilaSaldo {
  documento: string;
  empleado_id: string;
  empleado: string;
  tipo: TipoSaldoInicial;
  monto: number;
  detalle: string;
}

export interface EstadoSaldos {
  error?: string;
  exito?: string;
  filas?: FilaSaldo[];
  invalidas?: string[];
}

export const previsualizarSaldos = async (_p: EstadoSaldos, fd: FormData): Promise<EstadoSaldos> => {
  await requireAdmin();
  const { filas, invalidas } = leerSaldosIniciales(String(fd.get('texto') ?? ''));
  if (!filas.length) return { error: 'No se encontró ninguna fila válida.', invalidas };
  const ids = await empleadosPorDocumento([...new Set(filas.map((f) => f.documento))]);
  const nombres = new Map(
    (revisar(await supabaseAdmin().from('empleados').select('id, nombres, apellidos').in('id', [...ids.values()])) as { id: string; nombres: string; apellidos: string }[]).map((e) => [
      e.id,
      `${e.nombres} ${e.apellidos}`,
    ]),
  );
  const desconocidas = filas.filter((f) => !ids.has(f.documento)).map((f) => `${f.documento} (cédula desconocida)`);
  return {
    filas: filas.filter((f) => ids.has(f.documento)).map((f) => ({ ...f, empleado_id: ids.get(f.documento)!, empleado: nombres.get(ids.get(f.documento)!) ?? f.documento })),
    invalidas: [...invalidas, ...desconocidas],
  };
};

export const confirmarSaldos = async (_p: EstadoSaldos, fd: FormData): Promise<EstadoSaldos> => {
  const admin = await requireAdmin();
  const cobrar_desde = String(fd.get('cobrar_desde') ?? '');
  if (!esFechaValida(cobrar_desde)) return { ..._p, error: 'Elige desde cuándo se cobran los préstamos.' };
  let elegidas: FilaSaldo[];
  try {
    elegidas = (JSON.parse(String(fd.get('filas') ?? '[]')) as FilaSaldo[]).filter(
      (f) => UUID.test(f.empleado_id) && ['prestamo', 'arriendo', 'adelanto', 'retenido'].includes(f.tipo) && Number.isFinite(f.monto) && f.monto > 0 && f.monto <= 100_000_000,
    );
  } catch {
    return { ..._p, error: 'Selección inválida.' };
  }
  if (!elegidas.length) return { ..._p, error: 'Marca al menos un saldo.' };
  const prestamos = elegidas.filter((f) => f.tipo !== 'retenido');
  const retenidos = elegidas.filter((f) => f.tipo === 'retenido');
  if (prestamos.length) {
    await crearPrestamos(
      prestamos.map((f) => ({ empleado_id: f.empleado_id, tipo: f.tipo as TipoPrestamo, monto: f.monto, cuota: null, cobrar_desde, motivo: f.detalle || 'Saldo del Excel' })),
      admin.id,
      'saldo_inicial',
    );
  }
  await registrarRetenidosIniciales(retenidos.map((f) => ({ empleado_id: f.empleado_id, monto: f.monto, detalle: f.detalle })), admin.id);
  await auditar({ actorId: admin.id, accion: 'saldos_iniciales_nomina', tabla: 'prestamos', registroId: admin.id, datos: { prestamos: prestamos.length, retenidos: retenidos.length } }).catch(() => {});
  let aviso = '';
  for (const e of new Set(prestamos.map((f) => f.empleado_id))) aviso ||= await recalcular(e);
  revalidatePath('/admin/nomina/prestamos');
  return { exito: `Cargados ${prestamos.length} préstamos o arriendos y ${retenidos.length} saldos retenidos. Revisa la cuota de cada arriendo.${aviso}` };
};

