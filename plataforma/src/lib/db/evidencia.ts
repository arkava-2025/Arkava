import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import type { EstadoEvidencia, ReporteConFotos } from '@/lib/proyectos/evidencia';
import { ETIQUETAS_PROYECTO, type UnidadMedida } from '@/lib/proyectos/tipos';

type Persona = { id: string; nombres: string; apellidos: string } | null;
const nombre = (p: Persona) => (p ? `${p.nombres} ${p.apellidos}` : 'Sistema');

/** Avances y novedades con fotos de una obra entre dos fechas (del trabajo), sin precios. */
export const reportesConFotos = async (proyectoId: string, desde: string, hasta: string): Promise<ReporteConFotos[]> => {
  const db = supabaseAdmin();
  const [avances, novedades] = await Promise.all([
    db
      .from('avances')
      .select(
        'id, fecha, creado_en, estado, cantidad_reportada, nota, fotos_paths, encargado:empleados!avances_reportado_por_fkey(id, nombres, apellidos), proyecto_actividades!inner(id, proyecto_id, descripcion, actividades(nombre, unidad))',
      )
      .eq('proyecto_actividades.proyecto_id', proyectoId)
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .neq('fotos_paths', '{}'),
    db
      .from('novedades')
      .select('id, fecha, creado_en, estado, tipo, descripcion, fotos_paths, reportante:empleados!novedades_reportada_por_fkey(id, nombres, apellidos)')
      .eq('proyecto_id', proyectoId)
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .neq('fotos_paths', '{}'),
  ]);
  type A = {
    id: string;
    fecha: string;
    creado_en: string;
    estado: EstadoEvidencia;
    cantidad_reportada: number;
    nota: string | null;
    fotos_paths: string[];
    encargado: Persona;
    proyecto_actividades: { id: string; descripcion: string | null; actividades: { nombre: string; unidad: UnidadMedida } };
  };
  type N = { id: string; fecha: string; creado_en: string; estado: EstadoEvidencia; tipo: string; descripcion: string; fotos_paths: string[]; reportante: Persona };
  return [
    ...(revisar(avances) as unknown as A[]).map((a): ReporteConFotos => {
      const pa = a.proyecto_actividades;
      return {
        tipo: 'avance',
        id: a.id,
        fecha: a.fecha,
        creado_en: a.creado_en,
        titulo: `${pa.actividades.nombre}${pa.descripcion ? ` (${pa.descripcion})` : ''}`,
        detalle: `${Number(a.cantidad_reportada)} ${ETIQUETAS_PROYECTO[pa.actividades.unidad]}${a.nota ? ` · ${a.nota}` : ''}`,
        estado: a.estado,
        actividad_id: pa.id,
        reportante_id: a.encargado?.id ?? null,
        reportante: nombre(a.encargado),
        fotos: a.fotos_paths,
      };
    }),
    ...(revisar(novedades) as unknown as N[]).map((n): ReporteConFotos => ({
      tipo: 'novedad',
      id: n.id,
      fecha: n.fecha,
      creado_en: n.creado_en,
      titulo: `Novedad: ${n.tipo.replaceAll('_', ' ')}`,
      detalle: n.descripcion,
      estado: n.estado,
      actividad_id: null,
      reportante_id: n.reportante?.id ?? null,
      reportante: nombre(n.reportante),
      fotos: n.fotos_paths,
    })),
  ];
};
