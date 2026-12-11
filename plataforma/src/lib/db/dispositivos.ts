import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { generarCodigoEmparejamiento, sha256Hex } from '@/lib/dispositivo-token';
import { estadoTablet, type EstadoTablet } from '@/lib/dispositivo-estado';

/** Tablets de obra desde admin. El código de emparejamiento solo existe en claro en la respuesta de crear/nuevo código. */

export interface TabletFila {
  id: string;
  nombre: string;
  activo: boolean;
  proyecto_id: string | null;
  obra: string | null;
  emparejada: boolean;
  codigo_expira_en: string | null;
  ultimoUso: string | null;
  estado: EstadoTablet;
}

const VIGENCIA_CODIGO_MS = 15 * 60_000;

const nuevoCodigo = () => {
  const codigo = generarCodigoEmparejamiento();
  return {
    codigo,
    campos: { codigo_emparejamiento_hash: sha256Hex(codigo), codigo_expira_en: new Date(Date.now() + VIGENCIA_CODIGO_MS).toISOString() },
  };
};

export const listarTablets = async (): Promise<TabletFila[]> => {
  const db = supabaseAdmin();
  const [tablets, usos] = await Promise.all([
    db.from('dispositivos').select('id, nombre, activo, proyecto_id, token_hash, codigo_expira_en, proyectos(nombre)').order('nombre'),
    db.from('marcaciones').select('dispositivo_id, recibida_en').order('recibida_en', { ascending: false }).limit(1000),
  ]);
  const ultimo = new Map<string, string>();
  for (const u of revisar(usos) as { dispositivo_id: string; recibida_en: string }[]) {
    if (!ultimo.has(u.dispositivo_id)) ultimo.set(u.dispositivo_id, u.recibida_en);
  }
  type T = { id: string; nombre: string; activo: boolean; proyecto_id: string | null; token_hash: string | null; codigo_expira_en: string | null; proyectos: { nombre: string } | null };
  const ahora = new Date();
  return (revisar(tablets) as unknown as T[]).map((t) => ({
    id: t.id,
    nombre: t.nombre,
    activo: t.activo,
    proyecto_id: t.proyecto_id,
    obra: t.proyectos?.nombre ?? null,
    // El hash del token nunca sale de aquí: solo si existe.
    emparejada: t.token_hash !== null,
    codigo_expira_en: t.codigo_expira_en,
    ultimoUso: ultimo.get(t.id) ?? null,
    estado: estadoTablet({ activo: t.activo, emparejada: t.token_hash !== null, codigo_expira_en: t.codigo_expira_en }, ahora),
  }));
};

export const crearTablet = async (nombre: string, proyectoId: string): Promise<{ id: string; codigo: string }> => {
  const { codigo, campos } = nuevoCodigo();
  const fila = revisar(
    await supabaseAdmin().from('dispositivos').insert({ nombre, proyecto_id: proyectoId, ...campos }).select('id').single(),
  ) as { id: string };
  return { id: fila.id, codigo };
};

/** Código nuevo: invalida el anterior y el token actual (la tablet debe emparejarse de nuevo). */
export const regenerarCodigo = async (id: string): Promise<string> => {
  const { codigo, campos } = nuevoCodigo();
  revisar(await supabaseAdmin().from('dispositivos').update({ ...campos, token_hash: null, activo: true }).eq('id', id));
  return codigo;
};

export const cambiarObraTablet = async (id: string, proyectoId: string): Promise<void> => {
  revisar(await supabaseAdmin().from('dispositivos').update({ proyecto_id: proyectoId }).eq('id', id));
};

/** Desactivar borra token y código: deja de marcar al instante y para volver hay que emparejarla. */
export const desactivarTablet = async (id: string): Promise<void> => {
  revisar(
    await supabaseAdmin()
      .from('dispositivos')
      .update({ activo: false, token_hash: null, codigo_emparejamiento_hash: null, codigo_expira_en: null })
      .eq('id', id),
  );
};
