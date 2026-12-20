/**
 * Prueba de punta a punta de la nómina sobre los datos de `prueba:sembrar`, SOLO en
 * Supabase local (se niega a correr contra otra URL: cerrar un periodo no tiene vuelta).
 *
 *   supabase start && pnpm local:preparar && pnpm local:sembrar && pnpm local:nomina
 *   (pasos completos en el README, "Prueba de punta a punta en local")
 *
 * Recorre dos catorcenas (16–29 nov y 30 nov–13 dic de 2026) con las mismas funciones
 * que usan las pantallas: abrir, préstamo, arriendo en cuotas, adelanto aprobado,
 * caspete, retenido inicial y su devolución, línea manual, aprobar, cerrar, PDF,
 * archivos de pago, marcar pagado, canje de puntos y liquidación al retiro, y lo
 * que ve el empleado en Somos.
 */
import { writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { listarCanjes, resolverCanje, solicitarCanje, guardarReglasCanjes } from '../../src/lib/db/canjes.ts';
import {
  abrirPeriodo,
  agregarLineaManual,
  aprobarLiquidacion,
  cerrarPeriodo,
  colillasDelPeriodo,
  costosPorObra,
  liquidacionesDe,
  marcarPagado,
  obtenerColilla,
  obtenerPeriodo,
  pdfDelPeriodo,
  recalcularPeriodo,
  type PeriodoNomina,
} from '../../src/lib/db/nomina.ts';
import { cargarCaspete, programarDevolucion, registrarRetenidosIniciales, saldosRetenidos } from '../../src/lib/db/nomina-cargos.ts';
import { crearPrestamos, guardarReglasAdelantos, listarPrestamos, pedirAdelanto, resolverAdelanto } from '../../src/lib/db/prestamos.ts';
import { colillasEmpleado } from '../../src/lib/db/somos.ts';
import { agruparPagos, csvBancolombia, csvNequi, csvOtros, referenciaPago } from '../../src/lib/nomina/pagos.ts';
import { requerirEnv } from '../util.mts';

const url = requerirEnv('SUPABASE_URL');
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  console.error(`Esta prueba cierra periodos de nómina y solo corre contra Supabase local (SUPABASE_URL=${url}).`);
  process.exit(1);
}
const db = createClient(url, requerirEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

const ok = <T,>(r: { data: T; error: { message: string } | null }, que: string): T => {
  if (r.error) throw new Error(`${que}: ${r.error.message}`);
  return r.data;
};
const sinError = <T extends { error?: string }>(r: T, que: string): T => {
  if (r.error) throw new Error(`${que}: ${r.error}`);
  return r;
};

let bien = 0;
const fallas: string[] = [];
const verificar = (nombre: string, esperado: unknown, real: unknown) => {
  const igual = JSON.stringify(esperado) === JSON.stringify(real);
  if (igual) bien++;
  else fallas.push(nombre);
  console.log(`${igual ? '✔' : '✘'} ${nombre}${igual ? '' : `\n    esperado ${JSON.stringify(esperado)}\n    real     ${JSON.stringify(real)}`}`);
};

// ——— Datos sembrados ———
const admin = ok(await db.from('usuarios_admin').select('id').eq('activo', true).order('creado_en').limit(1).single(), 'admin') as unknown as { id: string };
const empleados = ok(await db.from('empleados').select('id, documento, nombres, tipo_pago, estado').like('documento', '999%').order('documento'), 'empleados') as unknown as {
  id: string;
  documento: string;
  nombres: string;
  tipo_pago: string;
  estado: string;
}[];
if (empleados.length !== 30) throw new Error('Faltan los datos de prueba: corre primero prueba:sembrar.');
const E = (i: number) => empleados.find((e) => e.documento === `999${String(i).padStart(6, '0')}`)!;
const previos = ok(await db.from('nomina_periodos').select('id'), 'periodos') as unknown as { id: string }[];
if (previos.length) throw new Error('Ya hay periodos de nómina: reinicia la base local (supabase db reset) y vuelve a sembrar.');

const colillaDe = async (periodo: string, i: number) => {
  const l = (await liquidacionesDe(periodo)).find((x) => x.empleado_id === E(i).id);
  return l ? obtenerColilla(l.id) : null;
};
const lineas = async (periodo: string, i: number, concepto: string) => ((await colillaDe(periodo, i))?.lineas ?? []).filter((l) => l.concepto === concepto).map((l) => l.total);
const recargar = async (id: string) => (await obtenerPeriodo(id)) as PeriodoNomina;

// Reglas de la empresa que esta prueba enciende (en la base local).
await guardarReglasAdelantos({ habilitados: true, maximo: 500_000, max_activos: 1, porcentaje: null, dias_catorcena: 12 });
await guardarReglasCanjes({ habilitados: true, ventanas: [{ desde: '12-01', hasta: '12-14' }], libre_en_tope: true, minimo: null });
ok(await db.from('parametros_nomina').update({ seguridad_social_periodo: 60_000 }).neq('vigente_desde', '1900-01-01'), 'seguridad social');
// En la siembra solo participan en avances los encargados (#1 y #16), que cobran por día: aquí cobran mixto para ejercitar el destajo.
ok(await db.from('empleados').update({ tipo_pago: 'mixto' }).in('id', [E(1).id, E(16).id]), 'mixto');

console.log('\n— Catorcena 1: 16 al 29 de noviembre —');
const p1id = sinError(await abrirPeriodo('2026-11-16', admin.id), 'abrir 1').data!;
verificar('No se abre un periodo que se cruza', true, !!(await abrirPeriodo('2026-11-23', admin.id)).error);
verificar('Un periodo empieza en lunes', true, !!(await abrirPeriodo('2026-11-18', admin.id)).error);

// Cargos de la catorcena.
const [prestamo] = await crearPrestamos([{ empleado_id: E(2).id, tipo: 'prestamo', monto: 300_000, cuota: null, cobrar_desde: '2026-11-16', motivo: 'Préstamo prueba' }], admin.id);
const [arriendo] = await crearPrestamos([{ empleado_id: E(3).id, tipo: 'arriendo', monto: 400_000, cuota: 100_000, cobrar_desde: '2026-11-16', motivo: 'Arriendo prueba' }], admin.id);
const adelanto = sinError(await pedirAdelanto(E(5).id, 200_000, 'Mercado', '2026-11-20'), 'adelanto').data!;
verificar('Somos no deja un segundo adelanto en revisión', true, !!(await pedirAdelanto(E(5).id, 50_000, 'Otro', '2026-11-20')).error);
sinError(await resolverAdelanto(adelanto, true, '', '2026-11-20', admin.id), 'aprobar adelanto');
sinError(await cargarCaspete(p1id, [{ empleado_id: E(4).id, monto: 35_000, detalle: 'Almuerzos' }], admin.id), 'caspete');
await registrarRetenidosIniciales([{ empleado_id: E(7).id, monto: 150_000, detalle: 'Saldo del Excel' }], admin.id);

let p1 = await recargar(p1id);
const r1 = await recalcularPeriodo(p1);
p1 = await recargar(p1id);
const liqs1 = await liquidacionesDe(p1id);
console.log(`  ${r1.colillas} colillas, ${liqs1.filter((l) => l.avisos.length).length} con avisos`);
verificar('Colilla para cada empleado con algo que pagar (29: el retirado trabajó hasta el 5 de dic)', true, liqs1.length >= 25);
verificar('Préstamo sin cuota: se descuenta todo', [300_000], await lineas(p1id, 2, 'prestamo'));
verificar('Arriendo con cuota: 100.000 por catorcena', [100_000], await lineas(p1id, 3, 'arriendo'));
verificar('Adelanto aprobado el 20 de nov: se descuenta en esta catorcena', [200_000], await lineas(p1id, 5, 'prestamo'));
verificar('Caspete cargado', [35_000], await lineas(p1id, 4, 'caspete'));
verificar('Seguridad social a quien trabajó', [60_000], await lineas(p1id, 2, 'seguridad_social'));
const destajo1 = liqs1.filter((l) => l.destajo > 0);
verificar('Hay colillas con destajo medido', true, destajo1.length > 0);
const conRetenido = (await Promise.all(destajo1.map((l) => obtenerColilla(l.id)))).filter((c) => c!.lineas.some((x) => x.concepto === 'retenido'));
verificar('Destajo con retenido del 5 % por obra', destajo1.length, conRetenido.length);
verificar('Ningún neto negativo', 0, liqs1.filter((l) => l.neto < 0).length);
verificar('Avisos del día en revisión (#22 sin internet el 11 dic) no tocan esta catorcena', 0, (await colillaDe(p1id, 22))?.avisos.filter((a) => a.includes('revisión')).length ?? 0);

// Línea manual (horas extra) y aprobación.
const c6 = (await colillaDe(p1id, 6))!;
sinError(await agregarLineaManual(c6.id, { clase: 'devengo', concepto: 'hora_extra', detalle: 'Horas extra 20 nov', unidad: 'HORA', cantidad: 3, valor: 12_000 }, admin.id), 'línea manual');
verificar('Línea manual suma al neto', c6.neto + 36_000, (await obtenerColilla(c6.id))!.neto);
verificar('No cierra con colillas en borrador', true, !!(await cerrarPeriodo(p1id, admin.id)).error);
for (const l of await liquidacionesDe(p1id)) sinError(await aprobarLiquidacion(l.id, admin.id), `aprobar ${l.empleado}`);
// La vista previa del PDF funciona antes de cerrar.
verificar('Vista previa en PDF antes de cerrar', true, ((await pdfDelPeriodo(await recargar(p1id)))?.pdf.length ?? 0) > 1000);
const cerradas = sinError(await cerrarPeriodo(p1id, admin.id), 'cerrar 1').data;
p1 = await recargar(p1id);
verificar('Periodo 1 cerrado con todas sus colillas', ['cerrado', liqs1.length], [p1.estado, cerradas]);
verificar('Una colilla cerrada ya no se aprueba ni edita', true, !!(await agregarLineaManual(c6.id, { clase: 'devengo', concepto: 'otro', detalle: 'x', unidad: 'UND', cantidad: 1, valor: 1 }, admin.id)).error);
const { count: avLiq } = await db.from('avances').select('id', { count: 'exact', head: true }).eq('estado', 'liquidado');
verificar('Avances pagados pasan a liquidados', true, (avLiq ?? 0) > 0);

// Salidas del periodo cerrado.
const pdf1 = await pdfDelPeriodo(p1);
await writeFile('/tmp/arkava-colillas-p1.pdf', pdf1!.pdf);
const salidas = await colillasDelPeriodo(p1id);
const g = agruparPagos(salidas.map((c) => ({ documento: c.empleado.documento, nombre: c.empleado.nombre, banco: c.cuenta?.banco ?? null, tipo_cuenta: c.cuenta?.tipo_cuenta ?? null, numero: c.cuenta?.numero ?? null, neto: c.neto })));
const ref = referenciaPago(p1.inicio, p1.fin);
await writeFile('/tmp/arkava-pagos-bancolombia-p1.csv', csvBancolombia(g.bancolombia, ref));
await writeFile('/tmp/arkava-pagos-nequi-p1.csv', csvNequi(g.nequi, ref));
await writeFile('/tmp/arkava-pagos-otros-p1.csv', csvOtros(g.otros));
verificar('Archivos de pago suman el neto del periodo', p1.neto, g.totales.bancolombia + g.totales.nequi + g.totales.otros);
verificar('Cada colilla cerrada guardó su cuenta de pago', salidas.length, salidas.filter((c) => c.cuenta?.numero).length);
verificar('Referencia del pago', 'NOMINA 1611-2911', ref);
sinError(await marcarPagado(p1id), 'pagado 1');
verificar('Periodo 1 pagado', 'pagado', (await recargar(p1id)).estado);

console.log('\n— Puntos: canje y retiro —');
const canje = sinError(await solicitarCanje(E(14).id, '2026-11-25'), 'canje').data!;
verificar('#14 en el tope canjea fuera de ventana y queda en cero', 0, (ok(await db.from('puntos_saldos').select('saldo').eq('empleado_id', E(14).id).single(), 'saldo') as unknown as { saldo: number }).saldo);
verificar('#2 sin ventana ni tope no canjea el 25 de nov', true, !!(await solicitarCanje(E(2).id, '2026-11-25')).error);
sinError(await resolverCanje(canje, true, '', admin.id), 'aprobar canje');
// La aprobación lleva la hora real; se simula que fue el 25 de noviembre (entra en la catorcena que termina el 13 de dic).
ok(await db.from('canjes').update({ resuelto_en: '2026-11-25T15:00:00Z' }).eq('id', canje), 'fecha del canje');
const liqRetiro = ok(await db.from('puntos_movimientos').select('valor_pesos').eq('empleado_id', E(15).id).eq('tipo', 'liquidacion_retiro').single(), 'liquidación') as unknown as { valor_pesos: number };
console.log(`  #15 retirado el 5 de dic: liquidación de ${Number(liqRetiro.valor_pesos)} pesos`);

console.log('\n— Catorcena 2: 30 de noviembre al 13 de diciembre —');
const p2id = sinError(await abrirPeriodo('2026-11-30', admin.id), 'abrir 2').data!;
sinError(await programarDevolucion({ empleado_id: E(7).id, proyecto_id: null, periodo_id: p2id, monto: 150_000, detalle: 'Devolución saldo Excel' }, admin.id), 'devolución');
await recalcularPeriodo(await recargar(p2id));
verificar('Préstamo ya pagado no se vuelve a descontar', [], await lineas(p2id, 2, 'prestamo'));
verificar('Arriendo: segunda cuota', [100_000], await lineas(p2id, 3, 'arriendo'));
verificar('Adelanto ya descontado no se repite', [], await lineas(p2id, 5, 'prestamo'));
verificar('Bono por canje en la nómina siguiente (2.400 puntos = $760.000)', [760_000], await lineas(p2id, 14, 'bono_puntos'));
verificar('La liquidación del retiro (5 dic) no se pagó en la catorcena anterior', [], await lineas(p1id, 15, 'liquidacion_puntos'));
verificar('Liquidación de puntos del retirado', [Number(liqRetiro.valor_pesos)], await lineas(p2id, 15, 'liquidacion_puntos'));
verificar('Devolución de retenido como devengo', [150_000], await lineas(p2id, 7, 'devolucion_retenido'));
const refs = ok(await db.from('nomina_lineas').select('referencia, nomina_liquidaciones!inner(periodo_id)').like('referencia', 'avance:%'), 'referencias') as unknown as { referencia: string; nomina_liquidaciones: { periodo_id: string } }[];
const periodosPorAvance = new Map<string, Set<string>>();
for (const r of refs) periodosPorAvance.set(r.referencia, (periodosPorAvance.get(r.referencia) ?? new Set()).add(r.nomina_liquidaciones.periodo_id));
verificar('Ningún avance se paga en los dos periodos', 0, [...periodosPorAvance.values()].filter((x) => x.size > 1).length);
const colilla22 = await colillaDe(p2id, 22);
verificar('#22: el día en revisión (11 dic) se avisa y no se paga', true, (colilla22?.avisos ?? []).some((a) => a.includes('revisión')));
for (const l of await liquidacionesDe(p2id)) sinError(await aprobarLiquidacion(l.id, admin.id), `aprobar ${l.empleado}`);
sinError(await cerrarPeriodo(p2id, admin.id), 'cerrar 2');
const p2 = await recargar(p2id);
await writeFile('/tmp/arkava-colillas-p2.pdf', (await pdfDelPeriodo(p2))!.pdf);
verificar('Periodo 2 cerrado', 'cerrado', p2.estado);
const [c] = await listarCanjes({ empleadoId: E(14).id });
verificar('El canje queda pagado al cerrar la nómina', [true, p2.inicio], [c.nomina?.cerrada, c.nomina?.inicio]);

console.log('\n— Lo que ve el empleado en Somos —');
verificar('#3 ve sus dos colillas cerradas', 2, (await colillasEmpleado(E(3).id)).length);
verificar('#3 ve el arriendo con 200.000 por descontar', [200_000], (await listarPrestamos({ empleadoId: E(3).id, estados: ['activo'] })).map((p) => p.saldo));
verificar('#2 ya no debe nada', [0], (await listarPrestamos({ empleadoId: E(2).id, estados: ['activo'] })).map((p) => p.saldo));
const ret7 = await saldosRetenidos(E(7).id);
console.log(`  #7 retenido por obra: ${ret7.map((r) => `${r.obra} ${r.saldo}`).join(' · ')}`);
verificar('#7: el saldo del Excel quedó devuelto', 0, ret7.find((r) => r.proyecto_id === null)?.saldo ?? 0);

const costos = await costosPorObra();
console.log(`\nCostos por obra: ${costos.obras.map((o) => `${o.obra} (${Object.values(o.periodos).reduce((t, p) => t + p.dia + p.destajo + p.otros, 0)})`).join(' · ')}`);
verificar('Costos por obra con los dos periodos', 2, costos.periodos.length);
console.log(`\nPeriodo 1: ${p1.personas} personas, neto ${p1.neto} · Periodo 2: ${p2.personas} personas, neto ${p2.neto}`);
console.log('Archivos en /tmp: arkava-colillas-p1.pdf, arkava-colillas-p2.pdf, arkava-pagos-{bancolombia,nequi,otros}-p1.csv');
console.log(`\n${bien}/${bien + fallas.length} comprobaciones correctas.`);
if (fallas.length) process.exit(1);
