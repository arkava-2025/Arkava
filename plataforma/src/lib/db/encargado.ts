import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { ErrorNegocio } from '@/lib/asistencia/marcar';
import type { EncargadoActual } from '@/lib/asistencia/encargado';
import type { UnidadMedida } from '@/lib/proyectos/tipos';

/**
 * Capa Supabase del modo encargado. El portal obra nunca recibe precios: las
 * columnas de actividades no incluyen valor_unitario (lo comprueba un test).
 */
import { COLUMNAS_ACTIVIDAD_OBRA } from '@/lib/asistencia/reportes';

export const encargadoHoy = async (proyectoId: string, fecha: string): Promise<EncargadoActual | null> => {
  const fila = revisar(
    await supabaseAdmin()
      .from('asignaciones')
      .select('empleados!inner(id, sesion_version, estado)')
      .eq('proyecto_id', proyectoId)
      .eq('rol', 'encargado')
      .lte('desde', fecha)
      .or(`hasta.is.null,hasta.gte.${fecha}`)
      .maybeSingle(),
  ) as unknown as { empleados: { id: string; sesion_version: number; estado: string } } | null;
  if (!fila || fila.empleados.estado !== 'activo') return null;
  return { id: fila.empleados.id, sesion_version: fila.empleados.sesion_version };
};

export interface ActividadObra {
  id: string;
  nombre: string;
  unidad: UnidadMedida;
  descripcion: string | null;
  cantidad_meta: number | null;
}

export const actividadesDeObra = async (proyectoId: string): Promise<ActividadObra[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('proyecto_actividades')
      .select(COLUMNAS_ACTIVIDAD_OBRA)
      .eq('proyecto_id', proyectoId)
      .eq('activa', true)
      .order('creado_en'),
  ) as unknown as { id: string; descripcion: string | null; cantidad_meta: number | null; actividades: { nombre: string; unidad: UnidadMedida } }[];
  return filas.map((f) => ({
    id: f.id,
    nombre: f.actividades.nombre,
    unidad: f.actividades.unidad,
    descripcion: f.descripcion,
    cantidad_meta: f.cantidad_meta === null ? null : Number(f.cantidad_meta),
  }));
};

const rpc = async (fn: string, args: Record<string, unknown>): Promise<boolean> => {
  const { data, error } = await supabaseAdmin().rpc(fn, args);
  if (error) {
    if (error.code === 'P0001') throw new ErrorNegocio(error.message);
    // Dos envíos simultáneos del mismo id: el segundo encuentra el primero ya guardado.
    if (error.code === '23505') return false;
    throw new Error(error.message);
  }
  return data === true;
};

/** ¿Ya existe ese reporte? Si existe no se suben fotos: la evidencia nunca se reemplaza. */
export const existeReporte = async (tabla: 'avances' | 'novedades', id: string): Promise<boolean> =>
  (revisar(await supabaseAdmin().from(tabla).select('id').eq('id', id).maybeSingle()) as { id: string } | null) !== null;

export const registrarAvance = (a: {
  id: string;
  proyectoId: string;
  encargadoId: string;
  proyectoActividadId: string;
  fecha: string;
  cantidad: number;
  nota: string | null;
  fotos: string[];
  participantes: string[];
  hoy: string;
}) =>
  rpc('registrar_avance', {
    p_id: a.id,
    p_proyecto: a.proyectoId,
    p_encargado: a.encargadoId,
    p_proyecto_actividad: a.proyectoActividadId,
    p_fecha: a.fecha,
    p_cantidad: a.cantidad,
    p_nota: a.nota ?? '',
    p_fotos: a.fotos,
    p_participantes: a.participantes,
    p_hoy: a.hoy,
  });

export const registrarNovedad = (n: {
  id: string;
  proyectoId: string;
  encargadoId: string;
  tipo: string;
  empleadoId: string | null;
  descripcion: string;
  fotos: string[];
  hoy: string;
}) =>
  rpc('registrar_novedad', {
    p_id: n.id,
    p_proyecto: n.proyectoId,
    p_encargado: n.encargadoId,
    p_tipo: n.tipo,
    p_empleado: n.empleadoId,
    p_descripcion: n.descripcion,
    p_fotos: n.fotos,
    p_hoy: n.hoy,
  });

export const subirFotoObra = async (ruta: string, foto: Uint8Array): Promise<void> => {
  const { error } = await supabaseAdmin().storage.from('obra').upload(ruta, foto, { contentType: 'image/jpeg', upsert: false });
  // Un reintento del mismo reporte encuentra la foto ya subida: no se reemplaza.
  if (error && /exists|duplicate/i.test(error.message)) return;
  if (error) throw new Error(error.message);
};

export interface ReporteDelDia {
  tipo: 'avance' | 'novedad';
  id: string;
  titulo: string;
  detalle: string;
  creado_en: string;
}

/** Lo que reportó el encargado hoy en su obra (sin precios). */
export const reportesDeHoy = async (proyectoId: string, encargadoId: string, fecha: string): Promise<ReporteDelDia[]> => {
  const db = supabaseAdmin();
  const [avances, novedades] = await Promise.all([
    db
      .from('avances')
      .select('id, fecha, cantidad_reportada, nota, creado_en, proyecto_actividades!inner(proyecto_id, descripcion, actividades(nombre, unidad)), avance_participantes(empleados(nombres))')
      .eq('proyecto_actividades.proyecto_id', proyectoId)
      .eq('reportado_por', encargadoId)
      .gte('creado_en', `${fecha}T00:00:00-05:00`),
    db
      .from('novedades')
      .select('id, tipo, descripcion, creado_en')
      .eq('proyecto_id', proyectoId)
      .eq('reportada_por', encargadoId)
      .eq('fecha', fecha),
  ]);
  type A = {
    id: string;
    fecha: string;
    cantidad_reportada: number;
    nota: string | null;
    creado_en: string;
    proyecto_actividades: { descripcion: string | null; actividades: { nombre: string; unidad: string } };
    avance_participantes: { empleados: { nombres: string } }[];
  };
  type N = { id: string; tipo: string; descripcion: string; creado_en: string };
  const lista: ReporteDelDia[] = [
    ...(revisar(avances) as unknown as A[]).map((a) => ({
      tipo: 'avance' as const,
      id: a.id,
      titulo: `${a.proyecto_actividades.actividades.nombre}${a.proyecto_actividades.descripcion ? ` (${a.proyecto_actividades.descripcion})` : ''}: ${Number(a.cantidad_reportada)} ${a.proyecto_actividades.actividades.unidad === 'm2' ? 'm²' : a.proyecto_actividades.actividades.unidad}`,
      detalle: `${a.fecha} · ${a.avance_participantes.map((p) => p.empleados.nombres.split(' ')[0]).join(', ')}${a.nota ? ` · ${a.nota}` : ''}`,
      creado_en: a.creado_en,
    })),
    ...(revisar(novedades) as unknown as N[]).map((n) => ({
      tipo: 'novedad' as const,
      id: n.id,
      titulo: `Novedad: ${n.tipo.replace('_', ' ')}`,
      detalle: n.descripcion,
      creado_en: n.creado_en,
    })),
  ];
  return lista.sort((x, y) => y.creado_en.localeCompare(x.creado_en));
};
