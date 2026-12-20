/**
 * Borra TODO lo que creó `pnpm prueba:sembrar` (y lo que se hizo con esos datos
 * desde el panel o la tablet) y deja la configuración como al principio:
 *   pnpm prueba:limpiar
 *
 * Identifica los datos de prueba por el manifiesto (parametros.datos_prueba) y,
 * por seguridad, también por sus marcas: cédulas 999000001…999000030 y obras
 * "PRUEBA …". No toca nada más.
 */
import { createClient } from '@supabase/supabase-js';
import { requerirEnv } from '../util.mts';

const db = createClient(requerirEnv('SUPABASE_URL'), requerirEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

const ok = <T,>(r: { data: T; error: { message: string } | null }, que: string): T => {
  if (r.error) throw new Error(`${que}: ${r.error.message}`);
  return r.data;
};
const ids = (filas: { id: string }[] | null) => (filas ?? []).map((f) => f.id);
const lotes = <T,>(xs: T[], n = 100) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

const fila = ok(await db.from('parametros').select('valor').eq('clave', 'datos_prueba').maybeSingle(), 'manifiesto') as unknown as {
  valor: { empleados: string[]; proyectos: string[]; dispositivos: string[]; actividades: string[]; creado_en: string } | null;
} | null;
const m = fila?.valor ?? { empleados: [], proyectos: [], dispositivos: [], actividades: [], creado_en: new Date().toISOString() };

const documentos = Array.from({ length: 30 }, (_, i) => `999${String(i + 1).padStart(6, '0')}`);
const empleados = [...new Set([...m.empleados, ...ids(ok(await db.from('empleados').select('id').in('documento', documentos), 'empleados'))])];
const proyectos = [...new Set([...m.proyectos, ...ids(ok(await db.from('proyectos').select('id').like('nombre', 'PRUEBA %'), 'obras'))])];
const dispositivos = [...new Set([...m.dispositivos, ...(proyectos.length ? ids(ok(await db.from('dispositivos').select('id').in('proyecto_id', proyectos), 'tablets')) : [])])];
if (!empleados.length && !proyectos.length) {
  console.log('No hay datos de prueba.');
  process.exit(0);
}
console.log(`Borrando ${empleados.length} empleados y ${proyectos.length} obras de prueba…`);

const enE = (t: string, cols = 'id') => (empleados.length ? db.from(t).select(cols).in('empleado_id', empleados) : Promise.resolve({ data: [], error: null }));
const enP = (t: string, cols = 'id') => (proyectos.length ? db.from(t).select(cols).in('proyecto_id', proyectos) : Promise.resolve({ data: [], error: null }));

// Ids y archivos antes de borrar (para auditoría y Storage).
const llamados = ok(await enE('llamados_atencion', 'id, documento_path, firma_path'), 'llamados') as unknown as { id: string; documento_path: string | null; firma_path: string | null }[];
const planes = ids(ok(await enP('proyecto_actividades'), 'plan') as unknown as { id: string }[]);
const avances = planes.length ? (ok(await db.from('avances').select('id, fotos_paths').in('proyecto_actividad_id', planes), 'avances') as unknown as { id: string; fotos_paths: string[] | null }[]) : [];
const novedades = [
  ...(ok(await enE('novedades', 'id, fotos_paths'), 'novedades') as unknown as { id: string; fotos_paths: string[] | null }[]),
  ...(ok(await enP('novedades', 'id, fotos_paths'), 'novedades') as unknown as { id: string; fotos_paths: string[] | null }[]),
];
const marcacionesFotos = new Set<string>();
for (const lote of lotes(empleados, 10)) {
  for (let desde = 0; ; desde += 1000) {
    const pagina = ok(await db.from('marcaciones').select('id, foto_path').in('empleado_id', lote).range(desde, desde + 999), 'marcaciones') as unknown as { id: string; foto_path: string | null }[];
    for (const x of pagina) if (x.foto_path) marcacionesFotos.add(x.foto_path);
    if (pagina.length < 1000) break;
  }
}
const incapacidades = ok(await enE('incapacidades', 'id, soporte_path'), 'incapacidades') as unknown as { id: string; soporte_path: string | null }[];
const otros = [
  ...ids(incapacidades),
  ...ids(ok(await enE('alertas'), 'alertas') as unknown as { id: string }[]),
  ...ids(ok(await enE('permisos'), 'permisos') as unknown as { id: string }[]),
  ...ids(ok(await enE('horarios_especiales'), 'horarios') as unknown as { id: string }[]),
];

// Archivos.
const borrarArchivos = async (bucket: string, rutas: string[]) => {
  for (const lote of lotes(rutas.filter(Boolean))) ok(await db.storage.from(bucket).remove(lote), `archivos ${bucket}`);
};
await borrarArchivos('documentos', [
  ...llamados.flatMap((l) => [l.documento_path, l.firma_path]),
  ...incapacidades.map((i) => i.soporte_path),
].filter((x): x is string => Boolean(x)));
await borrarArchivos('marcaciones', [...marcacionesFotos]);
await borrarArchivos('obra', [...avances, ...novedades].flatMap((x) => x.fotos_paths ?? []));

// Filas, de las que dependen hacia arriba.
const borrar = async (t: string, col: string, valores: string[]) => {
  for (const lote of lotes(valores)) ok(await db.from(t).delete().in(col, lote), `borrar ${t}`);
};
// Préstamos, caspete, retenidos y canjes (V2b–V2d): antes de los periodos y de los movimientos de puntos.
const prestamos = ids(ok(await enE('prestamos'), 'préstamos') as unknown as { id: string }[]);
await borrar('prestamo_abonos', 'prestamo_id', prestamos);
await borrar('prestamos', 'id', prestamos);
await borrar('caspete_cargos', 'empleado_id', empleados);
await borrar('retenidos_movimientos', 'empleado_id', empleados);
await borrar('canjes', 'empleado_id', empleados);
// Nómina: colillas (sus líneas se borran en cascada), paralelo y periodos que quedan vacíos.
await borrar('nomina_paralelo', 'empleado_id', empleados);
await borrar('nomina_liquidaciones', 'empleado_id', empleados);
const periodos = ok(await db.from('nomina_periodos').select('id, nomina_liquidaciones(id)').gte('creado_en', m.creado_en), 'periodos') as unknown as {
  id: string;
  nomina_liquidaciones: { id: string }[];
}[];
await borrar('nomina_periodos', 'id', periodos.filter((p) => p.nomina_liquidaciones.length === 0).map((p) => p.id));
// Los periodos que conservan colillas reales vuelven a sumar sus totales.
for (const p of periodos.filter((x) => x.nomina_liquidaciones.length > 0)) {
  const liqs = ok(await db.from('nomina_liquidaciones').select('devengado, deducciones, neto').eq('periodo_id', p.id), 'colillas') as unknown as { devengado: number; deducciones: number; neto: number }[];
  const suma = (c: 'devengado' | 'deducciones' | 'neto') => liqs.reduce((t, l) => t + Number(l[c]), 0);
  ok(await db.from('nomina_periodos').update({ devengado: suma('devengado'), deducciones: suma('deducciones'), neto: suma('neto'), personas: liqs.length }).eq('id', p.id), 'totales del periodo');
}
await borrar('alertas', 'empleado_id', empleados);
await borrar('llamados_atencion', 'empleado_id', empleados);
await borrar('puntos_movimientos', 'empleado_id', empleados);
await borrar('permisos', 'empleado_id', empleados);
await borrar('incapacidades', 'empleado_id', empleados);
await borrar('avance_participantes', 'avance_id', ids(avances));
await borrar('avance_participantes', 'empleado_id', empleados);
await borrar('avances', 'id', ids(avances));
await borrar('novedades', 'id', ids(novedades));
await borrar('marcaciones', 'empleado_id', empleados);
await borrar('marcaciones', 'proyecto_id', proyectos);
await borrar('proyecto_actividades', 'proyecto_id', proyectos);
await borrar('asignaciones', 'empleado_id', empleados);
await borrar('asignaciones', 'proyecto_id', proyectos);
for (const t of ['horarios_especiales', 'tarifas', 'contratos', 'cuentas_pago', 'deducciones_recurrentes']) await borrar(t, 'empleado_id', empleados);
await borrar('dispositivos', 'id', dispositivos);
await borrar('proyectos', 'id', proyectos);
await borrar('empleados', 'id', empleados);
// Actividades creadas por la siembra, si ninguna obra real las usa.
for (const a of m.actividades) {
  const usada = ok(await db.from('proyecto_actividades').select('id').eq('actividad_id', a).limit(1), 'actividad usada') as unknown as { id: string }[];
  if (!usada.length) ok(await db.from('actividades').delete().eq('id', a), 'actividad');
}

// Auditoría de lo que se hizo con los datos de prueba.
const registros = [...empleados, ...proyectos, ...dispositivos, ...llamados.map((l) => l.id), ...ids(avances), ...ids(novedades), ...otros];
// Solo lo ligado a los datos de prueba: el cierre de cada noche y los cambios de
// configuración son registros reales y se conservan.
await borrar('auditoria', 'registro_id', registros);

// Contador de códigos de obra: vuelve al último código real del año.
const contadores = ok(await db.from('contadores').select('clave').like('clave', 'proyecto-%'), 'contadores') as unknown as { clave: string }[];
for (const { clave } of contadores) {
  const anio = clave.slice(9);
  const codigos = ok(await db.from('proyectos').select('codigo').like('codigo', `ARK-${anio}-%`), 'códigos') as unknown as { codigo: string }[];
  const ultimo = Math.max(0, ...codigos.map((c) => Number(c.codigo.slice(-3))));
  if (ultimo === 0) ok(await db.from('contadores').delete().eq('clave', clave), 'contador');
  else ok(await db.from('contadores').update({ valor: ultimo }).eq('clave', clave), 'contador');
}

// Configuración como al principio.
const ahora = new Date().toISOString();
ok(
  await db.from('parametros').upsert([
    { clave: 'puntos_arranque', valor: null, actualizado_en: ahora },
    { clave: 'firmante_memorando', valor: '', actualizado_en: ahora },
  ]),
  'parámetros',
);
ok(await db.from('parametros').delete().in('clave', ['ultimo_cierre', 'datos_prueba']), 'parámetros');
const REGLAS: [string, number, number | null][] = [
  ['puntualidad_diaria', 10, null],
  ['tardanza_minuto', -1, 10],
  ['salida_temprana_minuto', -1, 10],
];
for (const [codigo, puntos, tope] of REGLAS) ok(await db.from('puntos_reglas').update({ puntos, tope }).eq('codigo', codigo), 'reglas de puntos');
const UMBRALES: [string, number][] = [
  ['tardanzas_mes', 5],
  ['ausencias_mes', 3],
  ['sin_salida_mes', 3],
  ['avances_diferencia_mes', 2],
];
for (const [codigo, umbral] of UMBRALES) ok(await db.from('alertas_reglas').update({ umbral, activa: true }).eq('codigo', codigo), 'reglas de alertas');

// Comprobación.
const quedan = async (t: string) => (await db.from(t).select('id', { count: 'exact', head: true })).count ?? 0;
const resumen: Record<string, number> = {};
for (const t of ['empleados', 'proyectos', 'marcaciones', 'avances', 'novedades', 'puntos_movimientos', 'llamados_atencion', 'alertas', 'permisos', 'incapacidades', 'nomina_periodos']) resumen[t] = await quedan(t);
console.log('Listo. Filas que quedan en la base:', resumen);
