import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import type { MotivoLlamado } from '@/lib/llamados/memorando';
import type { DatosLlamado } from '@/lib/llamados/validar';

/** Llamados de atención: los propone el sistema (cierre y medición) o los crea admin. */

export type EstadoLlamado = 'pendiente' | 'emitido' | 'firmado' | 'anulado';
export const ESTADOS_LLAMADO: EstadoLlamado[] = ['pendiente', 'emitido', 'firmado', 'anulado'];

export interface LlamadoFila {
  id: string;
  empleado_id: string;
  empleado: string;
  fecha: string;
  motivo: MotivoLlamado;
  origen: 'sistema' | 'admin';
  descripcion: string;
  estado: EstadoLlamado;
  hecho_corregido: boolean;
}

export interface LlamadoDetalle extends LlamadoFila {
  documento: string;
  cargo: string | null;
  documento_path: string | null;
  firma_path: string | null;
  emitido_en: string | null;
  firmado_en: string | null;
  anulado_en: string | null;
  motivo_anulacion: string | null;
  creado_en: string;
}

type ConEmpleado<T> = T & { empleados: { nombres: string; apellidos: string; documento?: string; cargo?: string | null } };
const nombre = (e: { nombres: string; apellidos: string }) => `${e.nombres} ${e.apellidos}`;
const COLUMNAS = 'id, empleado_id, fecha, motivo, origen, descripcion, estado, hecho_corregido';

export const listarLlamados = async (estado: EstadoLlamado, empleadoId?: string): Promise<LlamadoFila[]> => {
  let q = supabaseAdmin().from('llamados_atencion').select(`${COLUMNAS}, empleados(nombres, apellidos)`).eq('estado', estado);
  if (empleadoId) q = q.eq('empleado_id', empleadoId);
  const filas = revisar(await q.order('fecha', { ascending: false }).limit(300)) as unknown as ConEmpleado<Omit<LlamadoFila, 'empleado'>>[];
  return filas.map(({ empleados, ...l }) => ({ ...l, empleado: nombre(empleados) }));
};

export const llamadosDeEmpleado = async (empleadoId: string): Promise<Omit<LlamadoFila, 'empleado'>[]> =>
  revisar(
    await supabaseAdmin().from('llamados_atencion').select(COLUMNAS).eq('empleado_id', empleadoId).order('fecha', { ascending: false }).limit(200),
  ) as Omit<LlamadoFila, 'empleado'>[];

export const contarPorEstado = async (): Promise<Record<EstadoLlamado, number>> => {
  const db = supabaseAdmin();
  const cuentas = await Promise.all(
    ESTADOS_LLAMADO.map(async (e) => {
      const { count, error } = await db.from('llamados_atencion').select('id', { count: 'exact', head: true }).eq('estado', e);
      if (error) throw new Error(error.message);
      return [e, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(cuentas) as Record<EstadoLlamado, number>;
};

/** Emitidos o firmados cuyo hecho se corrigió después: admin decide si anula el emitido. */
export const contarHechoCorregido = async (): Promise<number> => {
  const { count, error } = await supabaseAdmin()
    .from('llamados_atencion')
    .select('id', { count: 'exact', head: true })
    .eq('hecho_corregido', true)
    .in('estado', ['emitido', 'firmado']);
  if (error) throw new Error(error.message);
  return count ?? 0;
};

export const obtenerLlamado = async (id: string): Promise<LlamadoDetalle | null> => {
  const fila = revisar(
    await supabaseAdmin()
      .from('llamados_atencion')
      .select(`${COLUMNAS}, documento_path, firma_path, emitido_en, firmado_en, anulado_en, motivo_anulacion, creado_en, empleados(nombres, apellidos, documento, cargo)`)
      .eq('id', id)
      .maybeSingle(),
  ) as unknown as ConEmpleado<Omit<LlamadoDetalle, 'empleado' | 'documento' | 'cargo'>> | null;
  if (!fila) return null;
  const { empleados, ...l } = fila;
  return { ...l, empleado: nombre(empleados), documento: empleados.documento ?? '', cargo: empleados.cargo ?? null };
};

/** Errores de negocio de las funciones SQL (raise exception) se devuelven como mensaje. */
const rpc = async (fn: string, args: Record<string, unknown>): Promise<{ data?: unknown; error?: string }> => {
  const { data, error } = await supabaseAdmin().rpc(fn, args);
  if (!error) return { data };
  if (error.code === 'P0001') return { error: error.message };
  throw new Error(error.message);
};

export const crearLlamado = async (d: DatosLlamado, adminId: string) =>
  rpc('crear_llamado', { p_empleado: d.empleado_id, p_fecha: d.fecha, p_motivo: d.motivo, p_descripcion: d.descripcion, p_admin: adminId }) as Promise<{
    data?: string;
    error?: string;
  }>;

const subir = async (ruta: string, cuerpo: Uint8Array | File, tipo: string) => {
  // Ruta única y sin sobrescribir: un documento ya guardado nunca se reemplaza.
  const { error } = await supabaseAdmin().storage.from('documentos').upload(ruta, cuerpo, { contentType: tipo, upsert: false });
  if (error) throw new Error(error.message);
};

const borrar = async (ruta: string) => {
  await supabaseAdmin().storage.from('documentos').remove([ruta]);
};

/** Sube el archivo y llama la función; si la función lo rechaza (estado cambió), borra el archivo. */
const subirYConfirmar = async (ruta: string, cuerpo: Uint8Array | File, tipo: string, fn: string, args: Record<string, unknown>) => {
  await subir(ruta, cuerpo, tipo);
  try {
    const r = await rpc(fn, args);
    if (r.error) await borrar(ruta);
    return r;
  } catch (e) {
    await borrar(ruta);
    throw e;
  }
};

export const emitirLlamado = (id: string, pdf: Uint8Array, adminId: string) => {
  const ruta = `llamados/${id}/memorando-${Date.now()}.pdf`;
  return subirYConfirmar(ruta, pdf, 'application/pdf', 'emitir_llamado', { p_id: id, p_documento: ruta, p_admin: adminId });
};

export const firmarLlamado = (id: string, archivo: { archivo: File; extension: string; tipo: string } | null, adminId: string) => {
  if (!archivo) return rpc('firmar_llamado', { p_id: id, p_firma: null, p_admin: adminId });
  const ruta = `llamados/${id}/firma-${Date.now()}.${archivo.extension}`;
  return subirYConfirmar(ruta, archivo.archivo, archivo.tipo, 'firmar_llamado', { p_id: id, p_firma: ruta, p_admin: adminId });
};

export const editarLlamado = (id: string, descripcion: string, adminId: string) => rpc('editar_llamado', { p_id: id, p_descripcion: descripcion, p_admin: adminId });

export const anularLlamado = (id: string, motivo: string, adminId: string) => rpc('anular_llamado', { p_id: id, p_motivo: motivo, p_admin: adminId });

/** URL temporal (1 min) para abrir un documento privado; se pide al momento de abrirlo. */
export const urlDocumento = async (ruta: string | null): Promise<string | null> => {
  if (!ruta) return null;
  const { data, error } = await supabaseAdmin().storage.from('documentos').createSignedUrl(ruta, 60);
  if (error) throw new Error(error.message);
  return data.signedUrl;
};
