/**
 * Modo encargado en la tablet: solo el encargado vigente hoy de la obra lo
 * abre, con su PIN (mismo bloqueo que la marcación y Somos). Sin Next ni
 * Supabase para poder probarlo.
 */
import { pinValido } from '@/lib/credenciales';
import { hoyBogota } from '@/lib/fechas';
import type { CargaSesion } from '@/lib/sesion-token';

export interface EncargadoActual {
  id: string;
  sesion_version: number;
}

export interface DepsEncargado {
  dispositivo: { id: string; proyecto_id: string | null } | null;
  encargadoHoy: (proyectoId: string, fecha: string) => Promise<EncargadoActual | null>;
  buscarDocumento: (empleadoId: string) => Promise<string | null>;
  verificar: (pin: string, documento: string | null) => Promise<boolean>;
  reservarIntento: (empleadoId: string) => Promise<boolean>;
  confirmarIntento: (empleadoId: string) => Promise<void>;
  ahora: Date;
}

export type ResultadoModoEncargado = { ok: true; encargado: EncargadoActual } | { ok: false; status: number; error: string };

export const resolverModoEncargado = async (entrada: { pin: string }, d: DepsEncargado): Promise<ResultadoModoEncargado> => {
  if (!d.dispositivo?.proyecto_id) return { ok: false, status: 401, error: 'Esta tablet no tiene obra asignada.' };
  if (!pinValido(entrada.pin)) return { ok: false, status: 400, error: 'Escribe tu PIN de 4 dígitos.' };

  const encargado = await d.encargadoHoy(d.dispositivo.proyecto_id, hoyBogota(d.ahora));
  if (!encargado) return { ok: false, status: 404, error: 'Esta obra no tiene encargado asignado hoy.' };

  // Se verifica contra el PIN del encargado: el de cualquier otra persona falla y cuenta como intento.
  if (!(await d.reservarIntento(encargado.id))) {
    return { ok: false, status: 423, error: 'PIN bloqueado por intentos. Pide ayuda a administración.' };
  }
  if (!(await d.verificar(entrada.pin, await d.buscarDocumento(encargado.id)))) {
    return { ok: false, status: 403, error: 'PIN incorrecto.' };
  }
  await d.confirmarIntento(encargado.id);
  return { ok: true, encargado };
};

/** La sesión muere si cambia el encargado de la obra, se usa en otra tablet o le cambian el PIN. */
export const validarSesionEncargado = (
  carga: CargaSesion | null,
  actual: EncargadoActual | null,
  dispositivoId: string,
): boolean =>
  carga !== null && actual !== null && carga.sub === actual.id && carga.v === actual.sesion_version && carga.d === dispositivoId;
