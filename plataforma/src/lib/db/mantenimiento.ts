import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';

/** Tareas del cierre nocturno que no son de jornadas: vencimiento de puntos y limpieza de fotos. */

export const vencerPuntos = async (anio: number): Promise<number> =>
  revisar(await supabaseAdmin().rpc('vencer_puntos', { p_anio: anio })) as number;

export const liquidarPuntos = async (empleadoId: string, adminId: string): Promise<number> =>
  revisar(await supabaseAdmin().rpc('liquidar_puntos', { p_empleado: empleadoId, p_admin: adminId })) as number;

/**
 * Borra las fotos de marcaciones de más de 90 días (la marcación queda). Las que
 * siguen en revisión conservan su foto: admin la necesita para decidir.
 * Máximo 1.000 por noche; lo que falte sigue la noche siguiente.
 */
export const limpiarFotosViejas = async (ahora: Date = new Date()): Promise<number> => {
  const db = supabaseAdmin();
  const limite = new Date(ahora.getTime() - 90 * 86_400_000).toISOString();
  const filas = revisar(
    await db.from('marcaciones').select('id, foto_path').not('foto_path', 'is', null).neq('estado', 'en_revision').lt('hora', limite).order('hora').limit(1000),
  ) as { id: string; foto_path: string }[];
  for (let i = 0; i < filas.length; i += 100) {
    const lote = filas.slice(i, i + 100);
    const { error } = await db.storage.from('marcaciones').remove(lote.map((f) => f.foto_path));
    if (error) throw new Error(error.message);
    revisar(await db.from('marcaciones').update({ foto_path: null }).in('id', lote.map((f) => f.id)));
  }
  return filas.length;
};
