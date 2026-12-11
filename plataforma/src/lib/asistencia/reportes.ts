/** Validación de los reportes del encargado (avances y novedades). Sin Next ni Supabase. */
import type { Resultado } from '@/lib/empleados/validar';
import { esFechaValida } from '@/lib/fechas';

/** Lo que el portal obra lee de las actividades: nunca valor_unitario. */
export const COLUMNAS_ACTIVIDAD_OBRA = 'id, descripcion, cantidad_meta, actividades(nombre, unidad)';

export const MAX_FOTOS = 3;
export const MAX_FOTO_OBRA_BYTES = 300 * 1024;

/** Tipos de novedad que reporta el encargado (tardanzas y sin salida las crea el sistema). */
export const TIPOS_NOVEDAD_ENCARGADO = ['incidente_obra', 'equipo', 'material', 'ausencia', 'otro'] as const;
export type TipoNovedadEncargado = (typeof TIPOS_NOVEDAD_ENCARGADO)[number];

export const ETIQUETA_NOVEDAD: Record<TipoNovedadEncargado, string> = {
  incidente_obra: 'Incidente en la obra',
  equipo: 'Equipo o herramienta',
  material: 'Material',
  ausencia: 'Ausencia',
  otro: 'Otro',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (fd: FormData, campo: string) => String(fd.get(campo) ?? '').trim();
const resultado = <T>(errores: Record<string, string>, datos: () => T): Resultado<T> =>
  Object.keys(errores).length > 0 ? { ok: false, errores } : { ok: true, datos: datos() };

const restarDias = (fecha: string, n: number) => new Date(Date.parse(`${fecha}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

const leerFotos = (fd: FormData, errores: Record<string, string>): Uint8Array[] => {
  const fotos = fd.getAll('foto').map((f) => String(f)).filter(Boolean);
  if (fotos.length > MAX_FOTOS) {
    errores.foto = `Máximo ${MAX_FOTOS} fotos.`;
    return [];
  }
  const bytes = fotos.map((b) => Uint8Array.from(Buffer.from(b, 'base64')));
  if (bytes.some((b) => b.length === 0 || b.length > MAX_FOTO_OBRA_BYTES)) errores.foto = 'Una foto no llegó bien. Tómala de nuevo.';
  return bytes;
};

export interface AvanceForm {
  id: string;
  proyectoActividadId: string;
  cantidad: number;
  fecha: string;
  participantes: string[];
  nota: string | null;
  fotos: Uint8Array[];
}

export const validarAvanceForm = (fd: FormData, hoy: string): Resultado<AvanceForm> => {
  const errores: Record<string, string> = {};
  const id = texto(fd, 'id');
  if (!UUID.test(id)) errores.id = 'Reporte inválido.';
  const proyectoActividadId = texto(fd, 'proyecto_actividad_id');
  if (!UUID.test(proyectoActividadId)) errores.proyecto_actividad_id = 'Elige la actividad.';
  const crudo = texto(fd, 'cantidad').replace(',', '.');
  const cantidad = Number(crudo);
  if (!crudo || !(cantidad > 0)) errores.cantidad = 'Escribe la cantidad (mayor que cero).';
  const fecha = texto(fd, 'fecha') || hoy;
  if (!esFechaValida(fecha) || fecha > hoy || fecha < restarDias(hoy, 2)) errores.fecha = 'Puede ser de hoy o de hasta 2 días atrás.';
  const participantes = [...new Set(fd.getAll('participantes').map(String))].filter((x) => UUID.test(x));
  if (participantes.length === 0) errores.participantes = 'Marca quiénes hicieron el trabajo.';
  const fotos = leerFotos(fd, errores);
  return resultado(errores, () => ({ id, proyectoActividadId, cantidad, fecha, participantes, nota: texto(fd, 'nota') || null, fotos }));
};

export interface NovedadForm {
  id: string;
  tipo: TipoNovedadEncargado;
  empleadoId: string | null;
  descripcion: string;
  fotos: Uint8Array[];
}

export const validarNovedadForm = (fd: FormData): Resultado<NovedadForm> => {
  const errores: Record<string, string> = {};
  const id = texto(fd, 'id');
  if (!UUID.test(id)) errores.id = 'Reporte inválido.';
  const tipo = texto(fd, 'tipo') as TipoNovedadEncargado;
  if (!TIPOS_NOVEDAD_ENCARGADO.includes(tipo)) errores.tipo = 'Elige el tipo de novedad.';
  const empleado = texto(fd, 'empleado_id');
  if (empleado && !UUID.test(empleado)) errores.empleado_id = 'Persona inválida.';
  const descripcion = texto(fd, 'descripcion');
  if (!descripcion) errores.descripcion = 'Describe qué pasó.';
  const fotos = leerFotos(fd, errores);
  return resultado(errores, () => ({ id, tipo, empleadoId: empleado || null, descripcion, fotos }));
};
