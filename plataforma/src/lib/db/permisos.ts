import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import type { TipoPermiso } from '@/lib/reglas/jornada';

export interface PermisoFila {
  id: string;
  empleado_id: string;
  empleado: string;
  tipo: TipoPermiso;
  fecha_inicio: string;
  fecha_fin: string;
  hora: string | null;
  motivo: string;
  remunerado: boolean;
  estado: string;
  origen: string;
}

export const listarPermisos = async (): Promise<PermisoFila[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('permisos')
      .select('id, empleado_id, tipo, fecha_inicio, fecha_fin, hora, motivo, remunerado, estado, origen, empleados(nombres, apellidos)')
      // Las pendientes y rechazadas se ven en Solicitudes: aquí solo lo que cuenta o contó.
      .in('estado', ['aprobada', 'cancelada'])
      .order('fecha_inicio', { ascending: false })
      .limit(300),
  ) as unknown as (Omit<PermisoFila, 'empleado'> & { empleados: { nombres: string; apellidos: string } })[];
  return filas.map(({ empleados, ...p }) => ({ ...p, empleado: `${empleados.nombres} ${empleados.apellidos}`, hora: p.hora?.slice(0, 5) ?? null }));
};

export const crearPermiso = async (
  p: { empleado_id: string; tipo: TipoPermiso; fecha_inicio: string; fecha_fin: string; hora: string | null; motivo: string; remunerado: boolean },
  adminId: string,
): Promise<string> =>
  (
    revisar(
      await supabaseAdmin()
        .from('permisos')
        .insert({ ...p, estado: 'aprobada', origen: 'admin', resuelta_por: adminId, resuelta_en: new Date().toISOString() })
        .select('id')
        .single(),
    ) as { id: string }
  ).id;

export const anularPermiso = async (id: string, adminId: string): Promise<{ empleado_id: string; fecha_inicio: string; fecha_fin: string } | null> =>
  revisar(
    await supabaseAdmin()
      .from('permisos')
      .update({ estado: 'cancelada', resuelta_por: adminId, resuelta_en: new Date().toISOString(), comentario_admin: 'Anulado por administración' })
      .eq('id', id)
      .eq('estado', 'aprobada')
      .select('empleado_id, fecha_inicio, fecha_fin')
      .maybeSingle(),
  ) as { empleado_id: string; fecha_inicio: string; fecha_fin: string } | null;
