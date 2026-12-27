import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { VERSION_AUTORIZACION_DATOS } from '@/lib/legal/autorizacion-datos';

export interface Consentimiento {
  version_politica: string;
  aceptado_en: string;
}

/** Aceptación vigente (no revocada) de la versión actual de la autorización de datos, o null. */
export const autorizacionDatosVigente = async (empleadoId: string): Promise<Consentimiento | null> =>
  revisar(
    await supabaseAdmin()
      .from('consentimientos')
      .select('version_politica, aceptado_en')
      .eq('empleado_id', empleadoId)
      .eq('tipo', 'datos_personales')
      .eq('version_politica', VERSION_AUTORIZACION_DATOS)
      .is('revocado_en', null)
      .maybeSingle(),
  ) as Consentimiento | null;

/** Última aceptación de la autorización de datos, de cualquier versión (para la ficha en admin). */
export const ultimaAutorizacionDatos = async (empleadoId: string): Promise<Consentimiento | null> =>
  revisar(
    await supabaseAdmin()
      .from('consentimientos')
      .select('version_politica, aceptado_en')
      .eq('empleado_id', empleadoId)
      .eq('tipo', 'datos_personales')
      .is('revocado_en', null)
      .order('aceptado_en', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ) as Consentimiento | null;

/** Registra la aceptación de la versión actual. Aceptar dos veces no duplica ni cambia la fecha. */
export const aceptarAutorizacionDatos = async (empleadoId: string, prueba: { ip: string; agente: string | null }): Promise<void> => {
  const { error } = await supabaseAdmin()
    .from('consentimientos')
    .upsert(
      {
        empleado_id: empleadoId,
        tipo: 'datos_personales',
        version_politica: VERSION_AUTORIZACION_DATOS,
        ip: prueba.ip,
        agente: prueba.agente?.slice(0, 300) ?? null,
      },
      { onConflict: 'empleado_id,tipo,version_politica', ignoreDuplicates: true },
    );
  if (error) throw new Error(error.message);
};
