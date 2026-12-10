import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';

let cache: SupabaseClient | null = null;

/**
 * Cliente con service role: hace bypass de RLS, así que SOLO se usa en el
 * servidor. 'server-only' rompe el build si alguien lo importa en el cliente.
 */
export const supabaseAdmin = (): SupabaseClient => {
  if (!cache) {
    cache = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cache;
};
