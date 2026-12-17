/**
 * Deja lista la base de Supabase local para `prueba:sembrar`: un admin de prueba y los
 * festivos de nov–dic 2026 (en la nube los carga admin desde Festivos). Idempotente.
 * Solo corre contra Supabase local.
 */
import { createClient } from '@supabase/supabase-js';
import { hashSecreto } from '../../src/lib/credenciales.ts';
import { requerirEnv } from '../util.mts';

const url = requerirEnv('SUPABASE_URL');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  console.error(`Solo contra Supabase local (SUPABASE_URL=${url}).`);
  process.exit(1);
}
const db = createClient(url, requerirEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

const EMAIL = 'prueba@arkava.local';
const { data: existe } = await db.from('usuarios_admin').select('id').eq('email', EMAIL).maybeSingle();
if (!existe) {
  const { error } = await db.from('usuarios_admin').insert({ email: EMAIL, nombre: 'Admin Prueba', password_hash: await hashSecreto('PruebaLocal2026!') });
  if (error) throw new Error(error.message);
}
const { error } = await db.from('festivos').upsert(
  [
    { fecha: '2026-11-02', nombre: 'Todos los Santos', origen: 'manual' },
    { fecha: '2026-11-16', nombre: 'Independencia de Cartagena', origen: 'manual' },
    { fecha: '2026-12-08', nombre: 'Inmaculada Concepción', origen: 'manual' },
    { fecha: '2026-12-25', nombre: 'Navidad', origen: 'manual' },
  ],
  { onConflict: 'fecha' },
);
if (error) throw new Error(error.message);
console.log(`Listo: admin ${EMAIL} (contraseña PruebaLocal2026!) y festivos de nov–dic 2026.`);
