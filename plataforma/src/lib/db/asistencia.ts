import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import type { EsperadoDia } from '@/lib/asistencia/por-obra';
import type { DatosSemana } from '@/lib/asistencia/semana';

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
  /** Marcó en una obra donde no estaba asignado ese día. */
  fuera_de_obra: boolean;
  foto_path: string | null;
}

/** Por qué una marcación quedó en revisión. */
export const motivoRevision = (m: Pick<MarcacionAdmin, 'offline' | 'fuera_de_obra'>) =>
  [m.offline ? 'Sin internet' : null, m.fuera_de_obra ? 'No asignado a esta obra' : null].filter(Boolean).join(' · ') || 'En revisión';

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
        'id, empleado_id, proyecto_id, tipo, hora, estado, offline, fuera_de_obra, foto_path, empleados(nombres, apellidos), proyectos(id, nombre, hora_entrada, corte_puntos_min, corte_tarde_min, corte_grave_min)',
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
      fuera_de_obra: f.fuera_de_obra,
      foto_path: f.foto_path,
    })),
    obras: [...obras.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  };
};

/**
 * Quiénes debían trabajar ese día: los empleados vinculados en esa fecha (ingreso
 * hasta ese día y sin retiro anterior; el día del retiro todavía cuenta) con una
 * obra asignada ese día. Incluye su permiso de día completo aprobado, si lo tiene.
 */
export const esperadosDelDia = async (fecha: string): Promise<{ esperados: EsperadoDia[]; opcional: boolean }> => {
  const db = supabaseAdmin();
  const [empleados, asignaciones, permisos, incapacidades, festivo] = await Promise.all([
    db
      .from('empleados')
      .select('id, nombres, apellidos, estado, fecha_ingreso, fecha_retiro')
      .neq('estado', 'inactivo')
      .or(`fecha_ingreso.is.null,fecha_ingreso.lte.${fecha}`)
      .or(`fecha_retiro.is.null,fecha_retiro.gte.${fecha}`),
    db.from('asignaciones').select('empleado_id, proyectos(nombre)').lte('desde', fecha).or(`hasta.is.null,hasta.gte.${fecha}`),
    db.from('permisos').select('empleado_id, motivo').eq('tipo', 'dias').eq('estado', 'aprobada').lte('fecha_inicio', fecha).gte('fecha_fin', fecha),
    db.from('incapacidades').select('empleado_id, entidad').eq('estado', 'aprobada').lte('fecha_inicio', fecha).gte('fecha_fin', fecha),
    db.from('festivos').select('fecha').eq('fecha', fecha).maybeSingle(),
  ]);
  const permiso = new Map([
    ...(revisar(permisos) as { empleado_id: string; motivo: string }[]).map((p) => [p.empleado_id, p.motivo] as const),
    ...(revisar(incapacidades) as { empleado_id: string; entidad: string }[]).map((i) => [i.empleado_id, `Incapacidad (${i.entidad})`] as const),
  ]);
  const obraDe = new Map((revisar(asignaciones) as unknown as { empleado_id: string; proyectos: { nombre: string } }[]).map((a) => [a.empleado_id, a.proyectos.nombre]));
  const esperados = (revisar(empleados) as { id: string; nombres: string; apellidos: string }[])
    .filter((e) => obraDe.has(e.id))
    .map((e) => ({
      empleado_id: e.id,
      nombre: `${e.nombres} ${e.apellidos}`,
      obra: obraDe.get(e.id) as string,
      permiso: permiso.get(e.id) ?? null,
    }));
  // Domingos y festivos son opcionales: no venir no es falta.
  return { esperados, opcional: new Date(`${fecha}T12:00:00Z`).getUTCDay() === 0 || revisar(festivo) !== null };
};

/** URLs firmadas (5 minutos por defecto) para mostrar fotos de buckets privados. */
export const urlsFirmadas = async (bucket: 'marcaciones' | 'obra', rutas: string[], segundos = 300): Promise<Record<string, string>> => {
  if (rutas.length === 0) return {};
  const { data, error } = await supabaseAdmin().storage.from(bucket).createSignedUrls(rutas, segundos);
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
      .select('id, empleado_id, proyecto_id, tipo, hora, fecha, estado, offline, fuera_de_obra, foto_path, empleados(nombres, apellidos), proyectos(nombre)')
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
    fuera_de_obra: f.fuera_de_obra,
    foto_path: f.foto_path,
    fecha: f.fecha,
    obra: f.proyectos.nombre,
  }));
};

/** Todo lo que necesita el tablero semanal (lunes a domingo). */
export const datosSemana = async (dias: string[], hoy: string): Promise<DatosSemana> => {
  const db = supabaseAdmin();
  const [desde, hasta] = [dias[0], dias[dias.length - 1]];
  const marcaciones: DatosSemana['marcaciones'] = [];
  const [empleados, asignaciones, obras, permisos, incapacidades, especiales, primera, festivos] = await Promise.all([
    db
      .from('empleados')
      .select('id, nombres, apellidos, fecha_ingreso, fecha_retiro')
      .neq('estado', 'inactivo')
      .or(`fecha_ingreso.is.null,fecha_ingreso.lte.${hasta}`)
      .or(`fecha_retiro.is.null,fecha_retiro.gte.${desde}`),
    db.from('asignaciones').select('empleado_id, desde, hasta').lte('desde', hasta).or(`hasta.is.null,hasta.gte.${desde}`),
    db.from('proyectos').select('id, nombre, hora_entrada, corte_puntos_min, corte_tarde_min, corte_grave_min'),
    db.from('permisos').select('empleado_id, tipo, fecha_inicio, fecha_fin, hora').eq('estado', 'aprobada').lte('fecha_inicio', hasta).gte('fecha_fin', desde),
    db.from('incapacidades').select('empleado_id, fecha_inicio, fecha_fin').eq('estado', 'aprobada').lte('fecha_inicio', hasta).gte('fecha_fin', desde),
    db.from('horarios_especiales').select('empleado_id, dias_semana, hora_entrada, desde, hasta').lte('desde', hasta).or(`hasta.is.null,hasta.gte.${desde}`),
    // La primera marcación del sistema: antes no hay ausencias (la plataforma no se usaba).
    db.from('marcaciones').select('fecha').order('fecha').limit(1).maybeSingle(),
    db.from('festivos').select('fecha').gte('fecha', desde).lte('fecha', hasta),
  ]);
  for (let a = 0; ; a += 1000) {
    const pagina = revisar(
      await db.from('marcaciones').select('empleado_id, proyecto_id, fecha, tipo, hora, estado').gte('fecha', desde).lte('fecha', hasta).order('hora').order('id').range(a, a + 999),
    ) as DatosSemana['marcaciones'];
    marcaciones.push(...pagina);
    if (pagina.length < 1000) break;
  }
  const obrasMap: DatosSemana['obras'] = {};
  for (const o of revisar(obras) as (DatosSemana['obras'][string] & { id: string })[]) obrasMap[o.id] = { ...o, hora_entrada: o.hora_entrada.slice(0, 5) };
  return {
    dias,
    hoy,
    empleados: (revisar(empleados) as { id: string; nombres: string; apellidos: string; fecha_ingreso: string | null; fecha_retiro: string | null }[]).map((e) => ({
      id: e.id,
      nombre: `${e.nombres} ${e.apellidos}`,
      fecha_ingreso: e.fecha_ingreso,
      fecha_retiro: e.fecha_retiro,
    })),
    asignaciones: revisar(asignaciones) as DatosSemana['asignaciones'],
    marcaciones,
    obras: obrasMap,
    permisos: [
      ...(revisar(permisos) as DatosSemana['permisos']).map((p) => ({ ...p, hora: p.hora?.slice(0, 5) ?? null })),
      // Una incapacidad aprobada cuenta como permiso de día completo.
      ...(revisar(incapacidades) as { empleado_id: string; fecha_inicio: string; fecha_fin: string }[]).map((i) => ({ ...i, tipo: 'dias', hora: null })),
    ],
    especiales: (revisar(especiales) as DatosSemana['especiales']).map((h) => ({ ...h, hora_entrada: h.hora_entrada?.slice(0, 5) ?? null })),
    inicio: (revisar(primera) as { fecha: string } | null)?.fecha ?? hoy,
    festivos: (revisar(festivos) as { fecha: string }[]).map((f) => f.fecha),
  };
};
