import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import type { UnidadMedida } from '@/lib/proyectos/tipos';

/** Avances y novedades vistos desde admin (aquí sí van los precios: es el panel). */

export interface AvanceAdmin {
  id: string;
  fecha: string;
  estado: 'reportado' | 'medido' | 'con_diferencia' | 'rechazado' | 'liquidado';
  cantidad_reportada: number;
  cantidad_medida: number | null;
  diferencia: number | null;
  /** Valor guardado en el avance al medirlo (el que se paga). */
  valor_unitario: number | null;
  /** Precio actual de la actividad en la obra (referencia mientras no se mide). */
  valor_obra: number | null;
  nota: string | null;
  nota_medicion: string | null;
  fotos_paths: string[];
  encargado_id: string;
  encargado: string;
  obra_id: string;
  obra: string;
  actividad: string;
  descripcion: string | null;
  unidad: UnidadMedida;
  participantes: { nombre: string; porcentaje: number }[];
}

const num = (v: number | string | null) => (v === null ? null : Number(v));

export type FiltroAvances = 'pendientes' | 'diferencia' | 'todos';

/**
 * Los pendientes de medir y los con diferencia se traen completos (nada se queda
 * sin medir por estar viejo); "todos" muestra los 300 más recientes.
 */
export const listarAvances = async (filtro: FiltroAvances, obraId?: string): Promise<AvanceAdmin[]> => {
  let q = supabaseAdmin()
    .from('avances')
    .select(
      'id, fecha, estado, cantidad_reportada, cantidad_medida, diferencia, valor_unitario, nota, nota_medicion, fotos_paths, reportado_por, encargado:empleados!avances_reportado_por_fkey(nombres, apellidos), proyecto_actividades!inner(proyecto_id, descripcion, valor_unitario, actividades(nombre, unidad), proyectos(nombre)), avance_participantes(porcentaje, empleados(nombres, apellidos))',
    )
    .order('fecha', { ascending: filtro === 'pendientes' });
  if (filtro === 'pendientes') q = q.eq('estado', 'reportado');
  else if (filtro === 'diferencia') q = q.eq('estado', 'con_diferencia');
  else q = q.limit(300);
  if (obraId) q = q.eq('proyecto_actividades.proyecto_id', obraId);
  const filas = revisar(await q) as unknown as {
    id: string;
    fecha: string;
    estado: AvanceAdmin['estado'];
    cantidad_reportada: string;
    cantidad_medida: string | null;
    diferencia: string | null;
    valor_unitario: string | null;
    nota: string | null;
    nota_medicion: string | null;
    fotos_paths: string[];
    reportado_por: string;
    encargado: { nombres: string; apellidos: string };
    proyecto_actividades: {
      proyecto_id: string;
      descripcion: string | null;
      valor_unitario: string | null;
      actividades: { nombre: string; unidad: UnidadMedida };
      proyectos: { nombre: string };
    };
    avance_participantes: { porcentaje: string; empleados: { nombres: string; apellidos: string } }[];
  }[];
  return filas.map((f) => ({
    id: f.id,
    fecha: f.fecha,
    estado: f.estado,
    cantidad_reportada: Number(f.cantidad_reportada),
    cantidad_medida: num(f.cantidad_medida),
    diferencia: num(f.diferencia),
    valor_unitario: num(f.valor_unitario),
    valor_obra: num(f.proyecto_actividades.valor_unitario),
    nota: f.nota,
    nota_medicion: f.nota_medicion,
    fotos_paths: f.fotos_paths,
    encargado_id: f.reportado_por,
    encargado: `${f.encargado.nombres} ${f.encargado.apellidos}`,
    obra_id: f.proyecto_actividades.proyecto_id,
    obra: f.proyecto_actividades.proyectos.nombre,
    actividad: f.proyecto_actividades.actividades.nombre,
    descripcion: f.proyecto_actividades.descripcion,
    unidad: f.proyecto_actividades.actividades.unidad,
    participantes: f.avance_participantes.map((p) => ({ nombre: `${p.empleados.nombres} ${p.empleados.apellidos}`, porcentaje: Number(p.porcentaje) })),
  }));
};

const rpcNegocio = async (fn: string, args: Record<string, unknown>): Promise<string | null> => {
  const { error } = await supabaseAdmin().rpc(fn, args);
  if (!error) return null;
  if (error.code === 'P0001') return error.message;
  throw new Error(error.message);
};

export const medirAvance = (id: string, cantidad: number, nota: string | null, adminId: string) =>
  rpcNegocio('medir_avance', { p_id: id, p_cantidad: cantidad, p_nota: nota ?? '', p_admin: adminId });

export const rechazarAvance = (id: string, nota: string, adminId: string) =>
  rpcNegocio('rechazar_avance', { p_id: id, p_nota: nota, p_admin: adminId });

/** Todos los avances (columnas mínimas) para la precisión por encargado, sin límite. */
export const avancesParaPrecision = async (): Promise<
  { encargado_id: string; encargado: string; estado: string; cantidad_reportada: number; cantidad_medida: number | null }[]
> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('avances')
      .select('estado, cantidad_reportada, cantidad_medida, reportado_por, encargado:empleados!avances_reportado_por_fkey(nombres, apellidos)'),
  ) as unknown as { estado: string; cantidad_reportada: string; cantidad_medida: string | null; reportado_por: string; encargado: { nombres: string; apellidos: string } }[];
  return filas.map((f) => ({
    encargado_id: f.reportado_por,
    encargado: `${f.encargado.nombres} ${f.encargado.apellidos}`,
    estado: f.estado,
    cantidad_reportada: Number(f.cantidad_reportada),
    cantidad_medida: num(f.cantidad_medida),
  }));
};

export interface NovedadAdmin {
  id: string;
  fecha: string;
  tipo: string;
  origen: string;
  descripcion: string;
  fotos_paths: string[];
  estado: 'abierta' | 'en_revision' | 'resuelta' | 'descartada';
  resolucion: string | null;
  obra: string;
  persona: string | null;
  reportada_por: string | null;
}

/** Las abiertas se traen completas; "todas" muestra las 300 más recientes. */
export const listarNovedades = async (soloAbiertas: boolean): Promise<NovedadAdmin[]> => {
  let q = supabaseAdmin()
    .from('novedades')
    .select(
      'id, fecha, tipo, origen, descripcion, fotos_paths, estado, resolucion, proyectos(nombre), persona:empleados!novedades_empleado_id_fkey(nombres, apellidos), reportante:empleados!novedades_reportada_por_fkey(nombres, apellidos)',
    )
    .order('creado_en', { ascending: !soloAbiertas });
  q = soloAbiertas ? q.in('estado', ['abierta', 'en_revision']) : q.limit(300);
  const filas = revisar(await q) as unknown as (Omit<NovedadAdmin, 'obra' | 'persona' | 'reportada_por'> & {
    proyectos: { nombre: string } | null;
    persona: { nombres: string; apellidos: string } | null;
    reportante: { nombres: string; apellidos: string } | null;
  })[];
  return filas.map(({ proyectos, persona, reportante, ...n }) => ({
    ...n,
    obra: proyectos?.nombre ?? 'Sin obra (no marcó en ninguna)',
    persona: persona ? `${persona.nombres} ${persona.apellidos}` : null,
    reportada_por: reportante ? `${reportante.nombres} ${reportante.apellidos}` : null,
  }));
};

export const resolverNovedad = (id: string, estado: 'resuelta' | 'descartada', resolucion: string, adminId: string) =>
  rpcNegocio('resolver_novedad', { p_id: id, p_estado: estado, p_resolucion: resolucion, p_admin: adminId });

/** Pendientes para el inicio del panel. */
export const contarPendientes = async (): Promise<{ marcaciones: number; avances: number; novedades: number }> => {
  const db = supabaseAdmin();
  const contar = async (q: PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
    const { count, error } = await q;
    if (error) throw new Error(error.message);
    return count ?? 0;
  };
  const [marcaciones, avances, novedades] = await Promise.all([
    contar(db.from('marcaciones').select('id', { count: 'exact', head: true }).eq('estado', 'en_revision')),
    contar(db.from('avances').select('id', { count: 'exact', head: true }).eq('estado', 'reportado')),
    contar(db.from('novedades').select('id', { count: 'exact', head: true }).in('estado', ['abierta', 'en_revision'])),
  ]);
  return { marcaciones, avances, novedades };
};
