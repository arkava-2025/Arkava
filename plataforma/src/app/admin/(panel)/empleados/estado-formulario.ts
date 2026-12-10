/** Estado que devuelven las acciones de formularios de empleados. */
export interface EstadoFormulario {
  /** Error general (ej. de la base). */
  error?: string;
  errores?: Record<string, string>;
  /** Lo que se envió, para no perderlo si hay errores. */
  valores?: Record<string, string>;
  exito?: string;
}

export const valoresDe = (fd: FormData): Record<string, string> =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === 'string') as [string, string][]);
