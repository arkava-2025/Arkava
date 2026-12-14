import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import type { AsignadoDia } from '@/lib/asistencia/por-obra';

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

/** Asignados a cada obra ese día (según sus asignaciones, obras no terminadas) y su permiso de día completo, si lo tienen. */
export const asignadosDelDia = async (fecha: string): Promise<{ asignados: AsignadoDia[]; opcional: boolean }> => {
  const db = supabaseAdmin();
  const [asig, permisos, festivo] = await Promise.all([
    db
      .from('asignaciones')
      .select('empleado_id, empleados!inner(nombres, apellidos, estado), proyectos!inner(id, nombre, estado, hora_entrada, corte_puntos_min, corte_tarde_min, corte_grave_min)')
      .lte('desde', fecha)
      .or(`hasta.is.null,hasta.gte.${fecha}`),
    db.from('permisos').select('empleado_id, motivo').eq('tipo', 'dias').eq('estado', 'aprobada').lte('fecha_inicio', fecha).gte('fecha_fin', fecha),
    db.from('festivos').select('fecha').eq('fecha', fecha).maybeSingle(),
  ]);
  const permiso = new Map((revisar(permisos) as { empleado_id: string; motivo: string }[]).map((p) => [p.empleado_id, p.motivo]));
  const filas = revisar(asig) as unknown as {
    empleado_id: string;
    empleados: { nombres: string; apellidos: string; estado: string };
    proyectos: ObraDelDia & { estado: string };
  }[];
  const asignados = filas
    // El retiro ya cierra la asignación (vale para fechas pasadas); un inactivo no cuenta como falta.
    .filter((f) => f.empleados.estado !== 'inactivo' && f.proyectos.estado !== 'terminado')
    .map((f) => {
      const p = f.proyectos;
      return {
        empleado_id: f.empleado_id,
        nombre: `${f.empleados.nombres} ${f.empleados.apellidos}`,
        obra: { id: p.id, nombre: p.nombre, hora_entrada: p.hora_entrada.slice(0, 5), corte_puntos_min: p.corte_puntos_min, corte_tarde_min: p.corte_tarde_min, corte_grave_min: p.corte_grave_min },
        permiso: permiso.get(f.empleado_id) ?? null,
      };
    });
  // Domingos y festivos son opcionales: no venir no es falta.
  return { asignados, opcional: new Date(`${fecha}T12:00:00Z`).getUTCDay() === 0 || revisar(festivo) !== null };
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
