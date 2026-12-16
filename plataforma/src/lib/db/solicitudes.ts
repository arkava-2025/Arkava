import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import type { TipoPermiso } from '@/lib/reglas/jornada';
import type { Incapacidad, SolicitudPermiso, TipoIncapacidad } from '@/lib/somos/solicitudes';

/** Permisos e incapacidades: los pide el empleado en Somos y los resuelve admin. */

export type EstadoSolicitud = 'pendiente' | 'aprobada' | 'rechazada' | 'cancelada';

export interface SolicitudFila {
  clase: 'permiso' | 'incapacidad';
  id: string;
  empleado_id: string;
  empleado: string;
  tipo: TipoPermiso | TipoIncapacidad;
  fecha_inicio: string;
  fecha_fin: string;
  hora: string | null;
  /** Motivo del permiso o entidad + observación de la incapacidad. */
  detalle: string;
  origen: 'admin' | 'empleado';
  estado: EstadoSolicitud;
  comentario_admin: string | null;
  soporte_path: string | null;
  /** Cancelada por administración (anulada después de aprobarla), no por el empleado. */
  anuladaPorAdmin: boolean;
  creado_en: string;
}

type ConEmpleado = { empleados: { nombres: string; apellidos: string } | null };
const nombre = (e: ConEmpleado['empleados']) => (e ? `${e.nombres} ${e.apellidos}` : '');

const leer = async (filtro: { empleadoId?: string; estados?: EstadoSolicitud[]; soloEmpleado?: boolean; limite: number; antiguasPrimero?: boolean }): Promise<SolicitudFila[]> => {
  const db = supabaseAdmin();
  let qp = db
    .from('permisos')
    .select('id, empleado_id, tipo, fecha_inicio, fecha_fin, hora, motivo, origen, estado, comentario_admin, resuelta_por, creado_en, empleados(nombres, apellidos)')
    .order('creado_en', { ascending: false })
    .limit(filtro.limite);
  let qi = db
    .from('incapacidades')
    .select('id, empleado_id, tipo, fecha_inicio, fecha_fin, entidad, observacion, estado, comentario_admin, resuelta_por, soporte_path, creado_en, empleados(nombres, apellidos)')
    .order('creado_en', { ascending: false })
    .limit(filtro.limite);
  if (filtro.empleadoId) {
    qp = qp.eq('empleado_id', filtro.empleadoId);
    qi = qi.eq('empleado_id', filtro.empleadoId);
  }
  if (filtro.estados) {
    qp = qp.in('estado', filtro.estados);
    qi = qi.in('estado', filtro.estados);
  }
  if (filtro.soloEmpleado) qp = qp.eq('origen', 'empleado');
  const [permisos, incapacidades] = await Promise.all([qp, qi]);
  const filas: SolicitudFila[] = [
    ...(revisar(permisos) as unknown as (ConEmpleado & { id: string; empleado_id: string; tipo: TipoPermiso; fecha_inicio: string; fecha_fin: string; hora: string | null; motivo: string; origen: 'admin' | 'empleado'; estado: EstadoSolicitud; comentario_admin: string | null; resuelta_por: string | null; creado_en: string })[]).map(
      (p) => ({
        clase: 'permiso' as const,
        id: p.id,
        empleado_id: p.empleado_id,
        empleado: nombre(p.empleados),
        tipo: p.tipo,
        fecha_inicio: p.fecha_inicio,
        fecha_fin: p.fecha_fin,
        hora: p.hora?.slice(0, 5) ?? null,
        detalle: p.motivo,
        origen: p.origen,
        estado: p.estado,
        comentario_admin: p.comentario_admin,
        soporte_path: null,
        anuladaPorAdmin: p.estado === 'cancelada' && (p.resuelta_por !== null || p.origen === 'admin'),
        creado_en: p.creado_en,
      }),
    ),
    ...(revisar(incapacidades) as unknown as (ConEmpleado & { id: string; empleado_id: string; tipo: TipoIncapacidad; fecha_inicio: string; fecha_fin: string; entidad: string; observacion: string | null; estado: EstadoSolicitud; comentario_admin: string | null; resuelta_por: string | null; soporte_path: string | null; creado_en: string })[]).map(
      (i) => ({
        clase: 'incapacidad' as const,
        id: i.id,
        empleado_id: i.empleado_id,
        empleado: nombre(i.empleados),
        tipo: i.tipo,
        fecha_inicio: i.fecha_inicio,
        fecha_fin: i.fecha_fin,
        hora: null,
        detalle: i.observacion ? `${i.entidad} · ${i.observacion}` : i.entidad,
        origen: 'empleado' as const,
        estado: i.estado,
        comentario_admin: i.comentario_admin,
        soporte_path: i.soporte_path,
        anuladaPorAdmin: i.estado === 'cancelada' && i.resuelta_por !== null,
        creado_en: i.creado_en,
      }),
    ),
  ];
  const orden = filtro.antiguasPrimero ? 1 : -1;
  return filas.sort((a, b) => (a.creado_en < b.creado_en ? -orden : orden));
};

/** Las del empleado de la sesión (permisos que pidió él o que le registró admin, e incapacidades). */
export const solicitudesDe = (empleadoId: string) => leer({ empleadoId, limite: 50 });

/** Bandeja de admin: pendientes (todas) o resueltas recientes. Solo permisos pedidos por empleados. */
export const bandejaSolicitudes = (pendientes: boolean) =>
  // Pendientes: la más antigua primero (en orden de llegada).
  leer({ estados: pendientes ? ['pendiente'] : ['aprobada', 'rechazada', 'cancelada'], soloEmpleado: true, limite: pendientes ? 200 : 100, antiguasPrimero: pendientes });

/** Máximo de solicitudes pendientes por empleado (cada incapacidad guarda un archivo). */
export const MAX_PENDIENTES = 5;

/** Pendientes del empleado y si ya tiene algo pendiente o aprobado que cruce esas fechas. */
export const chequeoSolicitud = async (empleadoId: string, desde: string, hasta: string): Promise<{ pendientes: number; cruce: boolean }> => {
  const db = supabaseAdmin();
  const [pp, pi, cp, ci] = await Promise.all([
    db.from('permisos').select('id', { count: 'exact', head: true }).eq('empleado_id', empleadoId).eq('estado', 'pendiente'),
    db.from('incapacidades').select('id', { count: 'exact', head: true }).eq('empleado_id', empleadoId).eq('estado', 'pendiente'),
    db.from('permisos').select('id', { count: 'exact', head: true }).eq('empleado_id', empleadoId).in('estado', ['pendiente', 'aprobada']).lte('fecha_inicio', hasta).gte('fecha_fin', desde),
    db.from('incapacidades').select('id', { count: 'exact', head: true }).eq('empleado_id', empleadoId).in('estado', ['pendiente', 'aprobada']).lte('fecha_inicio', hasta).gte('fecha_fin', desde),
  ]);
  const e = pp.error ?? pi.error ?? cp.error ?? ci.error;
  if (e) throw new Error(e.message);
  return { pendientes: (pp.count ?? 0) + (pi.count ?? 0), cruce: (cp.count ?? 0) + (ci.count ?? 0) > 0 };
};

export const contarSolicitudesPendientes = async (): Promise<number> => {
  const db = supabaseAdmin();
  const [p, i, a, c] = await Promise.all([
    db.from('permisos').select('id', { count: 'exact', head: true }).eq('estado', 'pendiente'),
    db.from('incapacidades').select('id', { count: 'exact', head: true }).eq('estado', 'pendiente'),
    db.from('prestamos').select('id', { count: 'exact', head: true }).eq('estado', 'solicitado'),
    db.from('canjes').select('id', { count: 'exact', head: true }).eq('estado', 'solicitado'),
  ]);
  if (p.error || i.error || a.error || c.error) throw new Error((p.error ?? i.error ?? a.error ?? c.error)!.message);
  return (p.count ?? 0) + (i.count ?? 0) + (a.count ?? 0) + (c.count ?? 0);
};

export const pedirPermiso = async (empleadoId: string, s: SolicitudPermiso): Promise<string> =>
  (revisar(await supabaseAdmin().from('permisos').insert({ ...s, empleado_id: empleadoId, estado: 'pendiente', origen: 'empleado', remunerado: false }).select('id').single()) as { id: string }).id;

/** Sube el soporte y crea la incapacidad; si la inserción falla, borra el archivo. */
export const reportarIncapacidad = async (empleadoId: string, d: Incapacidad, soporte: { archivo: File; extension: string; tipo: string }): Promise<string> => {
  const db = supabaseAdmin();
  const id = crypto.randomUUID();
  const ruta = `incapacidades/${id}/soporte-${Date.now()}.${soporte.extension}`;
  const subida = await db.storage.from('documentos').upload(ruta, soporte.archivo, { contentType: soporte.tipo, upsert: false });
  if (subida.error) throw new Error(subida.error.message);
  const { error } = await db.from('incapacidades').insert({ id, empleado_id: empleadoId, ...d, soporte_path: ruta });
  if (error) {
    await db.storage.from('documentos').remove([ruta]);
    throw new Error(error.message);
  }
  return id;
};

const rpc = async (fn: string, args: Record<string, unknown>): Promise<{ error?: string }> => {
  const { error } = await supabaseAdmin().rpc(fn, args);
  if (!error) return {};
  if (error.code === 'P0001') return { error: error.message };
  throw new Error(error.message);
};

export const cancelarSolicitud = (clase: 'permiso' | 'incapacidad', id: string, empleadoId: string) =>
  rpc('cancelar_solicitud', { p_tipo: clase, p_id: id, p_empleado: empleadoId });

export const anularSolicitud = (clase: 'permiso' | 'incapacidad', id: string, comentario: string, adminId: string) =>
  rpc('anular_solicitud', { p_tipo: clase, p_id: id, p_comentario: comentario, p_admin: adminId });

export const resolverSolicitud = (clase: 'permiso' | 'incapacidad', id: string, aprobar: boolean, comentario: string, adminId: string) =>
  rpc(clase === 'permiso' ? 'resolver_permiso' : 'resolver_incapacidad', { p_id: id, p_aprobar: aprobar, p_comentario: comentario, p_admin: adminId });

/** Empleado y fechas (y soporte, si es incapacidad) para recalcular tras aprobar o abrir el soporte. */
export const solicitudPorId = async (
  clase: 'permiso' | 'incapacidad',
  id: string,
): Promise<{ empleado_id: string; fecha_inicio: string; fecha_fin: string; soporte_path: string | null } | null> => {
  const db = supabaseAdmin();
  if (clase === 'permiso') {
    const p = revisar(await db.from('permisos').select('empleado_id, fecha_inicio, fecha_fin').eq('id', id).maybeSingle()) as {
      empleado_id: string;
      fecha_inicio: string;
      fecha_fin: string;
    } | null;
    return p ? { ...p, soporte_path: null } : null;
  }
  return revisar(await db.from('incapacidades').select('empleado_id, fecha_inicio, fecha_fin, soporte_path').eq('id', id).maybeSingle()) as {
    empleado_id: string;
    fecha_inicio: string;
    fecha_fin: string;
    soporte_path: string | null;
  } | null;
};
