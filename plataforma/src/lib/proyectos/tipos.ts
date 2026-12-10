export type TipoProyecto = 'residencial' | 'comercial' | 'hospitalidad';
export type EstadoProyecto = 'planeado' | 'activo' | 'pausado' | 'terminado';
export type UnidadMedida = 'm2' | 'ml' | 'und' | 'global';
export type RolAsignacion = 'trabajador' | 'encargado';

export const TIPOS_PROYECTO: TipoProyecto[] = ['residencial', 'comercial', 'hospitalidad'];
export const ESTADOS_PROYECTO: EstadoProyecto[] = ['planeado', 'activo', 'pausado', 'terminado'];
export const UNIDADES: UnidadMedida[] = ['m2', 'ml', 'und', 'global'];
export const ROLES: RolAsignacion[] = ['trabajador', 'encargado'];

export const ETIQUETAS_PROYECTO: Record<TipoProyecto | EstadoProyecto | UnidadMedida | RolAsignacion, string> = {
  residencial: 'Residencial',
  comercial: 'Comercial',
  hospitalidad: 'Hotel / hospitalidad',
  planeado: 'Planeado',
  activo: 'Activo',
  pausado: 'Pausado',
  terminado: 'Terminado',
  m2: 'm²',
  ml: 'ml',
  und: 'und',
  global: 'global',
  trabajador: 'Trabajador',
  encargado: 'Encargado',
};

export const COLOR_ESTADO_PROYECTO = { planeado: 'ambar', activo: 'verde', pausado: 'gris', terminado: 'gris' } as const;
