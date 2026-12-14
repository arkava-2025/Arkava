import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { ErrorNegocio, type DepsMarcacion, type Registro } from '@/lib/asistencia/marcar';

/** Única capa Supabase de la asistencia de la tablet. */

export const horarioDeObra = async (proyectoId: string): Promise<DepsMarcacion['proyecto']> =>
  revisar(
    await supabaseAdmin()
      .from('proyectos')
      .select('hora_entrada, corte_puntos_min, corte_tarde_min, corte_grave_min')
      .eq('id', proyectoId)
      .maybeSingle(),
  ) as DepsMarcacion['proyecto'];

export const asignadoEnFecha = async (empleadoId: string, proyectoId: string, fecha: string): Promise<boolean> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('asignaciones')
      .select('id')
      .eq('empleado_id', empleadoId)
      .eq('proyecto_id', proyectoId)
      .lte('desde', fecha)
      .or(`hasta.is.null,hasta.gte.${fecha}`)
      .limit(1),
  ) as { id: string }[];
  return filas.length > 0;
};

export const pinHashDeEmpleado = async (empleadoId: string): Promise<string | null> => {
  const fila = revisar(
    await supabaseAdmin().from('empleados').select('pin_hash').eq('id', empleadoId).eq('estado', 'activo').maybeSingle(),
  ) as { pin_hash: string | null } | null;
  return fila?.pin_hash ?? null;
};

export const subirFotoMarcacion = async (ruta: string, foto: Uint8Array): Promise<void> => {
  const { error } = await supabaseAdmin()
    .storage.from('marcaciones')
    .upload(ruta, foto, { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error(error.message);
};

export const registrarMarcacion: DepsMarcacion['registrar'] = async (r): Promise<Registro> => {
  const { data, error } = await supabaseAdmin().rpc('registrar_marcacion', {
    p_id: r.id,
    p_empleado: r.empleadoId,
    p_proyecto: r.proyectoId,
    p_dispositivo: r.dispositivoId,
    p_hora_dispositivo: r.horaDispositivo,
    p_offline: r.offline,
    p_foto_path: r.fotoPath,
  });
  if (error) {
    if (error.code === 'P0001') throw new ErrorNegocio(error.message);
    throw new Error(error.message);
  }
  return (data as Registro[])[0];
};

export interface MiembroEquipo {
  id: string;
  nombre: string;
  rol: 'trabajador' | 'encargado';
  marcaciones: { tipo: 'entrada' | 'salida'; hora: string; estado: string }[];
}

/** Equipo asignado hoy a la obra, con sus marcaciones del día (para la pantalla de la tablet). */
export const equipoDeHoy = async (proyectoId: string, fecha: string): Promise<MiembroEquipo[]> => {
  const db = supabaseAdmin();
  const [asignaciones, marcaciones] = await Promise.all([
    db
      .from('asignaciones')
      .select('rol, empleados!inner(id, nombres, apellidos, estado)')
      .eq('proyecto_id', proyectoId)
      .lte('desde', fecha)
      .or(`hasta.is.null,hasta.gte.${fecha}`),
    db.from('marcaciones').select('empleado_id, tipo, hora, estado').eq('fecha', fecha).neq('estado', 'rechazada').order('hora'),
  ]);
  type A = { rol: MiembroEquipo['rol']; empleados: { id: string; nombres: string; apellidos: string; estado: string } };
  type M = { empleado_id: string; tipo: 'entrada' | 'salida'; hora: string; estado: string };
  const marcas = revisar(marcaciones) as unknown as M[];
  return (revisar(asignaciones) as unknown as A[])
    .filter((a) => a.empleados.estado === 'activo')
    .map((a) => ({
      id: a.empleados.id,
      nombre: `${a.empleados.nombres} ${a.empleados.apellidos}`,
      rol: a.rol,
      marcaciones: marcas.filter((m) => m.empleado_id === a.empleados.id).map(({ tipo, hora, estado }) => ({ tipo, hora, estado })),
    }))
    .sort((x, y) => (x.rol === y.rol ? x.nombre.localeCompare(y.nombre, 'es') : x.rol === 'encargado' ? -1 : 1));
};

/** Para la etiqueta de llegada: horario especial de entrada vigente y si el día es domingo o festivo. */
export const ajustesDelDia = async (empleadoId: string, fecha: string): Promise<{ horaEntrada: string | null; opcional: boolean }> => {
  const diaSemana = (() => {
    const d = new Date(`${fecha}T12:00:00Z`).getUTCDay();
    return d === 0 ? 7 : d;
  })();
  const db = supabaseAdmin();
  const [festivo, especiales] = await Promise.all([
    db.from('festivos').select('fecha').eq('fecha', fecha).maybeSingle(),
    db
      .from('horarios_especiales')
      .select('dias_semana, hora_entrada, desde')
      .eq('empleado_id', empleadoId)
      .lte('desde', fecha)
      .or(`hasta.is.null,hasta.gte.${fecha}`)
      .order('desde', { ascending: false }),
  ]);
  const especial = (revisar(especiales) as { dias_semana: number[]; hora_entrada: string | null }[]).find((h) => h.dias_semana.includes(diaSemana));
  return { horaEntrada: especial?.hora_entrada?.slice(0, 5) ?? null, opcional: diaSemana === 7 || revisar(festivo) !== null };
};
