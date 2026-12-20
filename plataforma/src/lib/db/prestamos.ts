import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import { revisar } from '@/lib/db/empleados';
import { rpc, todas } from '@/lib/db/nomina';

/** Préstamos, adelantos y arriendos: cuentas por cobrar con saldo que la nómina descuenta sola. */

export type TipoPrestamo = 'adelanto' | 'prestamo' | 'arriendo';
export type EstadoPrestamo = 'solicitado' | 'activo' | 'rechazado' | 'cancelado' | 'anulado';

export interface PrestamoFila {
  id: string;
  empleado_id: string;
  empleado: string;
  tipo: TipoPrestamo;
  monto: number;
  cuota: number | null;
  cobrar_desde: string;
  motivo: string;
  origen: 'admin' | 'somos' | 'saldo_inicial';
  estado: EstadoPrestamo;
  comentario_admin: string | null;
  creado_en: string;
  descontado: number;
  abonado: number;
  saldo: number;
}

const COLS = 'id, empleado_id, tipo, monto, cuota, cobrar_desde, motivo, origen, estado, comentario_admin, creado_en, empleados(nombres, apellidos)';
type Fila = Omit<PrestamoFila, 'empleado' | 'descontado' | 'abonado' | 'saldo'> & { empleados: { nombres: string; apellidos: string } };

const conSaldos = async (filas: Fila[]): Promise<PrestamoFila[]> => {
  const saldos = new Map<string, { descontado: number; abonado: number; saldo: number }>();
  for (let i = 0; i < filas.length; i += 100) {
    const s = revisar(await supabaseAdmin().from('prestamos_saldos').select('id, descontado, abonado, saldo').in('id', filas.slice(i, i + 100).map((f) => f.id))) as {
      id: string;
      descontado: number;
      abonado: number;
      saldo: number;
    }[];
    for (const x of s) saldos.set(x.id, { descontado: Number(x.descontado), abonado: Number(x.abonado), saldo: Number(x.saldo) });
  }
  return filas.map(({ empleados, ...p }) => ({
    ...p,
    monto: Number(p.monto),
    cuota: p.cuota === null ? null : Number(p.cuota),
    empleado: `${empleados.nombres} ${empleados.apellidos}`,
    ...(saldos.get(p.id) ?? { descontado: 0, abonado: 0, saldo: Number(p.monto) }),
  }));
};

export const listarPrestamos = async (filtro: { empleadoId?: string; estados?: EstadoPrestamo[] } = {}): Promise<PrestamoFila[]> => {
  const filas = await todas<Fila>((a, b) => {
    let q = supabaseAdmin().from('prestamos').select(COLS).order('cobrar_desde', { ascending: false }).order('id');
    if (filtro.empleadoId) q = q.eq('empleado_id', filtro.empleadoId);
    if (filtro.estados) q = q.in('estado', filtro.estados);
    return q.range(a, b);
  });
  return conSaldos(filas);
};

export interface MovimientoPrestamo {
  fecha: string;
  concepto: string;
  monto: number;
  /** Colilla donde se descontó (con su periodo) o abono aparte. */
  periodo?: { id: string; inicio: string; fin: string; liquidacion: string; estado: string };
  motivo?: string;
}

export const obtenerPrestamo = async (id: string): Promise<{ prestamo: PrestamoFila; movimientos: MovimientoPrestamo[] } | null> => {
  const db = supabaseAdmin();
  const fila = revisar(await db.from('prestamos').select(COLS).eq('id', id).maybeSingle()) as unknown as Fila | null;
  if (!fila) return null;
  const [prestamo] = await conSaldos([fila]);
  const [lineas, abonos] = await Promise.all([
    db.from('nomina_lineas').select('total, nomina_liquidaciones!inner(id, estado, nomina_periodos!inner(id, inicio, fin))').eq('referencia', `prestamo:${id}`),
    db.from('prestamo_abonos').select('tipo, monto, fecha, motivo').eq('prestamo_id', id),
  ]);
  const movimientos: MovimientoPrestamo[] = [
    ...(revisar(lineas) as unknown as { total: number; nomina_liquidaciones: { id: string; estado: string; nomina_periodos: { id: string; inicio: string; fin: string } } }[]).map((l) => ({
      fecha: l.nomina_liquidaciones.nomina_periodos.fin,
      concepto: 'Descuento en nómina',
      monto: Number(l.total),
      periodo: { ...l.nomina_liquidaciones.nomina_periodos, liquidacion: l.nomina_liquidaciones.id, estado: l.nomina_liquidaciones.estado },
    })),
    ...(revisar(abonos) as { tipo: 'pago' | 'condonacion'; monto: number; fecha: string; motivo: string }[]).map((a) => ({
      fecha: a.fecha,
      concepto: a.tipo === 'pago' ? 'Pago aparte' : 'Condonación',
      monto: Number(a.monto),
      motivo: a.motivo,
    })),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));
  return { prestamo, movimientos };
};

export interface NuevoPrestamo {
  empleado_id: string;
  tipo: TipoPrestamo;
  monto: number;
  cuota: number | null;
  cobrar_desde: string;
  motivo: string;
}

export const crearPrestamos = async (filas: NuevoPrestamo[], adminId: string, origen: 'admin' | 'saldo_inicial' = 'admin'): Promise<string[]> =>
  (revisar(await supabaseAdmin().from('prestamos').insert(filas.map((f) => ({ ...f, origen, creado_por: adminId }))).select('id')) as { id: string }[]).map((f) => f.id);

/** Cuota vacía = se cobra todo el saldo. Devuelve el empleado si cambió. */
export const cambiarCuota = async (id: string, cuota: number | null): Promise<string | null> =>
  (revisar(await supabaseAdmin().from('prestamos').update({ cuota }).eq('id', id).eq('estado', 'activo').select('empleado_id').maybeSingle()) as { empleado_id: string } | null)?.empleado_id ?? null;

export const abonarPrestamo = (id: string, a: { tipo: 'pago' | 'condonacion'; monto: number; fecha: string; motivo: string }, adminId: string) =>
  rpc('abonar_prestamo', { p_prestamo: id, p_tipo: a.tipo, p_monto: a.monto, p_fecha: a.fecha, p_motivo: a.motivo, p_admin: adminId });

export const anularPrestamo = (id: string, motivo: string, adminId: string) => rpc('anular_prestamo', { p_prestamo: id, p_motivo: motivo, p_admin: adminId });

// Adelantos desde Somos.
export interface ReglasAdelantos {
  habilitados: boolean;
  /** Monto máximo por solicitud; null = sin tope. */
  maximo: number | null;
  /** Cuántos adelantos puede tener a la vez (en revisión o con saldo). */
  max_activos: number;
  /** Tope en % del salario base de la catorcena (tarifa diaria × días); null = sin tope por %. */
  porcentaje: number | null;
  /** Días laborales de una catorcena para el salario base. */
  dias_catorcena: number;
}

export const leerReglasAdelantos = async (): Promise<ReglasAdelantos> => {
  const fila = revisar(await supabaseAdmin().from('parametros').select('valor').eq('clave', 'adelantos').maybeSingle()) as { valor: Partial<ReglasAdelantos> | null } | null;
  const v = fila?.valor ?? {};
  return {
    habilitados: v.habilitados !== false,
    maximo: typeof v.maximo === 'number' ? v.maximo : null,
    max_activos: typeof v.max_activos === 'number' ? v.max_activos : 1,
    porcentaje: 'porcentaje' in v ? (typeof v.porcentaje === 'number' ? v.porcentaje : null) : 18,
    dias_catorcena: typeof v.dias_catorcena === 'number' ? v.dias_catorcena : 12,
  };
};

export const guardarReglasAdelantos = async (r: ReglasAdelantos): Promise<void> => {
  revisar(await supabaseAdmin().from('parametros').upsert({ clave: 'adelantos', valor: r, actualizado_en: new Date().toISOString() }));
};

export const pedirAdelanto = (empleadoId: string, monto: number, motivo: string, hoy: string) =>
  rpc('pedir_adelanto', { p_empleado: empleadoId, p_monto: monto, p_motivo: motivo, p_hoy: hoy }) as Promise<{ data?: string; error?: string }>;

export const resolverAdelanto = (id: string, aprobar: boolean, comentario: string, hoy: string, adminId: string) =>
  rpc('resolver_adelanto', { p_prestamo: id, p_aprobar: aprobar, p_comentario: comentario, p_hoy: hoy, p_admin: adminId });

export const cancelarAdelanto = (id: string, empleadoId: string) => rpc('cancelar_adelanto', { p_prestamo: id, p_empleado: empleadoId });

export const empleadoDePrestamo = async (id: string): Promise<string | null> =>
  (revisar(await supabaseAdmin().from('prestamos').select('empleado_id').eq('id', id).maybeSingle()) as { empleado_id: string } | null)?.empleado_id ?? null;

export interface CupoPrestamo {
  /** Salario base de la catorcena: tarifa diaria vigente × días. null si no tiene tarifa diaria. */
  base: number | null;
  porcentaje: number | null;
  /** Lo que ya debe o tiene pedido (adelantos y préstamos, no arriendos). */
  deuda: number;
  /** Lo que puede pedir hoy (null = sin tope por porcentaje). */
  disponible: number | null;
}

/** Cupo para pedir un préstamo desde Somos (la base de datos valida lo mismo con cupo_prestamo). */
export const cupoPrestamo = async (empleadoId: string, hoy: string, reglas: ReglasAdelantos, prestamos: PrestamoFila[]): Promise<CupoPrestamo> => {
  const tarifa = revisar(
    await supabaseAdmin().from('tarifas').select('diaria').eq('empleado_id', empleadoId).lte('vigente_desde', hoy).order('vigente_desde', { ascending: false }).limit(1).maybeSingle(),
  ) as { diaria: number | null } | null;
  const base = tarifa?.diaria ? Number(tarifa.diaria) * reglas.dias_catorcena : null;
  const deuda = prestamos
    .filter((p) => p.tipo !== 'arriendo' && (p.estado === 'solicitado' || (p.estado === 'activo' && p.saldo > 0)))
    .reduce((t, p) => t + (p.estado === 'solicitado' ? p.monto : p.saldo), 0);
  const tope = reglas.porcentaje === null || base === null ? null : Math.round((base * reglas.porcentaje) / 100);
  const conMaximo = tope === null ? null : reglas.maximo === null ? tope : Math.min(tope, reglas.maximo);
  return { base, porcentaje: reglas.porcentaje, deuda, disponible: conMaximo === null ? null : Math.max(conMaximo - deuda, 0) };
};
