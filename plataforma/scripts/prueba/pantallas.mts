/**
 * Recorre las pantallas de nómina, puntos y Somos con la app corriendo contra Supabase
 * local, después de `prueba:sembrar` y `scripts/prueba/nomina.mts`:
 *
 *   (set -a; . ./.env.prueba-local; set +a; pnpm dev --port 3100) &
 *   pnpm local:pantallas
 *
 * Firma sesiones de prueba con el AUTH_SECRET local (solo sirve contra esa base).
 */
import { createClient } from '@supabase/supabase-js';
import { firmarSesion } from '../../src/lib/sesion-token.ts';
import { requerirEnv } from '../util.mts';

const url = requerirEnv('SUPABASE_URL');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  console.error('Solo contra Supabase local.');
  process.exit(1);
}
const db = createClient(url, requerirEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const secreto = requerirEnv('AUTH_SECRET');
const PUERTO = process.env.PUERTO ?? '3100';

type Persona = { id: string; sesion_version: number };
const uno = async <T,>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> => {
  const r = await q;
  if (r.error || !r.data) throw new Error(r.error?.message ?? 'sin datos');
  return r.data as T;
};
const admin = await uno<Persona>(db.from('usuarios_admin').select('id, sesion_version').eq('activo', true).order('creado_en').limit(1).single());
const emp = (i: number) => uno<Persona>(db.from('empleados').select('id, sesion_version').eq('documento', `999${String(i).padStart(6, '0')}`).single());
const periodos = await uno<{ id: string; inicio: string }[]>(db.from('nomina_periodos').select('id, inicio').order('inicio'));
if (periodos.length < 2) throw new Error('Corre primero scripts/prueba/nomina.mts.');
const [p1, p2] = periodos;
const e14 = await emp(14);
const e3 = await emp(3);
const liq3 = await uno<{ id: string }>(db.from('nomina_liquidaciones').select('id').eq('empleado_id', e3.id).eq('periodo_id', p2.id).single());
const liq14 = await uno<{ id: string }>(db.from('nomina_liquidaciones').select('id').eq('empleado_id', e14.id).eq('periodo_id', p2.id).single());
const prestamo = await uno<{ id: string }>(db.from('prestamos').select('id').eq('empleado_id', e3.id).limit(1).single());

const cookieAdmin = `ark_admin=${await firmarSesion({ sub: admin.id, portal: 'admin', v: admin.sesion_version }, secreto)}`;
const cookieSomos = (e: Persona) => firmarSesion({ sub: e.id, portal: 'somos', v: e.sesion_version }, secreto).then((t) => `ark_somos=${t}`);

let bien = 0;
const fallas: string[] = [];
const revisar = async (portal: 'admin' | 'somos', ruta: string, cookie: string, debeTener: string[], tipo = 'text/html') => {
  const r = await fetch(`http://${portal}.localhost:${PUERTO}${ruta}`, { headers: { cookie }, redirect: 'manual' });
  // React separa los textos con <!-- -->: se quitan para buscar frases completas.
  const cuerpo = r.headers.get('content-type')?.includes('pdf') ? '' : (await r.text()).replace(/<!-- -->/g, '');
  const problemas = [
    r.status !== 200 ? `HTTP ${r.status}` : '',
    !(r.headers.get('content-type') ?? '').includes(tipo) ? `tipo ${r.headers.get('content-type')}` : '',
    /Application error|Unhandled Runtime Error|digest/.test(cuerpo) ? 'error de la app' : '',
    ...debeTener.filter((t) => !cuerpo.includes(t)).map((t) => `falta «${t}»`),
  ].filter(Boolean);
  if (problemas.length) fallas.push(`${portal}${ruta}`);
  else bien++;
  console.log(`${problemas.length ? '✘' : '✔'} ${portal}${ruta}${problemas.length ? `  → ${problemas.join(', ')}` : ''}`);
};

const s3 = await cookieSomos(e3);
const s14 = await cookieSomos(e14);
await revisar('admin', '/', cookieAdmin, []);
await revisar('admin', '/nomina', cookieAdmin, ['Pagado', 'Costos por obra']);
await revisar('admin', `/nomina/${p1.id}`, cookieAdmin, ['Pagado', 'Bancolombia']);
await revisar('admin', `/nomina/${p2.id}`, cookieAdmin, ['Marcar pagado', 'Bancolombia']);
await revisar('admin', `/nomina/${p2.id}/colilla/${liq14.id}`, cookieAdmin, ['Bono por puntos']);
await revisar('admin', `/nomina/${p2.id}/colilla/${liq3.id}`, cookieAdmin, ['Arriendo']);
await revisar('admin', `/nomina/${p1.id}/caspete`, cookieAdmin, ['Almuerzos']);
await revisar('admin', `/nomina/${p1.id}/paralelo`, cookieAdmin, []);
await revisar('admin', `/nomina/${p1.id}/colillas`, cookieAdmin, [], 'application/pdf');
await revisar('admin', `/nomina/${p1.id}/pagos/bancolombia`, cookieAdmin, ['NOMINA 1611-2911'], 'text/csv');
await revisar('admin', `/nomina/${p1.id}/pagos/nequi`, cookieAdmin, [], 'text/csv');
await revisar('admin', '/nomina/prestamos', cookieAdmin, ['Arriendo prueba']);
await revisar('admin', `/nomina/prestamos/${prestamo.id}`, cookieAdmin, ['Arriendo prueba']);
await revisar('admin', '/nomina/prestamos/saldos-iniciales', cookieAdmin, []);
await revisar('admin', '/nomina/retenidos', cookieAdmin, []);
await revisar('admin', '/nomina/costos', cookieAdmin, ['PRUEBA Edificio Norte']);
await revisar('admin', '/nomina/parametros', cookieAdmin, ['Adelantos desde Somos']);
await revisar('admin', '/puntos', cookieAdmin, ['Canje por bono en dinero']);
await revisar('admin', `/puntos/${e14.id}`, cookieAdmin, []);
await revisar('admin', '/solicitudes', cookieAdmin, []);
await revisar('admin', '/solicitudes?ver=resueltas', cookieAdmin, ['Canje de 2.400 puntos', 'pagado en la nómina']);
await revisar('admin', '/guia', cookieAdmin, ['Canje de puntos por dinero']);
await revisar('somos', '/', s14, []);
await revisar('somos', '/puntos', s14, ['Canjear por dinero', 'Pagado']);
await revisar('somos', '/pagos', s3, ['Colillas', 'por descontar', 'Ver PDF']);
await revisar('somos', `/pagos/${liq3.id}`, s3, [], 'application/pdf');
// Seguridad: nadie descarga la colilla de otro.
const ajena = await fetch(`http://somos.localhost:${PUERTO}/pagos/${liq3.id}`, { headers: { cookie: s14 }, redirect: 'manual' });
console.log(`${ajena.status === 404 ? '✔' : '✘'} somos: la colilla de otra persona da 404 (${ajena.status})`);
if (ajena.status === 404) bien++;
else fallas.push('colilla ajena');
await revisar('somos', '/solicitudes', s3, []);

console.log(`\n${bien}/${bien + fallas.length} pantallas correctas.`);
if (fallas.length) process.exit(1);
