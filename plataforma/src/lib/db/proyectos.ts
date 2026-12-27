import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import type { EstadoProyecto, RolAsignacion, TipoProyecto, UnidadMedida } from '@/lib/proyectos/tipos';
import type {
  DatosActividad,
  DatosAsignacion,
  DatosProyecto,
  DatosProyectoActividad,
  HorarioProyecto,
} from '@/lib/proyectos/validar';

/** Única capa que habla con Supabase para obras, actividades, asignaciones y festivos. */

export interface ProyectoFila extends DatosProyecto, HorarioProyecto {
  id: string;
  codigo: string;
}

export interface AsignacionFila {
  id: string;
  empleado_id: string;
  proyecto_id: string;
  desde: string;
  hasta: string | null;
  rol: RolAsignacion;
  /** Nombre completo del empleado (o de la obra, según la consulta). */
  nombre: string;
}

export interface ActividadFila extends DatosActividad {
  id: string;
  activa: boolean;
}

export interface ProyectoActividadFila {
  id: string;
  actividad_id: string;
  nombre: string;
  unidad: UnidadMedida;
  descripcion: string | null;
  cantidad_meta: number | null;
  valor_unitario: number | null;
  activa: boolean;
}

export interface ProyectoResumen {
  id: string;
  codigo: string;
  nombre: string;
  cliente: string | null;
  tipo: TipoProyecto;
  estado: EstadoProyecto;
  asignaciones: AsignacionFila[];
}

const COLUMNAS_PROYECTO =
  'id, codigo, nombre, cliente, direccion, tipo, estado, fecha_inicio, fecha_fin_estimada, hora_entrada, hora_salida, hora_salida_sabado, corte_puntos_min, corte_tarde_min, corte_grave_min';

type FilaAsignacionCruda = Omit<AsignacionFila, 'nombre'> & {
  empleados?: { nombres: string; apellidos: string } | null;
  proyectos?: { nombre: string } | null;
};

const base = (a: FilaAsignacionCruda): Omit<AsignacionFila, 'nombre'> => ({
  id: a.id,
  empleado_id: a.empleado_id,
  proyecto_id: a.proyecto_id,
  desde: a.desde,
  hasta: a.hasta,
  rol: a.rol,
});

const conNombreEmpleado = (a: FilaAsignacionCruda): AsignacionFila => ({
  ...base(a),
  nombre: a.empleados ? `${a.empleados.nombres} ${a.empleados.apellidos}` : '',
});

const num = (v: number | string | null): number | null => (v === null ? null : Number(v));
const hora = (h: string) => h.slice(0, 5);

export const listarProyectos = async (): Promise<ProyectoResumen[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('proyectos')
      .select('id, codigo, nombre, cliente, tipo, estado, asignaciones(id, empleado_id, proyecto_id, desde, hasta, rol, empleados(nombres, apellidos))')
      .order('codigo', { ascending: false }),
  ) as unknown as (Omit<ProyectoResumen, 'asignaciones'> & { asignaciones: FilaAsignacionCruda[] })[];
  return filas.map((p) => ({ ...p, asignaciones: p.asignaciones.map(conNombreEmpleado) }));
};

export const crearProyecto = async (datos: DatosProyecto & HorarioProyecto): Promise<string> =>
  (revisar(await supabaseAdmin().from('proyectos').insert(datos).select('id').single()) as { id: string }).id;

export const actualizarProyecto = async (id: string, datos: Partial<DatosProyecto & HorarioProyecto>): Promise<void> => {
  revisar(await supabaseAdmin().from('proyectos').update(datos).eq('id', id));
};

export interface FichaProyecto {
  proyecto: ProyectoFila;
  actividades: ProyectoActividadFila[];
  asignaciones: AsignacionFila[];
}

export const obtenerProyecto = async (id: string): Promise<FichaProyecto | null> => {
  const db = supabaseAdmin();
  const proyecto = revisar(await db.from('proyectos').select(COLUMNAS_PROYECTO).eq('id', id).maybeSingle<ProyectoFila>());
  if (!proyecto) return null;
  const [actividades, asignaciones] = await Promise.all([
    db
      .from('proyecto_actividades')
      .select('id, actividad_id, descripcion, cantidad_meta, valor_unitario, activa, actividades(nombre, unidad)')
      .eq('proyecto_id', id)
      .order('creado_en'),
    db
      .from('asignaciones')
      .select('id, empleado_id, proyecto_id, desde, hasta, rol, empleados(nombres, apellidos)')
      .eq('proyecto_id', id)
      .order('desde', { ascending: false }),
  ]);
  type PaCruda = Omit<ProyectoActividadFila, 'nombre' | 'unidad'> & { actividades: { nombre: string; unidad: UnidadMedida } };
  return {
    proyecto: { ...proyecto, hora_entrada: hora(proyecto.hora_entrada), hora_salida: hora(proyecto.hora_salida), hora_salida_sabado: hora(proyecto.hora_salida_sabado) },
    actividades: (revisar(actividades) as unknown as PaCruda[]).map(({ actividades: a, ...pa }) => ({
      ...pa,
      nombre: a.nombre,
      unidad: a.unidad,
      cantidad_meta: num(pa.cantidad_meta),
      valor_unitario: num(pa.valor_unitario),
    })),
    asignaciones: (revisar(asignaciones) as unknown as FilaAsignacionCruda[]).map(conNombreEmpleado),
  };
};

/** Obras de un empleado (para su ficha), con el nombre de la obra. */
export const asignacionesDeEmpleado = async (empleadoId: string): Promise<AsignacionFila[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('asignaciones')
      .select('id, empleado_id, proyecto_id, desde, hasta, rol, proyectos(nombre)')
      .eq('empleado_id', empleadoId)
      .order('desde', { ascending: false }),
  ) as unknown as FilaAsignacionCruda[];
  return filas.map((a) => ({ ...base(a), nombre: a.proyectos?.nombre ?? '' }));
};

/** Empleados activos con su obra vigente hoy (para el selector de asignación). */
export const empleadosParaAsignar = async (
  hoy: string,
): Promise<{ id: string; nombre: string; obraActual: string | null }[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('empleados')
      .select('id, nombres, apellidos, asignaciones(desde, hasta, proyectos(nombre))')
      .eq('estado', 'activo')
      .order('apellidos'),
  ) as unknown as { id: string; nombres: string; apellidos: string; asignaciones: { desde: string; hasta: string | null; proyectos: { nombre: string } | null }[] }[];
  return filas.map((e) => ({
    id: e.id,
    nombre: `${e.nombres} ${e.apellidos}`,
    obraActual: e.asignaciones.find((a) => a.desde <= hoy && (a.hasta === null || a.hasta >= hoy))?.proyectos?.nombre ?? null,
  }));
};

/** Obra de una asignación, solo si es de ese empleado. */
export const obraDeAsignacion = async (empleadoId: string, asignacionId: string): Promise<string | null> =>
  (
    revisar(
      await supabaseAdmin().from('asignaciones').select('proyecto_id').eq('id', asignacionId).eq('empleado_id', empleadoId).maybeSingle(),
    ) as { proyecto_id: string } | null
  )?.proyecto_id ?? null;

/** Obras a las que se puede asignar gente (todas menos las terminadas). */
export const obrasParaAsignar = async (): Promise<{ id: string; nombre: string; codigo: string }[]> =>
  revisar(await supabaseAdmin().from('proyectos').select('id, nombre, codigo').neq('estado', 'terminado').order('nombre')) as {
    id: string;
    nombre: string;
    codigo: string;
  }[];

export const asignarEmpleado = async (proyectoId: string, datos: DatosAsignacion, adminId: string): Promise<void> => {
  revisar(
    await supabaseAdmin().rpc('asignar_empleado', {
      p_empleado: datos.empleado_id,
      p_proyecto: proyectoId,
      p_desde: datos.desde,
      p_rol: datos.rol,
      p_admin: adminId,
    }),
  );
};

/** Devuelve false si la asignación no es de esa obra. */
export const terminarAsignacion = async (proyectoId: string, asignacionId: string, hasta: string): Promise<boolean> => {
  const fila = revisar(
    await supabaseAdmin().from('asignaciones').select('id').eq('id', asignacionId).eq('proyecto_id', proyectoId).maybeSingle(),
  );
  if (!fila) return false;
  return revisar(await supabaseAdmin().rpc('terminar_asignacion', { p_asignacion: asignacionId, p_hasta: hasta })) === true;
};

export const listarActividades = async (): Promise<ActividadFila[]> =>
  revisar(await supabaseAdmin().from('actividades').select('id, nombre, unidad, activa').order('nombre')) as unknown as ActividadFila[];

export const crearActividad = async (datos: DatosActividad): Promise<void> => {
  revisar(await supabaseAdmin().from('actividades').insert(datos));
};

export const actualizarActividad = async (id: string, cambios: Partial<DatosActividad & { activa: boolean }>): Promise<void> => {
  revisar(await supabaseAdmin().from('actividades').update(cambios).eq('id', id));
};

export const agregarActividadAProyecto = async (proyectoId: string, datos: DatosProyectoActividad): Promise<void> => {
  revisar(await supabaseAdmin().from('proyecto_actividades').insert({ ...datos, proyecto_id: proyectoId }));
};

export const actualizarActividadDeProyecto = async (
  proyectoId: string,
  id: string,
  cambios: Partial<Omit<DatosProyectoActividad, 'actividad_id'> & { activa: boolean }>,
): Promise<void> => {
  revisar(await supabaseAdmin().from('proyecto_actividades').update(cambios).eq('id', id).eq('proyecto_id', proyectoId));
};

export interface FestivoFila {
  fecha: string;
  nombre: string;
  origen: 'calculado' | 'manual';
}

export const listarFestivos = async (anio: number): Promise<FestivoFila[]> =>
  revisar(
    await supabaseAdmin()
      .from('festivos')
      .select('fecha, nombre, origen')
      .gte('fecha', `${anio}-01-01`)
      .lte('fecha', `${anio}-12-31`)
      .order('fecha'),
  ) as unknown as FestivoFila[];

/** Inserta los que falten; los que ya existen (incluidos los corregidos a mano) no se tocan. */
export const guardarFestivos = async (festivos: FestivoFila[]): Promise<void> => {
  revisar(await supabaseAdmin().from('festivos').upsert(festivos, { onConflict: 'fecha', ignoreDuplicates: true }));
};

export const quitarFestivo = async (fecha: string): Promise<void> => {
  revisar(await supabaseAdmin().from('festivos').delete().eq('fecha', fecha));
};

/** Cancela una asignación que aún no empieza (de esa obra) y reabre la anterior del empleado. */
export const cancelarAsignacion = async (proyectoId: string, asignacionId: string, hoy: string): Promise<boolean> => {
  const fila = revisar(
    await supabaseAdmin().from('asignaciones').select('id').eq('id', asignacionId).eq('proyecto_id', proyectoId).maybeSingle(),
  );
  if (!fila) return false;
  return revisar(await supabaseAdmin().rpc('cancelar_asignacion', { p_asignacion: asignacionId, p_hoy: hoy })) === true;
};

/** Estado terminado + fecha real + equipo cerrado ese día + programadas canceladas. */
export const terminarProyecto = async (id: string, fecha: string): Promise<void> => {
  revisar(await supabaseAdmin().rpc('terminar_proyecto', { p_proyecto: id, p_fecha: fecha }));
};
