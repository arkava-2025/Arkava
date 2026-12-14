/**
 * Cambio de PIN desde Somos Arkava. Con PIN temporal (el que entregó admin) no se
 * pide el actual; si no, se pide y cuenta para el bloqueo por intentos, igual que
 * el login. Guardar sube la versión de sesión: cierra las sesiones de otros
 * celulares y la de este se renueva con la versión nueva.
 */
import { validarNuevoPin } from './pin';

export interface EmpleadoPin {
  id: string;
  documento: string;
  pin_hash: string | null;
  pin_temporal: boolean;
  sesion_version: number;
}

export const resolverCambioPin = async (
  entrada: { empleado: EmpleadoPin; actual?: string; nuevo: string; confirmacion: string },
  deps: {
    verificar: (pin: string, hash: string | null) => Promise<boolean>;
    reservarIntento: (id: string) => Promise<boolean>;
    confirmarIntento: (id: string) => Promise<void>;
    hash: (pin: string) => Promise<string>;
    /** Guarda si la versión de sesión sigue igual; devuelve la nueva o null. */
    guardar: (id: string, hash: string, version: number) => Promise<number | null>;
  },
): Promise<{ ok: true; version: number } | { ok: false; error: string }> => {
  const e = entrada.empleado;
  const valido = validarNuevoPin(entrada.nuevo, entrada.confirmacion, e.documento);
  if (!valido.ok) return valido;

  if (!e.pin_temporal) {
    if (!(await deps.reservarIntento(e.id))) return { ok: false, error: 'Por seguridad, tu PIN quedó bloqueado por varios intentos fallidos. Espera 15 minutos; si sigue bloqueado, pide a administración un PIN nuevo.' };
    if (!(await deps.verificar(entrada.actual ?? '', e.pin_hash))) return { ok: false, error: 'Tu PIN actual no es correcto.' };
    await deps.confirmarIntento(e.id);
  }
  if (await deps.verificar(entrada.nuevo, e.pin_hash)) return { ok: false, error: 'El PIN nuevo debe ser distinto del actual.' };

  const version = await deps.guardar(e.id, await deps.hash(entrada.nuevo), e.sesion_version);
  return version === null ? { ok: false, error: 'Tu sesión cambió. Vuelve a entrar e inténtalo de nuevo.' } : { ok: true, version };
};
