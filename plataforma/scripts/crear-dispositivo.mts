/**
 * Crea una tablet y muestra su código de emparejamiento (vence en 15 minutos):
 *   pnpm crear-dispositivo <proyecto_id> "<nombre>"
 * Provisional hasta que admin pueda hacerlo desde el panel (Fase 2).
 */
import { createClient } from '@supabase/supabase-js';
import { generarCodigoEmparejamiento, sha256Hex } from '../src/lib/dispositivo-token.ts';
import { requerirEnv } from './util.mts';

const [proyectoId, nombre] = process.argv.slice(2);
if (!proyectoId || !nombre) {
  console.error('Uso: pnpm crear-dispositivo <proyecto_id> "<nombre>"');
  process.exit(1);
}

const codigo = generarCodigoEmparejamiento();
const supabase = createClient(requerirEnv('SUPABASE_URL'), requerirEnv('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false },
});
const { error } = await supabase.from('dispositivos').insert({
  nombre: nombre.trim(),
  proyecto_id: proyectoId,
  codigo_emparejamiento_hash: sha256Hex(codigo),
  codigo_expira_en: new Date(Date.now() + 15 * 60_000).toISOString(),
});
if (error) {
  console.error(`No se pudo crear: ${error.message}`);
  process.exit(1);
}
console.log(`Tablet "${nombre.trim()}" creada. Código: ${codigo.slice(0, 4)}-${codigo.slice(4)} (vence en 15 minutos)`);
