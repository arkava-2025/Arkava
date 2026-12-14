/**
 * Datos de prueba para ensayar el piloto completo (NO usar con datos reales):
 *   pnpm prueba:sembrar
 *
 * Crea 2 obras "PRUEBA …" y 30 empleados ficticios (cédulas 999000001…999000030,
 * PIN 1234) con 4 semanas de historia (16 nov – 12 dic 2026): marcaciones con
 * perfiles distintos (puntuales, tardes, olvidan la salida, faltan, salen antes,
 * permisos, horario especial, domingos y festivos, sin internet), avances con y sin
 * diferencia, novedades, un retiro y un saldo en el tope. Corre el cierre día por
 * día como lo haría el cron y evalúa las alertas.
 *
 * Todo queda listado en parametros.datos_prueba para que `pnpm prueba:limpiar`
 * lo borre sin tocar nada más.
 */
import { createClient } from '@supabase/supabase-js';
import { hashSecreto } from '../../src/lib/credenciales.ts';
import { ejecutarCierre } from '../../src/lib/db/cierre.ts';
import { requerirEnv } from '../util.mts';

const db = createClient(requerirEnv('SUPABASE_URL'), requerirEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

const ok = <T,>(r: { data: T; error: { message: string } | null }, que: string): T => {
  if (r.error) throw new Error(`${que}: ${r.error.message}`);
  return r.data;
};

const existente = ok(await db.from('parametros').select('valor').eq('clave', 'datos_prueba').maybeSingle(), 'manifiesto');
if (existente?.valor) {
  console.error('Ya hay datos de prueba. Corre primero `pnpm prueba:limpiar`.');
  process.exit(1);
}

// ——— Calendario ———
export const INICIO = '2026-11-16';
export const FIN = '2026-12-12';
export const ARRANQUE = '2026-11-23';
const sumar = (f: string, n: number) => new Date(Date.parse(`${f}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaSemana = (f: string) => {
  const d = new Date(`${f}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
};
const fechas: string[] = [];
for (let f = INICIO; f <= FIN; f = sumar(f, 1)) fechas.push(f);
const festivos = new Set((ok(await db.from('festivos').select('fecha').gte('fecha', INICIO).lte('fecha', FIN), 'festivos') as unknown as { fecha: string }[]).map((x) => x.fecha));
const laboral = (f: string) => diaSemana(f) !== 7 && !festivos.has(f);

/** Hora de Bogotá (UTC−5) → ISO. */
const iso = (f: string, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.parse(`${f}T00:00:00Z`) + ((h + 5) * 60 + m) * 60_000).toISOString();
};
const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// Aleatorio reproducible (mulberry32).
const azar = (semilla: number) => () => {
  semilla |= 0;
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const entre = (r: () => number, a: number, b: number) => a + Math.floor(r() * (b - a + 1));

// ——— Admin ———
const admin = ok(await db.from('usuarios_admin').select('id').eq('activo', true).order('creado_en').limit(1).single(), 'admin') as unknown as { id: string };

const manifiesto = { empleados: [] as string[], proyectos: [] as string[], dispositivos: [] as string[], actividades: [] as string[], creado_en: new Date().toISOString() };
const guardarManifiesto = async () => {
  ok(await db.from('parametros').upsert({ clave: 'datos_prueba', valor: manifiesto }), 'manifiesto');
};

// ——— Obras ———
const OBRAS = [
  { nombre: 'PRUEBA Edificio Norte', tipo: 'residencial', estado: 'activo', hora_entrada: '07:00', hora_salida: '16:30', hora_salida_sabado: '12:00' },
  { nombre: 'PRUEBA Casa Llanogrande', tipo: 'residencial', estado: 'activo', hora_entrada: '07:00', hora_salida: '17:00', hora_salida_sabado: '13:00' },
];
const obras: { id: string; salida: string; sabado: string }[] = [];
for (const o of OBRAS) {
  const p = ok(await db.from('proyectos').insert(o).select('id').single(), 'obra') as unknown as { id: string };
  obras.push({ id: p.id, salida: o.hora_salida, sabado: o.hora_salida_sabado });
  manifiesto.proyectos.push(p.id);
  const d = ok(await db.from('dispositivos').insert({ nombre: `PRUEBA Tablet ${o.nombre.slice(7)}`, proyecto_id: p.id }).select('id').single(), 'tablet') as unknown as { id: string };
  manifiesto.dispositivos.push(d.id);
}
await guardarManifiesto();

// ——— Actividades ———
const ACTIVIDADES: [string, string][] = [
  ['Pintura de muros', 'm2'],
  ['Estuco', 'm2'],
  ['Enchape de piso', 'm2'],
  ['Muro en drywall', 'm2'],
  ['Cielo raso', 'm2'],
];
const actividad: Record<string, string> = {};
for (const [nombre, unidad] of ACTIVIDADES) {
  const previa = ok(await db.from('actividades').select('id').eq('nombre', nombre).eq('unidad', unidad).maybeSingle(), 'actividad') as unknown as { id: string } | null;
  if (previa) actividad[nombre] = previa.id;
  else {
    const a = ok(await db.from('actividades').insert({ nombre, unidad }).select('id').single(), 'actividad') as unknown as { id: string };
    actividad[nombre] = a.id;
    manifiesto.actividades.push(a.id);
  }
}
const PLAN: [number, string, number, number][] = [
  [0, 'Pintura de muros', 800, 12000],
  [0, 'Estuco', 600, 9000],
  [0, 'Enchape de piso', 300, 35000],
  [1, 'Muro en drywall', 250, 28000],
  [1, 'Cielo raso', 200, 32000],
];
const pa: { obra: number; id: string }[] = [];
for (const [o, nombre, meta, valor] of PLAN) {
  const r = ok(
    await db.from('proyecto_actividades').insert({ proyecto_id: obras[o].id, actividad_id: actividad[nombre], cantidad_meta: meta, valor_unitario: valor }).select('id').single(),
    'plan',
  ) as unknown as { id: string };
  pa.push({ obra: o, id: r.id });
}
await guardarManifiesto();

// ——— Empleados ———
const NOMBRES = [
  'Carlos Andrés', 'Jhon Fredy', 'Luis Alberto', 'Diego Armando', 'Wilson', 'Jorge Iván', 'Édgar', 'Fabián', 'Hernán Darío', 'Óscar',
  'Juan Camilo', 'Yeison', 'Alexander', 'Brayan Stiven', 'Rubén Darío', 'Gustavo', 'Néstor', 'Leonardo', 'Mauricio', 'Wílmar',
  'Sebastián', 'Duván', 'Ferney', 'Robinson', 'Álvaro', 'Germán', 'Arley', 'John Jairo', 'Elkin', 'Iván Darío',
];
const APELLIDOS = [
  'Restrepo Gómez', 'Ospina Ramírez', 'Zapata Muñoz', 'Arango Henao', 'Cardona Giraldo', 'Valencia Ríos', 'Montoya Duque', 'Agudelo Ruiz', 'Londoño Castaño', 'Gallego Patiño',
  'Mejía Toro', 'Quintero Vélez', 'Salazar Correa', 'Betancur Ochoa', 'Hincapié Mora', 'Uribe Jaramillo', 'Pineda Arias', 'Echeverri Sosa', 'Marín Cano', 'Tobón Álvarez',
  'Bedoya Rendón', 'Osorio Lopera', 'Herrera Usuga', 'Posada Gil', 'Cadavid Rojas', 'Escobar Mesa', 'Vargas Durango', 'Holguín Pérez', 'Arboleda Soto', 'Alzate Franco',
];
/** Perfil de cada empleado (índice 1…30). Obra A: 1–15, obra B: 16–30. */
const PERFIL: Record<number, string> = {
  1: 'encargado', 16: 'encargado',
  2: 'puntual', 3: 'puntual', 4: 'puntual', 17: 'puntual', 18: 'puntual', 19: 'puntual', 23: 'puntual', 24: 'puntual', 25: 'puntual', 26: 'puntual', 27: 'puntual', 28: 'puntual', 29: 'puntual', 30: 'puntual',
  5: 'tarde_leve', 20: 'tarde_leve',
  6: 'tarde', 21: 'tarde',
  7: 'tarde_grave',
  8: 'sin_salida',
  9: 'ausente',
  10: 'sale_temprano',
  11: 'permiso_dias',
  12: 'horario_especial',
  13: 'domingos',
  14: 'tope',
  15: 'retiro',
  22: 'sin_internet',
};
const pinHash = await hashSecreto('1234');
const empleados: { i: number; id: string; obra: number; perfil: string }[] = [];
for (let i = 1; i <= 30; i++) {
  const destajo = i % 7 === 0;
  const id = ok(
    await db.rpc('crear_empleado', {
      p: {
        documento: `999${String(i).padStart(6, '0')}`,
        nombres: NOMBRES[i - 1],
        apellidos: APELLIDOS[i - 1],
        cargo: PERFIL[i] === 'encargado' ? 'Encargado de obra' : i % 3 === 0 ? 'Oficial' : 'Ayudante',
        tipo_pago: destajo ? 'destajo' : 'dia',
        contrato: { tipo: 'obra_labor', fecha_inicio: '2026-11-01' },
        ...(destajo ? {} : { tarifa: { vigente_desde: '2026-11-01', diaria: i % 3 === 0 ? 95000 : 75000 } }),
        cuenta: { banco: i % 4 === 0 ? 'nequi' : 'bancolombia', tipo_cuenta: 'ahorros', numero: `9990000${String(i).padStart(4, '0')}` },
      },
      p_admin: admin.id,
    }),
    `empleado ${i}`,
  ) as string;
  manifiesto.empleados.push(id);
  ok(await db.from('empleados').update({ pin_hash: pinHash, pin_temporal: false }).eq('id', id), 'pin');
  const obra = i <= 15 ? 0 : 1;
  ok(await db.rpc('asignar_empleado', { p_empleado: id, p_proyecto: obras[obra].id, p_desde: INICIO, p_rol: PERFIL[i] === 'encargado' ? 'encargado' : 'trabajador', p_admin: admin.id }), 'asignar');
  empleados.push({ i, id, obra, perfil: PERFIL[i] });
}
await guardarManifiesto();
const emp = (i: number) => empleados[i - 1];

// ——— Ajustes previos: horario especial, permisos, puntos de arranque ———
ok(
  await db.from('horarios_especiales').insert({ empleado_id: emp(12).id, dias_semana: [2], hora_entrada: '09:00', motivo: 'Estudia los martes en la mañana', desde: INICIO, aprobado_por: admin.id }),
  'horario especial',
);
const permiso = (i: number, tipo: string, inicio: string, fin: string, hora: string | null, motivo: string) =>
  db.from('permisos').insert({ empleado_id: emp(i).id, tipo, fecha_inicio: inicio, fecha_fin: fin, hora, motivo, estado: 'aprobada', origen: 'admin', resuelta_por: admin.id, resuelta_en: new Date().toISOString() });
ok(await permiso(11, 'dias', '2026-11-25', '2026-11-26', null, 'Cita médica y control'), 'permiso días');
ok(await permiso(10, 'salida_temprana', '2026-12-09', '2026-12-09', '15:00', 'Diligencia en notaría'), 'permiso salida');
ok(await db.from('parametros').upsert({ clave: 'puntos_arranque', valor: ARRANQUE }), 'arranque');
ok(await db.from('parametros').upsert({ clave: 'firmante_memorando', valor: 'Administración Arkava (PRUEBA)' }), 'firmante');

// ——— Marcaciones ———
const foto = 'prueba/foto.jpg';
// JPEG mínimo de 1×1 píxel.
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAP/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKAA/9k=',
  'base64',
);
ok(await db.storage.from('marcaciones').upload(foto, JPEG, { contentType: 'image/jpeg', upsert: true }), 'foto');

const DIC = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;
const TARDE_GRAVE = [1, 2, 4, 7, 9, 10].map(DIC);
const SIN_SALIDA = [2, 4, 9, 11].map(DIC);
const AUSENTE = [3, 10, 11].map(DIC);
const SALE_TEMPRANO = [1, 7].map(DIC);

let marcas = 0;
const marcar = async (e: { id: string; obra: number }, f: string, hhmm: string, offline = false) => {
  const hora = iso(f, hhmm);
  ok(
    await db.rpc('registrar_marcacion', {
      p_id: crypto.randomUUID(),
      p_empleado: e.id,
      p_proyecto: obras[e.obra].id,
      p_dispositivo: manifiesto.dispositivos[e.obra],
      p_hora_dispositivo: hora,
      p_offline: offline,
      p_foto_path: foto,
      p_ahora: offline ? new Date(Date.parse(hora) + 3 * 3_600_000).toISOString() : hora,
    }),
    `marca ${f} ${hhmm}`,
  );
  marcas++;
};

/** Qué hace cada empleado cada día: [entrada, salida] (null = no marca) o null si no va. */
const jornada = (e: (typeof empleados)[number], f: string): [string, string | null] | null => {
  const r = azar(e.i * 10_000 + Number(f.replaceAll('-', '').slice(4)));
  const dow = diaSemana(f);
  const salidaObra = dow === 6 ? obras[e.obra].sabado : obras[e.obra].salida;
  const [sh, sm] = salidaObra.split(':').map(Number);
  const salidaNormal = hm(sh * 60 + sm + entre(r, 1, 20));
  const entradaPuntual = hm(6 * 60 + 48 + entre(r, 0, 20)); // 06:48–07:08
  if (e.perfil === 'domingos') {
    if (f === '2026-11-29') return ['06:57', '13:05'];
    if (f === '2026-12-06') return ['07:40', '13:00'];
    if (f === '2026-12-08') return ['06:55', '16:40'];
  }
  if (!laboral(f)) return null;
  if (e.perfil === 'retiro' && f > '2026-12-05') return null;
  switch (e.perfil) {
    case 'tarde_leve':
      return [r() < 0.3 ? hm(7 * 60 + entre(r, 12, 19)) : entradaPuntual, salidaNormal];
    case 'tarde':
      return [dow === 2 || dow === 4 ? hm(7 * 60 + entre(r, 22, 29)) : entradaPuntual, salidaNormal];
    case 'tarde_grave':
      return [TARDE_GRAVE.includes(f) ? hm(7 * 60 + entre(r, 35, 55)) : entradaPuntual, salidaNormal];
    case 'sin_salida':
      return [entradaPuntual, SIN_SALIDA.includes(f) ? null : salidaNormal];
    case 'ausente':
      return AUSENTE.includes(f) ? null : [entradaPuntual, salidaNormal];
    case 'sale_temprano':
      if (SALE_TEMPRANO.includes(f)) return [entradaPuntual, '16:00'];
      if (f === '2026-12-09') return [entradaPuntual, '15:00'];
      return [entradaPuntual, salidaNormal];
    case 'permiso_dias':
      return f === '2026-11-25' || f === '2026-11-26' ? null : [entradaPuntual, salidaNormal];
    case 'horario_especial':
      return [dow === 2 ? hm(8 * 60 + 50 + entre(r, 0, 15)) : entradaPuntual, salidaNormal];
    default:
      return [entradaPuntual, salidaNormal];
  }
};

// ——— Avances (encargados) ———
const avancesPorDia: Record<string, { id: string; encargado: number; pa: string; cantidad: number; medir: number | null; participantes: number[] }[]> = {};
for (const f of fechas.filter(laboral)) {
  const dow = diaSemana(f);
  if (dow === 1 || dow === 3 || dow === 5) {
    const r = azar(Number(f.replaceAll('-', '')));
    const cantidadA = entre(r, 30, 60);
    // Obra A: dos avances del encargado 1 medidos de menos (alerta + llamados de avance inflado).
    const inflado = f === DIC(2) || f === DIC(9);
    (avancesPorDia[f] ??= []).push({ id: crypto.randomUUID(), encargado: 1, pa: pa[dow === 3 ? 1 : 0].id, cantidad: cantidadA, medir: inflado ? cantidadA - 6 : f < DIC(11) ? cantidadA : null, participantes: [1, 2, 3, 4] });
    const cantidadB = entre(r, 15, 35);
    // Obra B: uno medido de más (reportó de menos) y los últimos sin medir.
    (avancesPorDia[f] ??= []).push({ id: crypto.randomUUID(), encargado: 16, pa: pa[dow === 5 ? 4 : 3].id, cantidad: cantidadB, medir: f === DIC(4) ? cantidadB + 3 : f < DIC(9) ? cantidadB : null, participantes: [16, 17, 18] });
  }
}

// ——— Día por día: marcaciones, avances, novedades y cierre ———
let jornadasCerradas = 0;
for (const f of fechas) {
  for (const e of empleados) {
    const j = jornada(e, f);
    if (!j) continue;
    const offline = e.perfil === 'sin_internet' && f === DIC(11);
    await marcar(e, f, j[0], offline);
    if (j[1]) await marcar(e, f, j[1], offline);
  }
  for (const a of avancesPorDia[f] ?? []) {
    ok(
      await db.rpc('registrar_avance', {
        p_id: a.id,
        p_proyecto: obras[emp(a.encargado).obra].id,
        p_encargado: emp(a.encargado).id,
        p_proyecto_actividad: a.pa,
        p_fecha: f,
        p_cantidad: a.cantidad,
        p_nota: 'Avance de prueba',
        p_fotos: [],
        p_participantes: a.participantes.map((i) => emp(i).id),
        p_hoy: f,
      }),
      `avance ${f}`,
    );
    if (a.medir !== null) ok(await db.rpc('medir_avance', { p_id: a.id, p_cantidad: a.medir, p_nota: a.medir === a.cantidad ? null : 'Medido en obra', p_admin: admin.id }), 'medir');
  }
  // El encargado A reporta la ausencia del 10 de diciembre (el sistema no debe duplicarla).
  if (f === DIC(10)) {
    ok(
      await db.rpc('registrar_novedad', { p_id: crypto.randomUUID(), p_proyecto: obras[0].id, p_encargado: emp(1).id, p_tipo: 'ausencia', p_empleado: emp(9).id, p_descripcion: 'No vino ni avisó', p_fotos: [], p_hoy: f }),
      'novedad ausencia',
    );
  }
  if (f === DIC(4)) {
    ok(
      await db.rpc('registrar_novedad', { p_id: crypto.randomUUID(), p_proyecto: obras[1].id, p_encargado: emp(16).id, p_tipo: 'material', p_empleado: null, p_descripcion: 'Faltaron 20 láminas de drywall', p_fotos: [], p_hoy: f }),
      'novedad material',
    );
  }
  if (f === INICIO) ok(await db.rpc('ajustar_puntos', { p_empleado: emp(14).id, p_cantidad: 2395, p_motivo: 'Saldo de prueba cerca del tope', p_admin: admin.id }), 'tope');
  // Cierre de la noche (como el cron).
  jornadasCerradas += await ejecutarCierre([f]);
  if (f === DIC(5)) ok(await db.rpc('cambiar_estado_empleado', { p_empleado: emp(15).id, p_estado: 'retirado', p_fecha: f, p_motivo: 'Renuncia voluntaria (prueba)' }), 'retiro');
  process.stdout.write(`\r${f}: ${marcas} marcaciones, ${jornadasCerradas} jornadas cerradas`);
}
ok(await db.from('parametros').upsert({ clave: 'ultimo_cierre', valor: FIN }), 'ultimo cierre');
for (const mes of ['2026-11-01', '2026-12-01']) ok(await db.rpc('evaluar_alertas', { p_mes: mes }), 'alertas');
await guardarManifiesto();
console.log(`\nListo: 2 obras, 30 empleados (PIN 1234), ${marcas} marcaciones, ${jornadasCerradas} jornadas cerradas.`);
