import 'server-only';
import { supabaseAdmin } from '@/lib/supabase';
import type { Banco, EstadoEmpleado, TipoContrato, TipoCuenta, TipoPago } from '@/lib/empleados/tipos';
import type { Contrato, Cuenta, DatosPersonales, Horario, NuevoEmpleado, Tarifa } from '@/lib/empleados/validar';

/** Única capa que habla con Supabase para empleados. Los errores conservan `code` para mensajeErrorBd. */

export class ErrorBd extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

export const revisar = <T>({ data, error }: { data: T; error: { message: string; code?: string } | null }): T => {
  if (error) throw new ErrorBd(error.message, error.code);
  return data;
};

export interface TarifaFila extends Tarifa {
  id: string;
}

export interface ContratoFila extends Contrato {
  id: string;
  vigente: boolean;
}

export interface EmpleadoFila extends DatosPersonales {
  id: string;
  tipo_pago: TipoPago;
  estado: EstadoEmpleado;
  fecha_retiro: string | null;
  motivo_retiro: string | null;
  /** Nunca el hash: esta fila llega a componentes de cliente. */
  tiene_pin: boolean;
  pin_temporal: boolean;
  pin_bloqueado_hasta: string | null;
}

export interface HorarioFila extends Horario {
  id: string;
}

export interface EmpleadoResumen {
  id: string;
  documento: string;
  nombres: string;
  apellidos: string;
  cargo: string | null;
  tipo_pago: TipoPago;
  estado: EstadoEmpleado;
  tarifas: { vigente_desde: string; diaria: number | null }[];
  contrato: TipoContrato | null;
}

export interface FichaEmpleado {
  empleado: EmpleadoFila;
  contratos: ContratoFila[];
  tarifas: TarifaFila[];
  cuenta: (Cuenta & { banco: Banco; tipo_cuenta: TipoCuenta }) | null;
  horarios: HorarioFila[];
}

const COLUMNAS_EMPLEADO =
  'id, documento, nombres, apellidos, telefono, email, cargo, fecha_ingreso, tipo_pago, estado, fecha_retiro, motivo_retiro, pin_hash, pin_temporal, pin_bloqueado_hasta';

export const listarEmpleados = async (): Promise<EmpleadoResumen[]> => {
  const filas = revisar(
    await supabaseAdmin()
      .from('empleados')
      .select('id, documento, nombres, apellidos, cargo, tipo_pago, estado, tarifas(vigente_desde, diaria), contratos(tipo, vigente)'),
  ) as (Omit<EmpleadoResumen, 'contrato'> & { contratos: { tipo: TipoContrato; vigente: boolean }[] })[];
  return filas.map(({ contratos, ...e }) => ({
    ...e,
    tarifas: e.tarifas.map((t) => ({ ...t, diaria: t.diaria === null ? null : Number(t.diaria) })),
    contrato: contratos.find((c) => c.vigente)?.tipo ?? null,
  }));
};

const aNumero = (t: TarifaFila): TarifaFila => ({
  ...t,
  diaria: t.diaria === null ? null : Number(t.diaria),
  hora_extra: t.hora_extra === null ? null : Number(t.hora_extra),
  dominical: t.dominical === null ? null : Number(t.dominical),
  festivo: t.festivo === null ? null : Number(t.festivo),
  auxilio_transporte_dia: t.auxilio_transporte_dia === null ? null : Number(t.auxilio_transporte_dia),
});

export const obtenerFicha = async (id: string): Promise<FichaEmpleado | null> => {
  const db = supabaseAdmin();
  const fila = revisar(
    await db.from('empleados').select(COLUMNAS_EMPLEADO).eq('id', id).maybeSingle<Omit<EmpleadoFila, 'tiene_pin'> & { pin_hash: string | null }>(),
  );
  if (!fila) return null;
  const { pin_hash, ...resto } = fila;
  const empleado: EmpleadoFila = { ...resto, tiene_pin: pin_hash !== null };
  const [contratos, tarifas, cuenta, horarios] = await Promise.all([
    db.from('contratos').select('id, tipo, fecha_inicio, fecha_fin, vigente').eq('empleado_id', id).order('fecha_inicio', { ascending: false }),
    db
      .from('tarifas')
      .select('id, vigente_desde, diaria, hora_extra, dominical, festivo, auxilio_transporte_dia')
      .eq('empleado_id', id)
      .order('vigente_desde', { ascending: false }),
    db.from('cuentas_pago').select('banco, tipo_cuenta, numero').eq('empleado_id', id).maybeSingle(),
    db
      .from('horarios_especiales')
      .select('id, dias_semana, hora_entrada, hora_salida, motivo, desde, hasta')
      .eq('empleado_id', id)
      .order('desde', { ascending: false }),
  ]);
  return {
    empleado,
    contratos: revisar(contratos) as ContratoFila[],
    tarifas: (revisar(tarifas) as TarifaFila[]).map(aNumero),
    cuenta: revisar(cuenta) as FichaEmpleado['cuenta'],
    horarios: revisar(horarios) as HorarioFila[],
  };
};

export const crearEmpleado = async (datos: NuevoEmpleado, adminId: string): Promise<string> =>
  revisar(await supabaseAdmin().rpc('crear_empleado', { p: datos, p_admin: adminId })) as string;

export const actualizarDatos = async (id: string, datos: DatosPersonales): Promise<void> => {
  revisar(await supabaseAdmin().from('empleados').update(datos).eq('id', id));
};

export const cambiarTipoPago = async (id: string, tipo: TipoPago): Promise<void> => {
  revisar(await supabaseAdmin().from('empleados').update({ tipo_pago: tipo }).eq('id', id));
};

export const agregarTarifa = async (id: string, tarifa: Tarifa, adminId: string): Promise<void> => {
  revisar(await supabaseAdmin().from('tarifas').insert({ ...tarifa, empleado_id: id, creado_por: adminId }));
};

export const guardarCuenta = async (id: string, cuenta: Cuenta): Promise<void> => {
  revisar(await supabaseAdmin().from('cuentas_pago').upsert({ ...cuenta, empleado_id: id }, { onConflict: 'empleado_id' }));
};

/** El contrato nuevo reemplaza al vigente, que cierra el día anterior al nuevo inicio. */
export const nuevoContrato = async (id: string, contrato: Contrato): Promise<void> => {
  revisar(await supabaseAdmin().rpc('reemplazar_contrato', { p_empleado: id, p: contrato }));
};

export const restablecerPin = async (id: string, pinHash: string): Promise<void> => {
  revisar(await supabaseAdmin().rpc('restablecer_pin', { p_empleado: id, p_pin_hash: pinHash }));
};

export const agregarHorario = async (id: string, horario: Horario, adminId: string): Promise<void> => {
  revisar(await supabaseAdmin().from('horarios_especiales').insert({ ...horario, empleado_id: id, aprobado_por: adminId }));
};

/** Devuelve false si el horario no es de ese empleado. Ver terminar_horario en SQL. */
export const terminarHorario = async (empleadoId: string, horarioId: string, hoy: string): Promise<boolean> =>
  revisar(await supabaseAdmin().rpc('terminar_horario', { p_empleado: empleadoId, p_horario: horarioId, p_hoy: hoy })) === true;

export const cambiarEstado = async (
  id: string,
  estado: EstadoEmpleado,
  fecha: string | null,
  motivo: string | null,
): Promise<void> => {
  revisar(await supabaseAdmin().rpc('cambiar_estado_empleado', { p_empleado: id, p_estado: estado, p_fecha: fecha, p_motivo: motivo }));
};

/** Cédulas ya registradas (para la carga masiva). */
export const documentosExistentes = async (): Promise<Set<string>> => {
  const filas: { documento: string }[] = [];
  for (let desde = 0; ; desde += 1000) {
    const pagina = revisar(await supabaseAdmin().from('empleados').select('documento').order('documento').range(desde, desde + 999)) as { documento: string }[];
    filas.push(...pagina);
    if (pagina.length < 1000) return new Set(filas.map((f) => f.documento));
  }
};

export interface EstadoPinEmpleado {
  id: string;
  nombre: string;
  documento: string;
  cargo: string | null;
  pin: 'sin_pin' | 'temporal' | 'propio';
}

/** Empleados activos con el estado de su PIN (para generar la hoja de PIN). */
export const estadoPines = async (): Promise<EstadoPinEmpleado[]> =>
  (
    revisar(await supabaseAdmin().from('empleados').select('id, nombres, apellidos, documento, cargo, pin_hash, pin_temporal').eq('estado', 'activo').order('nombres')) as {
      id: string;
      nombres: string;
      apellidos: string;
      documento: string;
      cargo: string | null;
      pin_hash: string | null;
      pin_temporal: boolean;
    }[]
  ).map((e) => ({
    id: e.id,
    nombre: `${e.nombres} ${e.apellidos}`,
    documento: e.documento,
    cargo: e.cargo,
    pin: e.pin_hash === null ? 'sin_pin' : e.pin_temporal ? 'temporal' : 'propio',
  }));
