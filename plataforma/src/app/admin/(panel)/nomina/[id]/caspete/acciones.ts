'use server';

import { revalidatePath } from 'next/cache';
import { auditar } from '@/lib/db/auditoria';
import { borrarCaspete, cargarCaspete } from '@/lib/db/nomina-cargos';
import { empleadosPorDocumento, obtenerPeriodo, recalcularPeriodo } from '@/lib/db/nomina';
import { requireAdmin } from '@/lib/guardias';
import { leerListaCaspete } from '@/lib/nomina/listas';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EstadoCaspete {
  error?: string;
  exito?: string;
}

const recalcular = async (periodoId: string, empleados: string[]): Promise<string> => {
  try {
    const periodo = await obtenerPeriodo(periodoId);
    if (periodo) for (const e of empleados) await recalcularPeriodo(periodo, e);
    return '';
  } catch {
    return ' No se pudieron recalcular las colillas: pulsa "Recalcular borradores".';
  }
};

export const cargar = async (periodoId: string, _p: EstadoCaspete, fd: FormData): Promise<EstadoCaspete> => {
  const admin = await requireAdmin();
  if (!UUID.test(periodoId)) return { error: 'Periodo inválido.' };
  const { filas, invalidas } = leerListaCaspete(String(fd.get('texto') ?? ''));
  const ids = await empleadosPorDocumento([...new Set(filas.map((f) => f.documento))]);
  const desconocidas = filas.filter((f) => !ids.has(f.documento)).map((f) => f.documento);
  const validas = filas.filter((f) => ids.has(f.documento)).map((f) => ({ empleado_id: ids.get(f.documento)!, monto: f.monto, detalle: f.detalle }));
  if (!validas.length) return { error: `No hay filas para cargar.${invalidas.length + desconocidas.length ? ` Sin entender o cédula desconocida: ${[...invalidas, ...desconocidas].slice(0, 6).join(' · ')}` : ''}` };
  const r = await cargarCaspete(periodoId, validas, admin.id);
  if (r.error) return { error: r.error };
  await auditar({ actorId: admin.id, accion: 'cargar_caspete', tabla: 'caspete_cargos', registroId: periodoId, datos: { filas: validas.length } }).catch(() => {});
  const aviso = await recalcular(periodoId, [...new Set(validas.map((v) => v.empleado_id))]);
  revalidatePath(`/admin/nomina/${periodoId}/caspete`);
  const malas = [...invalidas, ...desconocidas];
  return { exito: `Cargados ${validas.length}.${malas.length ? ` Sin cargar (no se entendieron o cédula desconocida): ${malas.slice(0, 6).join(' · ')}${malas.length > 6 ? '…' : ''}.` : ''}${aviso}` };
};

export const borrar = async (periodoId: string, cargo: string): Promise<EstadoCaspete> => {
  const admin = await requireAdmin();
  if (!UUID.test(periodoId) || !UUID.test(cargo)) return { error: 'Cargo inválido.' };
  const r = await borrarCaspete(cargo);
  if (r.error || !r.data) return { error: r.error ?? 'No se pudo borrar.' };
  await auditar({ actorId: admin.id, accion: 'borrar_caspete', tabla: 'caspete_cargos', registroId: cargo }).catch(() => {});
  const aviso = await recalcular(periodoId, [r.data]);
  revalidatePath(`/admin/nomina/${periodoId}/caspete`);
  return aviso ? { error: aviso.trim() } : {};
};
