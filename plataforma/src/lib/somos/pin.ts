/** Reglas del PIN que elige el empleado en Somos Arkava (el mismo de la tablet). */
import { pinValido } from '@/lib/credenciales';
import { esPredecible } from '@/lib/empleados/pin';

export const validarNuevoPin = (nuevo: string, confirmacion: string, documento: string): { ok: true } | { ok: false; error: string } => {
  if (!pinValido(nuevo)) return { ok: false, error: 'El PIN debe tener 4 dígitos.' };
  if (nuevo !== confirmacion) return { ok: false, error: 'Los dos PIN no coinciden.' };
  if (esPredecible(nuevo, documento)) return { ok: false, error: 'Ese PIN es muy fácil de adivinar (números seguidos, repetidos o el final de tu cédula). Elige otro.' };
  return { ok: true };
};
