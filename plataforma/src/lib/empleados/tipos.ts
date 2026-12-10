export type TipoPago = 'dia' | 'destajo' | 'mixto';
export type TipoContrato = 'obra_labor' | 'prestacion_servicios';
export type Banco = 'bancolombia' | 'nequi' | 'otro';
export type TipoCuenta = 'ahorros' | 'corriente' | 'deposito';
export type EstadoEmpleado = 'activo' | 'inactivo' | 'retirado';

export const TIPOS_PAGO: TipoPago[] = ['dia', 'destajo', 'mixto'];
export const TIPOS_CONTRATO: TipoContrato[] = ['obra_labor', 'prestacion_servicios'];
export const BANCOS: Banco[] = ['bancolombia', 'nequi', 'otro'];
export const TIPOS_CUENTA: TipoCuenta[] = ['ahorros', 'corriente', 'deposito'];
export const ESTADOS: EstadoEmpleado[] = ['activo', 'inactivo', 'retirado'];

export const ETIQUETAS: Record<TipoPago | TipoContrato | Banco | TipoCuenta | EstadoEmpleado, string> = {
  dia: 'Por día',
  destajo: 'Destajo',
  mixto: 'Mixto',
  obra_labor: 'Obra o labor',
  prestacion_servicios: 'Prestación de servicios',
  bancolombia: 'Bancolombia',
  nequi: 'Nequi',
  otro: 'Otro banco',
  ahorros: 'Ahorros',
  corriente: 'Corriente',
  deposito: 'Depósito',
  activo: 'Activo',
  inactivo: 'Inactivo',
  retirado: 'Retirado',
};

/** Días ISO: 1 = lunes … 7 = domingo (igual que en la base). */
export const DIAS_SEMANA: [number, string][] = [
  [1, 'Lun'],
  [2, 'Mar'],
  [3, 'Mié'],
  [4, 'Jue'],
  [5, 'Vie'],
  [6, 'Sáb'],
  [7, 'Dom'],
];
