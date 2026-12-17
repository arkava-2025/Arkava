import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { horaBogota } from '@/lib/asistencia/llegada';
import { hoyBogota } from '@/lib/fechas';
import { calcularColilla, type EntradaColilla, type ParametrosNomina, type TarifaNomina } from '@/lib/nomina/calculo';
import { enmascarar, pdfColillas } from '@/lib/nomina/colilla-pdf';
import { ETIQUETAS } from '@/lib/empleados/tipos';

/** Nómina vista desde admin: periodos, cálculo de colillas, líneas manuales, aprobación y paralelo. */

type Db = ReturnType<typeof supabaseAdmin>;

/** Todas las filas de una consulta en páginas de 1.000 (el límite de Supabase). */
export const todas = async <T,>(consulta: (a: number, b: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> => {
  const filas: T[] = [];
  for (let a = 0; ; a += 1000) {
    const pagina = revisar(await consulta(a, a + 999)) as T[];
    filas.push(...pagina);
    if (pagina.length < 1000) return filas;
  }
};

export const rpc = async (fn: string, args: Record<string, unknown>): Promise<{ data?: unknown; error?: string }> => {
  const { data, error } = await supabaseAdmin().rpc(fn, args);
  if (!error) return { data };
  if (error.code === 'P0001') return { error: error.message };
  throw new Error(error.message);
};

export type EstadoPeriodo = 'abierto' | 'en_revision' | 'cerrado' | 'pagado';

export interface PeriodoNomina {
  id: string;
  inicio: string;
  fin: string;
  estado: EstadoPeriodo;
  devengado: number;
  deducciones: number;
  neto: number;
  personas: number;
  calculado_en: string | null;
}

const COLS_PERIODO = 'id, inicio, fin, estado, devengado, deducciones, neto, personas, calculado_en';
/** Los numeric de Postgres llegan como texto: se convierten a número. */
export const numeros = <T extends object>(f: T, campos: (keyof T)[]): T => {
  const r = { ...f } as Record<keyof T, unknown>;
  for (const c of campos) r[c] = Number(r[c]);
  return r as T;
};

export const listarPeriodos = async (): Promise<PeriodoNomina[]> =>
  (revisar(await supabaseAdmin().from('nomina_periodos').select(COLS_PERIODO).order('inicio', { ascending: false }).limit(60)) as PeriodoNomina[]).map((p) =>
    numeros(p, ['devengado', 'deducciones', 'neto']),
  );

export const obtenerPeriodo = async (id: string): Promise<PeriodoNomina | null> => {
  const p = revisar(await supabaseAdmin().from('nomina_periodos').select(COLS_PERIODO).eq('id', id).maybeSingle()) as PeriodoNomina | null;
  return p ? numeros(p, ['devengado', 'deducciones', 'neto']) : null;
};

export const abrirPeriodo = (inicio: string, adminId: string) => rpc('abrir_periodo', { p_inicio: inicio, p_admin: adminId }) as Promise<{ data?: string; error?: string }>;

/**
 * Carga todo lo del periodo y calcula la colilla de cada empleado; guarda solo los borradores.
 * Con `soloEmpleado` recalcula únicamente esa colilla (tras una línea manual, un caspete o un préstamo).
 */
export const recalcularPeriodo = async (periodo: PeriodoNomina, soloEmpleado?: string): Promise<{ colillas: number }> => {
  const db = supabaseAdmin();
  const { inicio, fin } = periodo;
  const datos = await cargar(db, periodo.id, inicio, fin);
  const guardados: string[] = [];
  for (const e of datos.empleados.filter((x) => !soloEmpleado || x.id === soloEmpleado)) {
    const entrada: EntradaColilla = {
      periodo: { inicio, fin },
      empleado: { tipo_pago: e.tipo_pago, tipo_contrato: e.tipo_contrato },
      tarifas: datos.tarifas.get(e.id) ?? [],
      parametros: datos.parametros,
      festivos: datos.festivos,
      jornadas: datos.jornadas.get(e.id) ?? [],
      avances: datos.avances.get(e.id) ?? [],
      permisosRemunerados: datos.permisos.get(e.id) ?? [],
      recurrentes: datos.recurrentes.get(e.id) ?? [],
      prestamos: datos.prestamos.get(e.id) ?? [],
      caspete: datos.caspete.get(e.id) ?? [],
      devoluciones: datos.devoluciones.get(e.id) ?? [],
      puntos: (datos.puntos.get(e.id) ?? []).map(({ referencia, concepto, puntos, monto }) => ({ referencia, concepto, puntos, monto })),
      manuales: datos.manuales.get(e.id) ?? { devengado: 0, deducciones: 0 },
    };
    const r = calcularColilla(entrada);
    // Avances sin medir solo importan a quien cobra destajo.
    const sinMedir = e.tipo_pago === 'dia' ? 0 : (datos.sinMedir.get(e.id) ?? 0);
    if (sinMedir) r.avisos.push(`${sinMedir} ${sinMedir === 1 ? 'avance' : 'avances'} del periodo sin medir: no se pagan hasta medirlos.`);
    // Con avisos se guarda aunque no haya líneas: así nadie queda fuera sin que se note.
    // Recalculando una sola colilla que ya existe, se guarda siempre para quitar lo viejo.
    if (!r.lineas.length && !r.avisos.length && !(soloEmpleado && datos.conColilla.has(e.id))) continue;
    const ok = await rpc('guardar_liquidacion', {
      p_periodo: periodo.id,
      p_empleado: e.id,
      p_meta: { tipo_pago: e.tipo_pago, tipo_contrato: e.tipo_contrato, avisos: r.avisos },
      p_lineas: r.lineas,
    });
    if (ok.error) throw new Error(ok.error);
    guardados.push(e.id);
  }
  if (soloEmpleado) return { colillas: guardados.length };
  const limpio = await rpc('limpiar_liquidaciones_vacias', { p_periodo: periodo.id, p_empleados: guardados });
  if (limpio.error) throw new Error(limpio.error);
  return { colillas: guardados.length };
};

/** Recalcula la colilla de una persona en todos los periodos abiertos (tras un préstamo, abono o devolución). */
export const recalcularEmpleado = async (empleadoId: string): Promise<void> => {
  const abiertos = revisar(await supabaseAdmin().from('nomina_periodos').select(COLS_PERIODO).eq('estado', 'abierto')) as PeriodoNomina[];
  for (const p of abiertos) await recalcularPeriodo(numeros(p, ['devengado', 'deducciones', 'neto']), empleadoId);
};

/** Recalcula una colilla en borrador (tras agregar o quitar una línea manual, por el tope de los préstamos). */
export const recalcularColilla = async (liquidacionId: string): Promise<void> => {
  const l = revisar(await supabaseAdmin().from('nomina_liquidaciones').select('periodo_id, empleado_id, estado').eq('id', liquidacionId).maybeSingle()) as {
    periodo_id: string;
    empleado_id: string;
    estado: string;
  } | null;
  if (!l || l.estado !== 'borrador') return;
  const periodo = await obtenerPeriodo(l.periodo_id);
  if (periodo?.estado === 'abierto') await recalcularPeriodo(periodo, l.empleado_id);
};

type AvanceFila = {
  id: string;
  fecha: string;
  estado: string;
  cantidad_medida: number | null;
  valor_unitario: number | null;
  proyecto_actividades: { proyecto_id: string; descripcion: string | null; actividades: { nombre: string; unidad: string }; proyectos: { nombre: string } };
  avance_participantes: { empleado_id: string; porcentaje: number }[];
};

const consultarAvances = (db: Db, desde: string, hasta: string, estados: string[]) =>
  todas<AvanceFila>((a, b) =>
    db
      .from('avances')
      .select('id, fecha, estado, cantidad_medida, valor_unitario, proyecto_actividades(proyecto_id, descripcion, actividades(nombre, unidad), proyectos(nombre)), avance_participantes(empleado_id, porcentaje)')
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .in('estado', estados)
      .order('id')
      .range(a, b),
  );

/**
 * Avances de periodos anteriores ya cerrados a la edición que se midieron después y no
 * quedaron en ninguna colilla: se pagan en este periodo. Solo mira periodos que la
 * plataforma liquidó (lo de antes se pagó con el Excel).
 */
const avancesAtrasados = async (db: Db, periodoId: string, inicio: string): Promise<AvanceFila[]> => {
  const previos = revisar(
    await db.from('nomina_periodos').select('inicio, fin').lt('fin', inicio).neq('estado', 'abierto').order('inicio', { ascending: false }).limit(4),
  ) as { inicio: string; fin: string }[];
  if (!previos.length) return [];
  const candidatos = (await consultarAvances(db, previos.at(-1)!.inicio, previos[0].fin, ['medido', 'con_diferencia'])).filter((a) =>
    previos.some((p) => a.fecha >= p.inicio && a.fecha <= p.fin),
  );
  const pagados = await enOtroPeriodo(db, periodoId, candidatos.map((a) => `avance:${a.id}`));
  return candidatos.filter((a) => !pagados.has(`avance:${a.id}`));
};

/** Referencias que ya quedaron en una colilla de otro periodo (no se vuelven a pagar). */
const enOtroPeriodo = async (db: Db, periodoId: string, referencias: string[]): Promise<Set<string>> => {
  const pagados = new Set<string>();
  for (let i = 0; i < referencias.length; i += 100) {
    const filas = revisar(
      await db
        .from('nomina_lineas')
        .select('referencia, nomina_liquidaciones!inner(periodo_id)')
        .in('referencia', referencias.slice(i, i + 100))
        .neq('nomina_liquidaciones.periodo_id', periodoId),
    ) as { referencia: string }[];
    for (const f of filas) pagados.add(f.referencia);
  }
  return pagados;
};

type PagoPuntos = EntradaColilla['puntos'][number] & { empleado_id: string };

/**
 * Canjes aprobados y liquidaciones por retiro que todavía no se pagan en ninguna nómina.
 * Solo entran en un periodo que termina el día de la aprobación o del retiro, o después:
 * recalcular un periodo anterior que siga abierto no los adelanta.
 */
const puntosPorPagar = async (db: Db, periodoId: string, fin: string): Promise<PagoPuntos[]> => {
  const [canjes, liquidaciones] = await Promise.all([
    todas<{ id: string; empleado_id: string; puntos: number; valor: number; resuelto_en: string }>((a, b) =>
      db.from('canjes').select('id, empleado_id, puntos, valor, resuelto_en').eq('estado', 'aprobado').order('id').range(a, b),
    ),
    todas<{ id: string; empleado_id: string; cantidad: number; valor_pesos: number; creado_en: string; empleados: { fecha_retiro: string | null } }>((a, b) =>
      db
        .from('puntos_movimientos')
        .select('id, empleado_id, cantidad, valor_pesos, creado_en, empleados(fecha_retiro)')
        .eq('tipo', 'liquidacion_retiro')
        .eq('prueba', false)
        .is('anulado_por', null)
        .gt('valor_pesos', 0)
        .order('id')
        .range(a, b),
    ),
  ]);
  const todos: PagoPuntos[] = [
    ...canjes
      .filter((c) => hoyBogota(new Date(c.resuelto_en)) <= fin)
      .map((c) => ({ empleado_id: c.empleado_id, referencia: `canje:${c.id}`, concepto: 'bono_puntos' as const, puntos: c.puntos, monto: Number(c.valor) })),
    ...liquidaciones
      .filter((m) => (m.empleados.fecha_retiro ?? hoyBogota(new Date(m.creado_en))) <= fin)
      .map((m) => ({ empleado_id: m.empleado_id, referencia: `puntos:${m.id}`, concepto: 'liquidacion_puntos' as const, puntos: -m.cantidad, monto: Number(m.valor_pesos) })),
  ];
  const pagados = await enOtroPeriodo(db, periodoId, todos.map((p) => p.referencia));
  return todos.filter((p) => !pagados.has(p.referencia));
};

const cargar = async (db: Db, periodoId: string, inicio: string, fin: string) => {
  const [empleadosDelPeriodo, contratos, tarifas, parametros, festivos, marcaciones, delPeriodo, atrasados, permisos, recurrentes, prestamos, caspete, devoluciones, lineasPeriodo, puntos] = await Promise.all([
    todas<{ id: string; tipo_pago: 'dia' | 'destajo' | 'mixto' }>((a, b) =>
      db
        .from('empleados')
        .select('id, tipo_pago')
        .or(`fecha_ingreso.is.null,fecha_ingreso.lte.${fin}`)
        .or(`fecha_retiro.is.null,fecha_retiro.gte.${inicio}`)
        .order('id')
        .range(a, b),
    ),
    todas<{ empleado_id: string; tipo: 'obra_labor' | 'prestacion_servicios'; fecha_inicio: string }>((a, b) =>
      db.from('contratos').select('empleado_id, tipo, fecha_inicio').lte('fecha_inicio', fin).or(`fecha_fin.is.null,fecha_fin.gte.${inicio}`).order('id').range(a, b),
    ),
    todas<TarifaNomina & { empleado_id: string }>((a, b) =>
      db.from('tarifas').select('empleado_id, vigente_desde, diaria, hora_extra, dominical, festivo, auxilio_transporte_dia').lte('vigente_desde', fin).order('id').range(a, b),
    ),
    db.from('parametros_nomina').select('vigente_desde, auxilio_transporte_mes, seguridad_social_periodo, recargo_dominical, recargo_festivo, recargo_extra_diurna, porcentaje_retenido, tolerancia_extra_min'),
    db.from('festivos').select('fecha').gte('fecha', inicio).lte('fecha', fin),
    todas<{ empleado_id: string; proyecto_id: string; fecha: string; tipo: 'entrada' | 'salida'; hora: string; estado: string; proyectos: { nombre: string; hora_salida: string; hora_salida_sabado: string } }>((a, b) =>
      db
        .from('marcaciones')
        .select('empleado_id, proyecto_id, fecha, tipo, hora, estado, proyectos(nombre, hora_salida, hora_salida_sabado)')
        .gte('fecha', inicio)
        .lte('fecha', fin)
        .neq('estado', 'rechazada')
        .order('hora')
        .order('id')
        .range(a, b),
    ),
    consultarAvances(db, inicio, fin, ['reportado', 'medido', 'con_diferencia']),
    avancesAtrasados(db, periodoId, inicio),
    db.from('permisos').select('empleado_id, fecha_inicio, fecha_fin').eq('estado', 'aprobada').eq('tipo', 'dias').eq('remunerado', true).lte('fecha_inicio', fin).gte('fecha_fin', inicio),
    db.from('deducciones_recurrentes').select('empleado_id, concepto, monto').lte('desde', fin).or(`hasta.is.null,hasta.gte.${inicio}`),
    todas<{ id: string; empleado_id: string; tipo: 'adelanto' | 'prestamo' | 'arriendo'; motivo: string; cobrar_desde: string; cuota: number | null }>((a, b) =>
      db.from('prestamos').select('id, empleado_id, tipo, motivo, cobrar_desde, cuota').eq('estado', 'activo').lte('cobrar_desde', fin).order('id').range(a, b),
    ),
    db.from('caspete_cargos').select('id, empleado_id, monto, detalle').eq('periodo_id', periodoId),
    db.from('retenidos_movimientos').select('id, empleado_id, proyecto_id, monto, detalle, proyectos(nombre)').eq('tipo', 'devolucion').eq('periodo_id', periodoId),
    todas<{ clase: 'devengo' | 'deduccion'; total: number; origen: 'auto' | 'manual'; referencia: string | null; nomina_liquidaciones: { empleado_id: string } }>((a, b) =>
      db.from('nomina_lineas').select('clase, total, origen, referencia, nomina_liquidaciones!inner(empleado_id, periodo_id)').eq('nomina_liquidaciones.periodo_id', periodoId).order('id').range(a, b),
    ),
    puntosPorPagar(db, periodoId, fin),
  ]);
  // Quien se retiró antes del periodo pero tiene puntos por pagar también recibe colilla.
  const faltan = [...new Set(puntos.map((p) => p.empleado_id))].filter((id) => !empleadosDelPeriodo.some((e) => e.id === id));
  const empleados = faltan.length
    ? [...empleadosDelPeriodo, ...(revisar(await db.from('empleados').select('id, tipo_pago').in('id', faltan)) as { id: string; tipo_pago: 'dia' | 'destajo' | 'mixto' }[])]
    : empleadosDelPeriodo;

  const agrupar = <T,>(filas: T[], clave: (f: T) => string) => {
    const m = new Map<string, T[]>();
    for (const f of filas) m.set(clave(f), [...(m.get(clave(f)) ?? []), f]);
    return m;
  };
  const contrato = new Map<string, 'obra_labor' | 'prestacion_servicios'>();
  for (const c of [...contratos].sort((x, y) => x.fecha_inicio.localeCompare(y.fecha_inicio))) contrato.set(c.empleado_id, c.tipo);

  // Una jornada por empleado y día con la obra de la entrada.
  const jornadas = new Map<string, EntradaColilla['jornadas']>();
  for (const [clave, marcas] of agrupar(marcaciones, (m) => `${m.empleado_id}|${m.fecha}`)) {
    const [empleado, fecha] = clave.split('|');
    const entrada = marcas.find((m) => m.tipo === 'entrada');
    const salida = marcas.find((m) => m.tipo === 'salida');
    const base = entrada ?? marcas[0];
    const sabado = new Date(`${fecha}T12:00:00Z`).getUTCDay() === 6;
    jornadas.set(empleado, [
      ...(jornadas.get(empleado) ?? []),
      {
        fecha,
        proyecto_id: base.proyecto_id,
        obra: base.proyectos.nombre,
        entrada: entrada ? horaBogota(entrada.hora) : null,
        salida: salida ? horaBogota(salida.hora) : null,
        horaSalidaObra: (sabado ? base.proyectos.hora_salida_sabado : base.proyectos.hora_salida).slice(0, 5),
        enRevision: marcas.some((m) => m.estado === 'en_revision'),
      },
    ]);
  }

  const avances = [...delPeriodo, ...atrasados];
  const avancesPorEmpleado = new Map<string, EntradaColilla['avances']>();
  const sinMedir = new Map<string, number>();
  for (const a of avances) {
    const pa = a.proyecto_actividades;
    for (const p of a.avance_participantes) {
      if (a.estado === 'reportado' || a.cantidad_medida === null) {
        sinMedir.set(p.empleado_id, (sinMedir.get(p.empleado_id) ?? 0) + 1);
        continue;
      }
      avancesPorEmpleado.set(p.empleado_id, [
        ...(avancesPorEmpleado.get(p.empleado_id) ?? []),
        {
          id: a.id,
          fecha: a.fecha,
          proyecto_id: pa.proyecto_id,
          obra: pa.proyectos.nombre,
          actividad: pa.descripcion ? `${pa.actividades.nombre} (${pa.descripcion})` : pa.actividades.nombre,
          unidad: pa.actividades.unidad,
          cantidad_medida: Number(a.cantidad_medida),
          valor_unitario: a.valor_unitario === null ? null : Number(a.valor_unitario),
          porcentaje: Number(p.porcentaje),
        },
      ]);
    }
  }

  const tarifasPor = new Map<string, TarifaNomina[]>();
  for (const t of tarifas) {
    tarifasPor.set(t.empleado_id, [
      ...(tarifasPor.get(t.empleado_id) ?? []),
      {
        vigente_desde: t.vigente_desde,
        diaria: t.diaria === null ? null : Number(t.diaria),
        hora_extra: t.hora_extra === null ? null : Number(t.hora_extra),
        dominical: t.dominical === null ? null : Number(t.dominical),
        festivo: t.festivo === null ? null : Number(t.festivo),
        auxilio_transporte_dia: t.auxilio_transporte_dia === null ? null : Number(t.auxilio_transporte_dia),
      },
    ]);
  }

  // Saldo de cada préstamo sin contar lo que ya descuenta este mismo periodo (se vuelve a calcular).
  const saldos = new Map<string, number>();
  for (let i = 0; i < prestamos.length; i += 100) {
    const filas = revisar(await db.from('prestamos_saldos').select('id, saldo').in('id', prestamos.slice(i, i + 100).map((p) => p.id))) as { id: string; saldo: number }[];
    for (const f of filas) saldos.set(f.id, Number(f.saldo));
  }
  const manuales = new Map<string, { devengado: number; deducciones: number }>();
  for (const l of lineasPeriodo) {
    if (l.referencia?.startsWith('prestamo:')) {
      const id = l.referencia.slice('prestamo:'.length);
      if (saldos.has(id)) saldos.set(id, saldos.get(id)! + Number(l.total));
    }
    if (l.origen !== 'manual') continue;
    const m = manuales.get(l.nomina_liquidaciones.empleado_id) ?? { devengado: 0, deducciones: 0 };
    if (l.clase === 'devengo') m.devengado += Number(l.total);
    else m.deducciones += Number(l.total);
    manuales.set(l.nomina_liquidaciones.empleado_id, m);
  }

  return {
    conColilla: new Set(lineasPeriodo.map((l) => l.nomina_liquidaciones.empleado_id)),
    prestamos: agrupar(
      prestamos.map((p) => ({ ...p, cuota: p.cuota === null ? null : Number(p.cuota), saldo: saldos.get(p.id) ?? 0 })).filter((p) => p.saldo > 0),
      (p) => p.empleado_id,
    ),
    caspete: new Map(
      [...agrupar(revisar(caspete) as { id: string; empleado_id: string; monto: number; detalle: string }[], (c) => c.empleado_id)].map(([k, v]) => [k, v.map((c) => ({ id: c.id, monto: Number(c.monto), detalle: c.detalle }))]),
    ),
    devoluciones: new Map(
      [...agrupar(revisar(devoluciones) as unknown as { id: string; empleado_id: string; proyecto_id: string | null; monto: number; detalle: string | null; proyectos: { nombre: string } | null }[], (d) => d.empleado_id)].map(([k, v]) => [
        k,
        v.map((d) => ({ id: d.id, proyecto_id: d.proyecto_id, obra: d.proyectos?.nombre ?? '', monto: Number(d.monto), detalle: d.detalle })),
      ]),
    ),
    manuales,
    puntos: agrupar(puntos, (p) => p.empleado_id),
    empleados: empleados.map((e) => ({ ...e, tipo_contrato: contrato.get(e.id) ?? null })),
    tarifas: tarifasPor,
    parametros: (revisar(parametros) as ParametrosNomina[]).map((p) => ({
      ...p,
      auxilio_transporte_mes: Number(p.auxilio_transporte_mes),
      seguridad_social_periodo: p.seguridad_social_periodo === null ? null : Number(p.seguridad_social_periodo),
      recargo_dominical: Number(p.recargo_dominical),
      recargo_festivo: Number(p.recargo_festivo),
      recargo_extra_diurna: Number(p.recargo_extra_diurna),
      porcentaje_retenido: Number(p.porcentaje_retenido),
    })),
    festivos: (revisar(festivos) as { fecha: string }[]).map((f) => f.fecha),
    jornadas,
    avances: avancesPorEmpleado,
    sinMedir,
    permisos: agrupar(revisar(permisos) as { empleado_id: string; fecha_inicio: string; fecha_fin: string }[], (p) => p.empleado_id),
    recurrentes: new Map(
      [...agrupar(revisar(recurrentes) as { empleado_id: string; concepto: string; monto: number }[], (r) => r.empleado_id)].map(([k, v]) => [
        k,
        v.map((r) => ({ concepto: r.concepto, monto: Number(r.monto) })),
      ]),
    ),
  };
};

export interface LineaColilla {
  id: string;
  clase: 'devengo' | 'deduccion';
  concepto: string;
  nombre_concepto: string;
  detalle: string;
  unidad: string;
  cantidad: number;
  valor_unitario: number;
  total: number;
  origen: 'auto' | 'manual';
}

export interface LiquidacionFila {
  id: string;
  empleado_id: string;
  empleado: string;
  documento: string;
  tipo_pago: 'dia' | 'destajo' | 'mixto';
  devengado: number;
  deducciones: number;
  neto: number;
  estado: 'borrador' | 'aprobada' | 'cerrada';
  avisos: string[];
  dias: number;
  destajo: number;
}

export const liquidacionesDe = async (periodoId: string): Promise<LiquidacionFila[]> => {
  const db = supabaseAdmin();
  const filas = revisar(
    await db
      .from('nomina_liquidaciones')
      .select('id, empleado_id, tipo_pago, devengado, deducciones, neto, estado, avisos, empleados(nombres, apellidos, documento)')
      .eq('periodo_id', periodoId)
      .limit(1000),
  ) as unknown as (Omit<LiquidacionFila, 'empleado' | 'documento' | 'dias' | 'destajo'> & { empleados: { nombres: string; apellidos: string; documento: string } })[];
  const ids = filas.map((f) => f.id);
  const lineas = ids.length
    ? await todas<{ liquidacion_id: string; concepto: string; cantidad: number; total: number }>((a, b) =>
        db.from('nomina_lineas').select('liquidacion_id, concepto, cantidad, total').in('liquidacion_id', ids).order('id').range(a, b),
      )
    : [];
  return filas
    .map(({ empleados, ...l }) => {
      const propias = lineas.filter((x) => x.liquidacion_id === l.id);
      return {
        ...numeros(l, ['devengado', 'deducciones', 'neto']),
        empleado: `${empleados.nombres} ${empleados.apellidos}`,
        documento: empleados.documento,
        dias: propias.filter((x) => ['basico', 'dominical', 'festivo'].includes(x.concepto)).reduce((t, x) => t + Number(x.cantidad), 0),
        destajo: propias.filter((x) => x.concepto === 'destajo').reduce((t, x) => t + Number(x.total), 0),
      };
    })
    .sort((a, b) => a.empleado.localeCompare(b.empleado, 'es'));
};

export interface Colilla {
  id: string;
  periodo_id: string;
  empleado_id: string;
  empleado: string;
  documento: string;
  cargo: string | null;
  tipo_pago: 'dia' | 'destajo' | 'mixto';
  tipo_contrato: 'obra_labor' | 'prestacion_servicios' | null;
  devengado: number;
  deducciones: number;
  neto: number;
  estado: 'borrador' | 'aprobada' | 'cerrada';
  avisos: string[];
  lineas: LineaColilla[];
}

export const obtenerColilla = async (id: string): Promise<Colilla | null> => {
  const db = supabaseAdmin();
  const l = revisar(
    await db
      .from('nomina_liquidaciones')
      .select('id, periodo_id, empleado_id, tipo_pago, tipo_contrato, devengado, deducciones, neto, estado, avisos, empleados(nombres, apellidos, documento, cargo)')
      .eq('id', id)
      .maybeSingle(),
  ) as unknown as (Omit<Colilla, 'empleado' | 'documento' | 'cargo' | 'lineas'> & { empleados: { nombres: string; apellidos: string; documento: string; cargo: string | null } }) | null;
  if (!l) return null;
  const lineas = revisar(
    await db.from('nomina_lineas').select('id, clase, concepto, detalle, unidad, cantidad, valor_unitario, total, origen, nomina_conceptos(nombre, orden)').eq('liquidacion_id', id),
  ) as unknown as (Omit<LineaColilla, 'nombre_concepto'> & { nomina_conceptos: { nombre: string; orden: number } })[];
  const { empleados, ...resto } = l;
  return {
    ...numeros(resto, ['devengado', 'deducciones', 'neto']),
    empleado: `${empleados.nombres} ${empleados.apellidos}`,
    documento: empleados.documento,
    cargo: empleados.cargo,
    lineas: lineas
      .sort((a, b) => a.nomina_conceptos.orden - b.nomina_conceptos.orden || a.detalle.localeCompare(b.detalle, 'es'))
      .map(({ nomina_conceptos, ...x }) => ({ ...x, nombre_concepto: nomina_conceptos.nombre, cantidad: Number(x.cantidad), valor_unitario: Number(x.valor_unitario), total: Number(x.total) })),
  };
};

export const agregarLineaManual = (liq: string, l: { clase: 'devengo' | 'deduccion'; concepto: string; detalle: string; unidad: string; cantidad: number; valor: number }, adminId: string) =>
  rpc('agregar_linea_manual', { p_liquidacion: liq, p_clase: l.clase, p_concepto: l.concepto, p_detalle: l.detalle, p_unidad: l.unidad, p_cantidad: l.cantidad, p_valor: l.valor, p_admin: adminId });
export const borrarLineaManual = (linea: string) => rpc('borrar_linea_manual', { p_linea: linea });
export const aprobarLiquidacion = (liq: string, adminId: string) => rpc('aprobar_liquidacion', { p_liquidacion: liq, p_admin: adminId });
export const desaprobarLiquidacion = (liq: string) => rpc('desaprobar_liquidacion', { p_liquidacion: liq });

export const conceptosManuales = async (): Promise<{ codigo: string; nombre: string; clase: 'devengo' | 'deduccion' }[]> =>
  revisar(await supabaseAdmin().from('nomina_conceptos').select('codigo, nombre, clase').order('orden')) as { codigo: string; nombre: string; clase: 'devengo' | 'deduccion' }[];

// Paralelo con el Excel.
export const paraleloDe = async (periodoId: string): Promise<Map<string, { neto_excel: number; nota: string | null; empleado: string }>> =>
  new Map(
    (
      revisar(await supabaseAdmin().from('nomina_paralelo').select('empleado_id, neto_excel, nota, empleados(nombres, apellidos)').eq('periodo_id', periodoId)) as unknown as {
        empleado_id: string;
        neto_excel: number;
        nota: string | null;
        empleados: { nombres: string; apellidos: string };
      }[]
    ).map((p) => [p.empleado_id, { neto_excel: Number(p.neto_excel), nota: p.nota, empleado: `${p.empleados.nombres} ${p.empleados.apellidos}` }]),
  );

/** Empleados por cédula (para el paralelo: también quien no tiene colilla en la plataforma). */
export const empleadosPorDocumento = async (documentos: string[]): Promise<Map<string, string>> => {
  const m = new Map<string, string>();
  for (let i = 0; i < documentos.length; i += 100) {
    const filas = revisar(await supabaseAdmin().from('empleados').select('id, documento').in('documento', documentos.slice(i, i + 100))) as { id: string; documento: string }[];
    for (const f of filas) m.set(f.documento, f.id);
  }
  return m;
};

export const guardarParalelo = async (periodoId: string, filas: { empleado_id: string; neto_excel: number }[]): Promise<void> => {
  if (!filas.length) return;
  revisar(
    await supabaseAdmin()
      .from('nomina_paralelo')
      .upsert(filas.map((f) => ({ periodo_id: periodoId, ...f, actualizado_en: new Date().toISOString() }))),
  );
};

// Parámetros.
export interface ParametroFila extends ParametrosNomina {
  id: string;
  smmlv: number;
  confirmado: boolean;
  nota: string | null;
}

export const listarParametros = async (): Promise<ParametroFila[]> =>
  (revisar(await supabaseAdmin().from('parametros_nomina').select('*').order('vigente_desde', { ascending: false })) as ParametroFila[]).map((p) =>
    numeros(p, ['smmlv', 'auxilio_transporte_mes', 'recargo_dominical', 'recargo_festivo', 'recargo_extra_diurna', 'porcentaje_retenido']),
  );

export const guardarParametro = async (p: Omit<ParametroFila, 'id' | 'nota'> & { nota: string | null }): Promise<void> => {
  revisar(await supabaseAdmin().from('parametros_nomina').upsert(p, { onConflict: 'vigente_desde' }));
};

// Cierre y salidas (V2c).
export const cerrarPeriodo = (id: string, adminId: string) => rpc('cerrar_periodo', { p_periodo: id, p_admin: adminId }) as Promise<{ data?: number; error?: string }>;
export const marcarPagado = (id: string) => rpc('marcar_pagado', { p_periodo: id });

type LiqSalida = {
  id: string;
  estado: 'borrador' | 'aprobada' | 'cerrada';
  tipo_pago: 'dia' | 'destajo' | 'mixto';
  devengado: number;
  deducciones: number;
  neto: number;
  empleado_id: string;
  pago_banco: 'bancolombia' | 'nequi' | 'otro' | null;
  pago_tipo_cuenta: 'ahorros' | 'corriente' | 'deposito' | null;
  pago_numero: string | null;
  empleados: { nombres: string; apellidos: string; documento: string; cargo: string | null; cuentas_pago: { banco: 'bancolombia' | 'nequi' | 'otro'; tipo_cuenta: 'ahorros' | 'corriente' | 'deposito'; numero: string } | null };
};

/**
 * Colillas del periodo con sus líneas, listas para el PDF o los archivos de pago. Una
 * colilla cerrada usa la cuenta guardada al cerrar; las demás, la cuenta actual.
 */
export const colillasDelPeriodo = async (periodoId: string, liquidacionId?: string) => {
  const db = supabaseAdmin();
  let q = db
    .from('nomina_liquidaciones')
    .select('id, estado, tipo_pago, devengado, deducciones, neto, empleado_id, pago_banco, pago_tipo_cuenta, pago_numero, empleados(nombres, apellidos, documento, cargo, cuentas_pago(banco, tipo_cuenta, numero))')
    .eq('periodo_id', periodoId)
    .limit(1000);
  if (liquidacionId) q = q.eq('id', liquidacionId);
  const filas = revisar(await q) as unknown as LiqSalida[];
  const ids = filas.map((f) => f.id);
  const lineas = ids.length
    ? await todas<{ liquidacion_id: string; clase: 'devengo' | 'deduccion'; detalle: string; unidad: string; cantidad: number; valor_unitario: number; total: number; nomina_conceptos: { nombre: string; orden: number } }>((a, b) =>
        db.from('nomina_lineas').select('liquidacion_id, clase, detalle, unidad, cantidad, valor_unitario, total, nomina_conceptos(nombre, orden)').in('liquidacion_id', ids).order('id').range(a, b),
      )
    : [];
  return filas
    .map((f) => {
      const cuenta = f.estado === 'cerrada' ? (f.pago_banco ? { banco: f.pago_banco, tipo_cuenta: f.pago_tipo_cuenta, numero: f.pago_numero } : null) : f.empleados.cuentas_pago;
      return {
        id: f.id,
        estado: f.estado,
        tipo_pago: f.tipo_pago,
        empleado: { nombre: `${f.empleados.nombres} ${f.empleados.apellidos}`, documento: f.empleados.documento, cargo: f.empleados.cargo },
        cuenta,
        devengado: Number(f.devengado),
        deducciones: Number(f.deducciones),
        neto: Number(f.neto),
        lineas: lineas
          .filter((l) => l.liquidacion_id === f.id)
          .sort((a, b) => a.nomina_conceptos.orden - b.nomina_conceptos.orden || a.detalle.localeCompare(b.detalle, 'es'))
          .map((l) => ({ clase: l.clase, concepto: l.nomina_conceptos.nombre, detalle: l.detalle, unidad: l.unidad, cantidad: Number(l.cantidad), valor_unitario: Number(l.valor_unitario), total: Number(l.total) })),
      };
    })
    .sort((a, b) => a.empleado.nombre.localeCompare(b.empleado.nombre, 'es'));
};

/** PDF con las colillas del periodo (o solo una con `liquidacionId`); null si no hay. */
export const pdfDelPeriodo = async (periodo: PeriodoNomina, liquidacionId?: string): Promise<{ pdf: Uint8Array; documento: string } | null> => {
  const colillas = await colillasDelPeriodo(periodo.id, liquidacionId);
  if (!colillas.length) return null;
  const pdf = await pdfColillas(
    colillas.map((c) => ({
      periodo: { inicio: periodo.inicio, fin: periodo.fin },
      empleado: c.empleado,
      tipoPago: ETIQUETAS[c.tipo_pago],
      cuenta: c.cuenta?.numero ? `${ETIQUETAS[c.cuenta.banco]} ${enmascarar(c.cuenta.numero)}` : null,
      lineas: c.lineas,
      devengado: c.devengado,
      deducciones: c.deducciones,
      neto: c.neto,
      referencia: c.id.slice(0, 8),
      previa: c.estado !== 'cerrada',
    })),
  );
  return { pdf, documento: colillas[0].empleado.documento };
};

export interface CostoObra {
  proyecto_id: string | null;
  obra: string;
  /** Por periodo (id): mano de obra por días y por destajo. */
  periodos: Record<string, { dia: number; destajo: number; otros: number }>;
}

/** Mano de obra por obra de los últimos periodos. Lo que no tiene obra (auxilio, permisos, manuales) va en "Sin obra". */
export const costosPorObra = async (limite = 6): Promise<{ periodos: PeriodoNomina[]; obras: CostoObra[] }> => {
  const db = supabaseAdmin();
  const periodos = (await listarPeriodos()).slice(0, limite);
  if (!periodos.length) return { periodos, obras: [] };
  const lineas = await todas<{ proyecto_id: string | null; concepto: string; total: number; nomina_liquidaciones: { periodo_id: string }; proyectos: { nombre: string } | null }>((a, b) =>
    db
      .from('nomina_lineas')
      .select('proyecto_id, concepto, total, nomina_liquidaciones!inner(periodo_id), proyectos(nombre)')
      .eq('clase', 'devengo')
      .in('nomina_liquidaciones.periodo_id', periodos.map((p) => p.id))
      .order('id')
      .range(a, b),
  );
  const obras = new Map<string, CostoObra>();
  for (const l of lineas) {
    const clave = l.proyecto_id ?? '';
    const obra = obras.get(clave) ?? { proyecto_id: l.proyecto_id, obra: l.proyectos?.nombre ?? 'Sin obra', periodos: {} };
    const p = (obra.periodos[l.nomina_liquidaciones.periodo_id] ??= { dia: 0, destajo: 0, otros: 0 });
    const tipo = ['basico', 'dominical', 'festivo'].includes(l.concepto) ? 'dia' : l.concepto === 'destajo' ? 'destajo' : 'otros';
    p[tipo] += Number(l.total);
    obras.set(clave, obra);
  }
  return { periodos, obras: [...obras.values()].sort((a, b) => (a.proyecto_id === null ? 1 : b.proyecto_id === null ? -1 : a.obra.localeCompare(b.obra, 'es'))) };
};
