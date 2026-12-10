/**
 * Alta de un administrador:
 *   pnpm crear-admin <email> "<nombre>"
 * Pide la contraseña sin mostrarla. Lee SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY de .env.local.
 */
import { createClient } from '@supabase/supabase-js';
import { hashSecreto } from '../src/lib/credenciales.ts';
import { leerOculto, requerirEnv } from './util.mts';

const [email, nombre] = process.argv.slice(2);
if (!email || !nombre) {
  console.error('Uso: pnpm crear-admin <email> "<nombre>"');
  process.exit(1);
}

const password = await leerOculto('Contraseña (mínimo 12 caracteres): ');
if (password.length < 12) {
  console.error('La contraseña debe tener al menos 12 caracteres.');
  process.exit(1);
}
if ((await leerOculto('Repite la contraseña: ')) !== password) {
  console.error('Las contraseñas no coinciden.');
  process.exit(1);
}

const supabase = createClient(requerirEnv('SUPABASE_URL'), requerirEnv('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false },
});
const { error } = await supabase.from('usuarios_admin').insert({
  email: email.trim().toLowerCase(),
  nombre: nombre.trim(),
  password_hash: await hashSecreto(password),
});
if (error) {
  console.error(`No se pudo crear: ${error.message}`);
  process.exit(1);
}
console.log(`Admin ${email.trim().toLowerCase()} creado.`);
