import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';

/** Asistencia vista desde admin: marcaciones del día con sus fotos (URL firmada de 5 minutos). */

export interface MarcacionAdmin {
  id: string;
  empleado_id: string;
  nombre: string;
  proyecto_id: string;
  tipo: 'entrada' | 'salida';
  hora: string;
  estado: 'valida' | 'en_revision' | 'rechazada';
  offline: boolean;
  foto_path: string | null;
}

export interface ObraDelDia {
  id: string;
  nombre: string;
  hora_entrada: string;
  corte_puntos_min: number;
  corte_tarde_min: number;
  corte_grave_min: number;
}

export const marcacionesDelDia = async (fecha: string): Promise<{ marcaciones: MarcacionAdmin[]; obras: ObraDelDia[] }> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('marcaciones')
      .select(
        'id, empleado_id, proyecto_id, tipo, hora, estado, offline, foto_path, empleados(nombres, apellidos), proyectos(id, nombre, hora_entrada, corte_puntos_min, corte_tarde_min, corte_grave_min)',
      )
      .eq('fecha', fecha)
      .order('hora'),
  ) as unknown as (Omit<MarcacionAdmin, 'nombre'> & { empleados: { nombres: string; apellidos: string }; proyectos: ObraDelDia })[];
  const obras = new Map<string, ObraDelDia>();
  for (const f of filas) obras.set(f.proyectos.id, { ...f.proyectos, hora_entrada: f.proyectos.hora_entrada.slice(0, 5) });
  return {
    marcaciones: filas.map((f) => ({
      id: f.id,
      empleado_id: f.empleado_id,
      nombre: `${f.empleados.nombres} ${f.empleados.apellidos}`,
      proyecto_id: f.proyecto_id,
      tipo: f.tipo,
      hora: f.hora,
      estado: f.estado,
      offline: f.offline,
      foto_path: f.foto_path,
    })),
    obras: [...obras.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  };
};

/** Asignados a cada obra ese día que no tienen ninguna marcación no rechazada. */
export const sinMarcar = async (fecha: string, conMarcacion: Set<string>): Promise<{ empleado_id: string; nombre: string; obra: string }[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('asignaciones')
      .select('empleado_id, empleados!inner(nombres, apellidos, estado), proyectos!inner(nombre, estado)')
      .lte('desde', fecha)
      .or(`hasta.is.null,hasta.gte.${fecha}`),
  ) as unknown as { empleado_id: string; empleados: { nombres: string; apellidos: string; estado: string }; proyectos: { nombre: string; estado: string } }[];
  return filas
    .filter((f) => f.empleados.estado === 'activo' && f.proyectos.estado !== 'terminado' && !conMarcacion.has(f.empleado_id))
    .map((f) => ({ empleado_id: f.empleado_id, nombre: `${f.empleados.nombres} ${f.empleados.apellidos}`, obra: f.proyectos.nombre }))
    .sort((a, b) => a.obra.localeCompare(b.obra, 'es') || a.nombre.localeCompare(b.nombre, 'es'));
};

/** URLs firmadas (5 minutos) para mostrar fotos de buckets privados. */
export const urlsFirmadas = async (bucket: 'marcaciones' | 'obra', rutas: string[]): Promise<Record<string, string>> => {
  if (rutas.length === 0) return {};
  const { data, error } = await supabaseAdmin().storage.from(bucket).createSignedUrls(rutas, 300);
  if (error) return {};
  const urls: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) urls[d.path] = d.signedUrl;
  return urls;
};

export const revisarMarcacion = async (id: string, estado: 'valida' | 'rechazada', adminId: string): Promise<string | null> => {
  const { error } = await supabaseAdmin().rpc('revisar_marcacion', { p_id: id, p_estado: estado, p_admin: adminId });
  if (!error) return null;
  if (error.code === 'P0001') return error.message;
  throw new Error(error.message);
};

/** Todas las marcaciones en revisión, de cualquier fecha (las sin internet suelen llegar días después). */
export const marcacionesEnRevision = async (): Promise<(MarcacionAdmin & { fecha: string; obra: string })[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('marcaciones')
      .select('id, empleado_id, proyecto_id, tipo, hora, fecha, estado, offline, foto_path, empleados(nombres, apellidos), proyectos(nombre)')
      .eq('estado', 'en_revision')
      .order('hora'),
  ) as unknown as (Omit<MarcacionAdmin, 'nombre'> & { fecha: string; empleados: { nombres: string; apellidos: string }; proyectos: { nombre: string } })[];
  return filas.map((f) => ({
    id: f.id,
    empleado_id: f.empleado_id,
    nombre: `${f.empleados.nombres} ${f.empleados.apellidos}`,
    proyecto_id: f.proyecto_id,
    tipo: f.tipo,
    hora: f.hora,
    estado: f.estado,
    offline: f.offline,
    foto_path: f.foto_path,
    fecha: f.fecha,
    obra: f.proyectos.nombre,
  }));
};
