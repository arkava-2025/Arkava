/**
 * Comprueba que los datos de `pnpm prueba:sembrar` dieron lo esperado, perfil por
 * perfil, con cuentas hechas a mano (no con el motor), y que volver a cerrar todos
 * los días no duplica nada:
 *   pnpm prueba:verificar
 */
import { createClient } from '@supabase/supabase-js';
import { ejecutarCierre } from '../../src/lib/db/cierre.ts';
import { requerirEnv } from '../util.mts';

const db = createClient(requerirEnv('SUPABASE_URL'), requerirEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const ok = <T,>(r: { data: T; error: { message: string } | null }, que: string): T => {
  if (r.error) throw new Error(`${que}: ${r.error.message}`);
  return r.data;
};

const empleados = ok(await db.from('empleados').select('id, documento, nombres, estado').like('documento', '999%').order('documento'), 'empleados') as unknown as {
  id: string;
  documento: string;
  nombres: string;
  estado: string;
}[];
if (empleados.length !== 30) {
  console.error('No están los 30 empleados de prueba. Corre `pnpm prueba:sembrar`.');
  process.exit(1);
}
const E = (i: number) => empleados[i - 1];

/** Supabase devuelve máximo 1.000 filas por consulta: se pide por páginas. */
const todas = async <T,>(consulta: (a: number, b: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>, que: string): Promise<T[]> => {
  const filas: T[] = [];
  for (let a = 0; ; a += 1000) {
    const pagina = ok(await consulta(a, a + 999), que) as T[];
    filas.push(...pagina);
    if (pagina.length < 1000) return filas;
  }
};
const todos = empleados.map((e) => e.id);

const movs = (await todas(
  (a, b) => db.from('puntos_movimientos').select('empleado_id, cantidad, tipo, referencia, prueba, anulado_por, valor_pesos').in('empleado_id', todos).order('id').range(a, b),
  'movimientos',
)) as unknown as { empleado_id: string; cantidad: number; tipo: string; referencia: string | null; prueba: boolean; anulado_por: string | null; valor_pesos: number | null }[];
const llamados = ok(await db.from('llamados_atencion').select('empleado_id, motivo, estado').in('empleado_id', todos), 'llamados') as unknown as {
  empleado_id: string;
  motivo: string;
  estado: string;
}[];
const novedades = ok(await db.from('novedades').select('empleado_id, fecha, tipo, origen, estado').in('empleado_id', todos), 'novedades') as unknown as {
  empleado_id: string;
  fecha: string;
  tipo: string;
  origen: string;
  estado: string;
}[];
const alertas = ok(await db.from('alertas').select('empleado_id, periodo, conteo, estado, alertas_reglas(codigo)').in('empleado_id', todos), 'alertas') as unknown as {
  empleado_id: string;
  periodo: string;
  conteo: number;
  estado: string;
  alertas_reglas: { codigo: string };
}[];
const marcas = (await todas((a, b) => db.from('marcaciones').select('empleado_id, fecha, estado').in('empleado_id', todos).order('id').range(a, b), 'marcaciones')) as unknown as { empleado_id: string; fecha: string; estado: string }[];

const saldo = (i: number, prueba = false) => movs.filter((m) => m.empleado_id === E(i).id && m.prueba === prueba).reduce((t, m) => t + m.cantidad, 0);
const vigentes = (i: number, tipo: string) => movs.filter((m) => m.empleado_id === E(i).id && m.tipo === tipo && !m.anulado_por && !m.prueba);
const nLlamados = (i: number, motivo: string) => llamados.filter((l) => l.empleado_id === E(i).id && l.motivo === motivo && l.estado !== 'anulado').length;
const alerta = (i: number, codigo: string) => alertas.find((a) => a.empleado_id === E(i).id && a.alertas_reglas.codigo === codigo && a.periodo === '2026-12');

const resultados: { prueba: string; esperado: unknown; obtenido: unknown; ok: boolean }[] = [];
const verificar = (prueba: string, esperado: unknown, obtenido: unknown) =>
  resultados.push({ prueba, esperado, obtenido, ok: JSON.stringify(esperado) === JSON.stringify(obtenido) });

// Días reales (desde el arranque 23 nov): 17 laborales (8 dic festivo). Prueba: 17–21 nov (16 nov festivo).
const REALES = 17;
for (const i of [1, 2, 3, 4, 16, 17, 18, 19, 23, 24, 25, 26, 27, 28, 29, 30]) {
  verificar(`#${i} puntual: saldo`, REALES * 10, saldo(i));
  verificar(`#${i} puntual: saldo de prueba`, 50, saldo(i, true));
}
for (const i of [5, 20]) {
  const s = saldo(i);
  verificar(`#${i} tarde leve (7:12–7:19): sin restas ni llamados`, [0, 0], [vigentes(i, 'penalizacion').length, llamados.filter((l) => l.empleado_id === E(i).id).length]);
  verificar(`#${i} tarde leve: saldo entre 0 y 170, múltiplo de 10`, true, s >= 0 && s <= 170 && s % 10 === 0);
}
for (const i of [6, 21]) {
  const restas = vigentes(i, 'penalizacion').map((m) => m.cantidad);
  verificar(`#${i} tarde (mar y jue 7:22–7:29): 5 restas entre −9 y −2`, [5, true], [restas.length, restas.every((c) => c >= -9 && c <= -2)]);
  verificar(`#${i} tarde: +10 los otros 12 días`, 120, vigentes(i, 'acumulacion').reduce((t, m) => t + m.cantidad, 0));
  verificar(`#${i} tarde: sin llamados (antes de 7:30)`, 0, llamados.filter((l) => l.empleado_id === E(i).id).length);
}
verificar('#7 tarde grave: 6 llamados de llegada tarde', 6, nLlamados(7, 'tardanza_grave'));
verificar('#7 tarde grave: saldo (11 días a tiempo − 6×10)', 50, saldo(7));
verificar('#7 tarde grave: alerta de tardanzas de diciembre', { conteo: 6, estado: 'nueva' }, alerta(7, 'tardanzas_mes') && { conteo: alerta(7, 'tardanzas_mes')!.conteo, estado: alerta(7, 'tardanzas_mes')!.estado });
verificar('#8 sin salida: 4 llamados', 4, nLlamados(8, 'sin_salida'));
verificar('#8 sin salida: saldo (13 días completos)', 130, saldo(8));
verificar('#8 sin salida: alerta', 4, alerta(8, 'sin_salida_mes')?.conteo);
verificar('#9 ausente: 3 llamados', 3, nLlamados(9, 'ausencia'));
verificar(
  '#9 ausente: novedades (la del 10 la reportó el encargado: no se duplica)',
  [['2026-12-03', 'sistema'], ['2026-12-10', 'dispositivo'], ['2026-12-11', 'sistema']],
  novedades
    .filter((n) => n.empleado_id === E(9).id && n.tipo === 'ausencia')
    .map((n) => [n.fecha, n.origen])
    .sort(),
);
verificar('#9 ausente: alerta', 3, alerta(9, 'ausencias_mes')?.conteo);
verificar('#9 ausente: saldo', 140, saldo(9));
verificar('#10 sale temprano: 2 llamados (el 9 tenía permiso a las 15:00)', 2, nLlamados(10, 'salida_temprana'));
verificar('#10 sale temprano: 2 restas de −10', [-10, -10], vigentes(10, 'penalizacion').map((m) => m.cantidad));
verificar('#10 sale temprano: saldo', 150, saldo(10));
verificar('#11 permiso de días (25–26 nov): sin ausencias ni llamados', [0, 0], [
  novedades.filter((n) => n.empleado_id === E(11).id).length,
  llamados.filter((l) => l.empleado_id === E(11).id).length,
]);
verificar('#11 permiso de días: saldo (15 días)', 150, saldo(11));
verificar('#12 horario especial (martes 9:00): sin restas, saldo completo', [0, 170], [vigentes(12, 'penalizacion').length, saldo(12)]);
verificar('#13 domingo 29 a tiempo y festivo 8 dic: +20; domingo 6 tarde: nada', [190, 0], [saldo(13), llamados.filter((l) => l.empleado_id === E(13).id).length]);
verificar('#14 tope: saldo en 2.400', 2400, saldo(14));
verificar('#15 retiro: retirado, liquidado y saldo en cero', ['retirado', [-120, 18000], 0], [
  E(15).estado,
  vigentes(15, 'liquidacion_retiro').map((m) => [m.cantidad, Number(m.valor_pesos)])[0],
  saldo(15),
]);
verificar('#15 retiro: nada después del 5 de diciembre', 0, novedades.filter((n) => n.empleado_id === E(15).id && n.fecha > '2026-12-05').length);
verificar('#22 sin internet el 11 dic: 2 marcaciones en revisión y el día sin puntuar', [2, 0], [
  marcas.filter((x) => x.empleado_id === E(22).id && x.estado === 'en_revision').length,
  movs.filter((m) => m.empleado_id === E(22).id && m.referencia === 'jornada:2026-12-11').length,
]);
verificar('#22 sin internet: saldo (16 días)', 160, saldo(22));
verificar('#1 encargado A: 2 llamados por avance reportado de más', 2, nLlamados(1, 'avance_inflado'));
verificar('#1 encargado A: alerta de avances', 2, alerta(1, 'avances_diferencia_mes')?.conteo);
verificar('#16 encargado B (reportó de menos): sin llamados', 0, nLlamados(16, 'avance_inflado'));
verificar('Alertas de diciembre: 4 (tardanzas, sin salida, ausencias, avances)', 4, alertas.filter((a) => a.periodo === '2026-12').length);

// Volver a cerrar todos los días no cambia nada.
const contar = async () => {
  const c = async (t: string) => (await db.from(t).select('id', { count: 'exact', head: true }).in('empleado_id', todos)).count;
  return [await c('puntos_movimientos'), await c('novedades'), await c('llamados_atencion')];
};
const antes = await contar();
const fechas: string[] = [];
for (let f = '2026-11-16'; f <= '2026-12-12'; f = new Date(Date.parse(`${f}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) fechas.push(f);
await ejecutarCierre(fechas);
verificar('Recerrar los 27 días: mismos movimientos, novedades y llamados', antes, await contar());

const fallos = resultados.filter((r) => !r.ok);
for (const r of resultados) console.log(`${r.ok ? '✔' : '✘'} ${r.prueba}${r.ok ? '' : `\n    esperado ${JSON.stringify(r.esperado)}, obtenido ${JSON.stringify(r.obtenido)}`}`);
console.log(`\n${resultados.length - fallos.length}/${resultados.length} comprobaciones correctas.`);
process.exit(fallos.length ? 1 : 0);
