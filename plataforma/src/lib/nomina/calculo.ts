/**
 * Motor de la colilla: qué se le paga y qué se le descuenta a un empleado en una
 * catorcena, a partir de lo que registra la plataforma. Puro (sin base ni reloj)
 * para probar cada caso. Reglas en docs/superpowers/plans/2026-12-14-plataforma-v2-nomina.md §3.
 */
import { formatoCOP } from '@/lib/dinero';
import { formatoFecha } from '@/lib/fechas';

export interface TarifaNomina {
  vigente_desde: string;
  diaria: number | null;
  hora_extra: number | null;
  dominical: number | null;
  festivo: number | null;
  auxilio_transporte_dia: number | null;
}

export interface ParametrosNomina {
  vigente_desde: string;
  auxilio_transporte_mes: number;
  seguridad_social_periodo: number | null;
  recargo_dominical: number;
  recargo_festivo: number;
  recargo_extra_diurna: number;
  porcentaje_retenido: number;
  tolerancia_extra_min: number;
}

export interface EntradaColilla {
  periodo: { inicio: string; fin: string };
  empleado: { tipo_pago: 'dia' | 'destajo' | 'mixto'; tipo_contrato: 'obra_labor' | 'prestacion_servicios' | null };
  tarifas: TarifaNomina[];
  parametros: ParametrosNomina[];
  festivos: string[];
  /** Una por día con marcaciones (no rechazadas). Horas 'HH:MM' de Bogotá. */
  jornadas: { fecha: string; proyecto_id: string; obra: string; entrada: string | null; salida: string | null; horaSalidaObra: string; enRevision: boolean }[];
  /** Avances medidos del periodo en los que participó, con su porcentaje. */
  avances: { id: string; fecha: string; proyecto_id: string; obra: string; actividad: string; unidad: string; cantidad_medida: number; valor_unitario: number | null; porcentaje: number }[];
  permisosRemunerados: { fecha_inicio: string; fecha_fin: string }[];
  /** Descuentos fijos vigentes de la persona (seguridad social propia, arriendo…). */
  recurrentes: { concepto: string; monto: number }[];
  /** Préstamos activos que ya se cobran; saldo sin lo descontado en este mismo periodo. Cuota vacía = todo el saldo. */
  prestamos: { id: string; tipo: 'adelanto' | 'prestamo' | 'arriendo'; motivo: string; cobrar_desde: string; saldo: number; cuota: number | null }[];
  caspete: { id: string; monto: number; detalle: string }[];
  /** Devoluciones de retenido programadas en este periodo. */
  devoluciones: { id: string; proyecto_id: string | null; obra: string; monto: number; detalle: string | null }[];
  /** Puntos por pagar: canjes aprobados (bono) y liquidación al retiro, aún sin pagar en otra nómina. */
  puntos: { referencia: string; concepto: 'bono_puntos' | 'liquidacion_puntos'; puntos: number; monto: number }[];
  /** Totales de las líneas manuales de la colilla (cuentan para el tope de los préstamos). */
  manuales: { devengado: number; deducciones: number };
}

export interface LineaNomina {
  clase: 'devengo' | 'deduccion';
  concepto: string;
  proyecto_id: string | null;
  detalle: string;
  unidad: string;
  cantidad: number;
  valor_unitario: number;
  referencia?: string;
}

const vigente = <T extends { vigente_desde: string }>(lista: T[], fecha: string): T | undefined =>
  lista.filter((x) => x.vigente_desde <= fecha).sort((a, b) => b.vigente_desde.localeCompare(a.vigente_desde))[0];

const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const diaSemana = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay();
const fechasEntre = (desde: string, hasta: string) => {
  const r: string[] = [];
  for (let t = Date.parse(`${desde}T12:00:00Z`); t <= Date.parse(`${hasta}T12:00:00Z`); t += 86_400_000) r.push(new Date(t).toISOString().slice(0, 10));
  return r;
};
const NOMBRE_PRESTAMO = { adelanto: 'Adelanto', prestamo: 'Préstamo', arriendo: 'Arriendo' } as const;
const total = (l: LineaNomina) => Math.round(l.cantidad * l.valor_unitario);

/** Agrupa días iguales (misma obra, concepto y valor) en una sola línea. */
const agrupar = (dias: { concepto: string; proyecto_id: string | null; obra: string; valor: number; detalle: string; unidad: string }[]): LineaNomina[] => {
  const grupos = new Map<string, LineaNomina>();
  for (const d of dias) {
    const k = `${d.concepto}|${d.proyecto_id}|${d.valor}`;
    const g = grupos.get(k);
    if (g) g.cantidad += 1;
    else grupos.set(k, { clase: 'devengo', concepto: d.concepto, proyecto_id: d.proyecto_id, detalle: d.detalle, unidad: d.unidad, cantidad: 1, valor_unitario: d.valor });
  }
  return [...grupos.values()];
};

export const calcularColilla = (e: EntradaColilla): { lineas: LineaNomina[]; avisos: string[] } => {
  const avisos: string[] = [];
  const festivos = new Set(e.festivos);
  const porDia = e.empleado.tipo_pago !== 'destajo';
  const porDestajo = e.empleado.tipo_pago !== 'dia';
  const parametro = vigente(e.parametros, e.periodo.fin);

  // Días trabajados.
  const pagados: { concepto: string; proyecto_id: string | null; obra: string; valor: number; detalle: string; unidad: string; fecha: string }[] = [];
  const enRevision = e.jornadas.filter((j) => j.enRevision).map((j) => j.fecha).sort();
  if (porDia && enRevision.length) {
    avisos.push(
      `${enRevision.length} ${enRevision.length === 1 ? 'día' : 'días'} con marcaciones en revisión no se paga${enRevision.length === 1 ? '' : 'n'} hasta que las apruebes (${enRevision.map(formatoFecha).join(', ')}).`,
    );
  }
  if (porDia) {
    for (const j of e.jornadas.filter((x) => !x.entrada && !x.enRevision)) {
      avisos.push(`Marcó salida sin entrada válida el ${formatoFecha(j.fecha)}: ese día no se pagó. Revisa sus marcaciones.`);
    }
    for (const j of [...e.jornadas].filter((x) => x.entrada && !x.enRevision).sort((a, b) => a.fecha.localeCompare(b.fecha))) {
      const tarifa = vigente(e.tarifas, j.fecha);
      if (!tarifa?.diaria) {
        avisos.push(`Sin tarifa diaria vigente el ${formatoFecha(j.fecha)}: ese día no se liquidó. Agrega la tarifa en su ficha.`);
        continue;
      }
      const p = vigente(e.parametros, j.fecha) ?? parametro;
      const domingo = diaSemana(j.fecha) === 0;
      if (domingo) {
        pagados.push({ fecha: j.fecha, concepto: 'dominical', proyecto_id: j.proyecto_id, obra: j.obra, unidad: 'DIA', detalle: `Domingos trabajados · ${j.obra}`, valor: tarifa.dominical ?? Math.round(tarifa.diaria * (1 + (p?.recargo_dominical ?? 0))) });
      } else if (festivos.has(j.fecha)) {
        pagados.push({ fecha: j.fecha, concepto: 'festivo', proyecto_id: j.proyecto_id, obra: j.obra, unidad: 'DIA', detalle: `Festivos trabajados · ${j.obra}`, valor: tarifa.festivo ?? Math.round(tarifa.diaria * (1 + (p?.recargo_festivo ?? 0))) });
      } else {
        pagados.push({ fecha: j.fecha, concepto: 'basico', proyecto_id: j.proyecto_id, obra: j.obra, unidad: 'DIA', detalle: `Días trabajados · ${j.obra}`, valor: tarifa.diaria });
      }
      if (!j.salida) avisos.push(`Sin salida marcada el ${formatoFecha(j.fecha)}: se pagó el día; revisa.`);
      else if (p && minutos(j.salida) > minutos(j.horaSalidaObra) + p.tolerancia_extra_min) {
        avisos.push(`Posibles horas extra el ${formatoFecha(j.fecha)}: salió a las ${j.salida} (salida de la obra ${j.horaSalidaObra}). Si aplican, agrégalas como línea.`);
      }
    }
  }
  const orden = ['basico', 'dominical', 'festivo'];
  const lineas: LineaNomina[] = orden.flatMap((c) => agrupar(pagados.filter((d) => d.concepto === c)));

  // Permisos remunerados: días laborales cubiertos sin jornada pagada.
  if (porDia) {
    // Un día con cualquier marcación no lo cubre el permiso (se paga o se revisa como jornada).
    const conJornada = new Set(e.jornadas.map((j) => j.fecha));
    const permiso = e.permisosRemunerados
      .flatMap((p) => fechasEntre(p.fecha_inicio > e.periodo.inicio ? p.fecha_inicio : e.periodo.inicio, p.fecha_fin < e.periodo.fin ? p.fecha_fin : e.periodo.fin))
      .filter((f, i, a) => a.indexOf(f) === i && diaSemana(f) !== 0 && !festivos.has(f) && !conJornada.has(f))
      .flatMap((f) => {
        const diaria = vigente(e.tarifas, f)?.diaria;
        if (!diaria) avisos.push(`Permiso remunerado el ${formatoFecha(f)} sin tarifa diaria vigente: no se liquidó.`);
        return diaria ? [{ concepto: 'permiso_remunerado', proyecto_id: null, obra: '', unidad: 'DIA', detalle: 'Permiso remunerado', valor: diaria }] : [];
      });
    lineas.push(...agrupar(permiso));
  }

  // Auxilio de transporte por día trabajado (contrato de obra o labor).
  if (porDia && pagados.length && !e.empleado.tipo_contrato) avisos.push('Sin contrato vigente en el periodo: no se le pagó auxilio de transporte. Revisa su ficha.');
  if (porDia && e.empleado.tipo_contrato === 'obra_labor' && pagados.length) {
    lineas.push(
      ...agrupar(
        pagados.map((d) => {
          const t = vigente(e.tarifas, d.fecha);
          const p = vigente(e.parametros, d.fecha) ?? parametro;
          return { concepto: 'auxilio_transporte', proyecto_id: null, obra: '', unidad: 'DIA', detalle: 'Auxilio de transporte', valor: t?.auxilio_transporte_dia ?? Math.round((p?.auxilio_transporte_mes ?? 0) / 30) };
        }),
      ).filter((l) => l.valor_unitario > 0),
    );
  }

  // Destajo: cada avance medido por la parte de la persona, y el retenido por obra.
  if (porDestajo) {
    const destajo: LineaNomina[] = [];
    for (const a of [...e.avances].sort((x, y) => x.fecha.localeCompare(y.fecha))) {
      if (a.valor_unitario === null) {
        avisos.push(`El avance de ${a.actividad} del ${formatoFecha(a.fecha)} no tiene valor unitario: no se liquidó.`);
        continue;
      }
      destajo.push({
        clase: 'devengo',
        concepto: 'destajo',
        proyecto_id: a.proyecto_id,
        detalle: `${a.actividad} · ${a.obra} · ${formatoFecha(a.fecha)}${a.porcentaje < 100 ? ` (${a.porcentaje} %)` : ''}`,
        unidad: a.unidad,
        cantidad: Math.round(a.cantidad_medida * a.porcentaje * 10) / 1000,
        valor_unitario: a.valor_unitario,
        referencia: `avance:${a.id}`,
      });
    }
    lineas.push(...destajo);
    if (destajo.length && parametro && parametro.porcentaje_retenido > 0) {
      const porObra = new Map<string, number>();
      for (const l of destajo) porObra.set(l.proyecto_id ?? '', (porObra.get(l.proyecto_id ?? '') ?? 0) + total(l));
      for (const [proyecto, base] of porObra) {
        const obra = e.avances.find((a) => a.proyecto_id === proyecto)?.obra ?? '';
        lineas.push({
          clase: 'deduccion',
          concepto: 'retenido',
          proyecto_id: proyecto || null,
          detalle: `Retenido ${Math.round(parametro.porcentaje_retenido * 100)} % · ${obra}`,
          unidad: 'UND',
          cantidad: 1,
          valor_unitario: Math.round(base * parametro.porcentaje_retenido),
        });
      }
    }
    if (e.empleado.tipo_pago === 'mixto' && destajo.length && pagados.length) {
      avisos.push('Pago mixto: revisa que los días pagados a destajo no se paguen también como básico.');
    }
  }

  // Devolución del retenido: devengo, pero no es trabajo (no cobra seguridad social).
  for (const d of e.devoluciones) {
    lineas.push({
      clase: 'devengo',
      concepto: 'devolucion_retenido',
      proyecto_id: d.proyecto_id,
      detalle: `Devolución de retenido${d.obra ? ` · ${d.obra}` : ''}${d.detalle ? ` · ${d.detalle}` : ''}`,
      unidad: 'UND',
      cantidad: 1,
      valor_unitario: d.monto,
      referencia: `retenido:${d.id}`,
    });
  }

  // Puntos: bono por canje y liquidación al retiro. Tampoco son trabajo.
  for (const p of e.puntos) {
    lineas.push({
      clase: 'devengo',
      concepto: p.concepto,
      proyecto_id: null,
      detalle: `${p.concepto === 'bono_puntos' ? 'Canje de puntos' : 'Liquidación de puntos por retiro'} · ${p.puntos.toLocaleString('es-CO')} puntos`,
      unidad: 'UND',
      cantidad: 1,
      valor_unitario: p.monto,
      referencia: p.referencia,
    });
  }

  // Descuentos fijos: solo si hubo trabajo que pagar.
  const suma = (clase: LineaNomina['clase']) => lineas.filter((l) => l.clase === clase).reduce((t, l) => t + total(l), 0);
  const NO_LABORAL = ['devolucion_retenido', 'bono_puntos', 'liquidacion_puntos'];
  const laboral = lineas.filter((l) => l.clase === 'devengo' && !NO_LABORAL.includes(l.concepto)).reduce((t, l) => t + total(l), 0);
  if (laboral > 0) {
    const propia = e.recurrentes.find((r) => r.concepto === 'seguridad_social');
    const seguridad = propia ? propia.monto : parametro?.seguridad_social_periodo ?? null;
    if (seguridad) lineas.push({ clase: 'deduccion', concepto: 'seguridad_social', proyecto_id: null, detalle: 'Seguridad social', unidad: 'UND', cantidad: 1, valor_unitario: seguridad });
    for (const r of e.recurrentes.filter((x) => x.concepto !== 'seguridad_social' && x.monto > 0)) {
      lineas.push({ clase: 'deduccion', concepto: r.concepto, proyecto_id: null, detalle: r.concepto === 'arriendo' ? 'Arriendo' : 'Descuento fijo', unidad: 'UND', cantidad: 1, valor_unitario: r.monto });
    }
  }

  // Caspete y préstamos: solo si hay de dónde descontar.
  const devengado = suma('devengo') + e.manuales.devengado;
  if (devengado > 0) {
    for (const c of e.caspete) lineas.push({ clase: 'deduccion', concepto: 'caspete', proyecto_id: null, detalle: c.detalle, unidad: 'UND', cantidad: 1, valor_unitario: c.monto, referencia: `caspete:${c.id}` });
  } else if (e.caspete.length) {
    avisos.push('Tiene caspete cargado pero no hay pago en este periodo: no se descontó. Cárgalo en el siguiente.');
  }

  // Préstamos del más antiguo al más nuevo, hasta donde alcance el neto; lo demás queda de saldo.
  let disponible = devengado - suma('deduccion') - e.manuales.deducciones;
  for (const p of [...e.prestamos].sort((a, b) => a.cobrar_desde.localeCompare(b.cobrar_desde) || a.id.localeCompare(b.id))) {
    const pedido = Math.min(p.cuota ?? p.saldo, p.saldo);
    if (pedido <= 0) continue;
    const descuento = Math.max(0, Math.min(pedido, disponible));
    const nombre = NOMBRE_PRESTAMO[p.tipo];
    if (descuento > 0) {
      lineas.push({
        clase: 'deduccion',
        concepto: p.tipo === 'arriendo' ? 'arriendo' : 'prestamo',
        proyecto_id: null,
        detalle: `${nombre} · ${p.motivo} · resta ${formatoCOP(p.saldo - descuento)}`,
        unidad: 'UND',
        cantidad: 1,
        valor_unitario: descuento,
        referencia: `prestamo:${p.id}`,
      });
      disponible -= descuento;
    }
    if (descuento < pedido) {
      avisos.push(
        descuento > 0
          ? `${nombre} "${p.motivo}": se descontaron ${formatoCOP(descuento)} de ${formatoCOP(pedido)} porque no alcanza el neto; el resto queda para el siguiente periodo.`
          : `${nombre} "${p.motivo}": no se descontó porque no alcanza el neto; ${formatoCOP(p.saldo)} quedan para el siguiente periodo.`,
      );
    }
  }

  if (suma('deduccion') + e.manuales.deducciones > devengado) avisos.push('El neto queda negativo: revisa los descuentos.');
  return { lineas, avisos };
};
