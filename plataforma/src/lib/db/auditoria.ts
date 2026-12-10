import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';

/**
 * Registro de quién cambió qué. Nunca se guardan aquí PINs ni números de
 * cuenta completos (solo los últimos 4 dígitos).
 */
export const auditar = async (e: {
  actorId: string;
  accion: string;
  tabla: string;
  registroId: string;
  datos?: Record<string, unknown>;
}): Promise<void> => {
  const { error } = await supabaseAdmin().from('auditoria').insert({
    actor_id: e.actorId,
    accion: e.accion,
    tabla: e.tabla,
    registro_id: e.registroId,
    datos: e.datos ?? null,
  });
  if (error) throw new Error(error.message);
};
