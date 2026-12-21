/**
 * Reglas del login de Somos Arkava: cédula + PIN de 4 dígitos (los últimos
 * 4 de la cédula, el mismo de la tablet). Un PIN tan corto en internet exige
 * tres frenos: por empleado (5 → 15 min, 10 en el día → hasta que admin lo
 * desbloquee), por IP y un mensaje que no revele si la cédula existe. Los
 * intentos se reservan en SQL antes de verificar, así peticiones simultáneas
 * no pasan del tope.
 */
import { normalizarDocumento, pinValido } from './credenciales';
import { MENSAJE_BLOQUEO_IP, type ResultadoLogin } from './login-admin';
import type { CargaSesion } from './sesion-token';

export interface EmpleadoFila {
  id: string;
  documento: string;
  nombres: string;
  apellidos: string;
  estado: 'activo' | 'inactivo' | 'retirado';
  sesion_version: number;
}

export const MENSAJE_SOMOS =
  'Cédula o PIN incorrectos. Tras varios intentos fallidos el acceso se bloquea por un tiempo.';

export const resolverLoginSomos = async (
  entrada: { documento: string; pin: string; ip: string },
  deps: {
    buscar: (documento: string) => Promise<EmpleadoFila | null>;
    verificar: (pin: string, documento: string | null) => Promise<boolean>;
    reservarIntento: (id: string) => Promise<boolean>;
    confirmarIntento: (id: string) => Promise<void>;
    reservarIp: (ip: string) => Promise<boolean>;
    liberarIp: (ip: string) => Promise<void>;
  },
): Promise<ResultadoLogin<{ empleado: EmpleadoFila }>> => {
  if (!(await deps.reservarIp(entrada.ip))) return { ok: false, error: MENSAJE_BLOQUEO_IP };

  const documento = normalizarDocumento(entrada.documento);
  if (!documento || !pinValido(entrada.pin)) return { ok: false, error: MENSAJE_SOMOS };

  const empleado = await deps.buscar(documento);
  const candidato = empleado?.estado === 'activo' ? empleado : null;
  const permitido = candidato ? await deps.reservarIntento(candidato.id) : false;

  const ok = await deps.verificar(entrada.pin, permitido && candidato ? candidato.documento : null);
  if (!candidato || !ok) return { ok: false, error: MENSAJE_SOMOS };

  await deps.confirmarIntento(candidato.id);
  await deps.liberarIp(entrada.ip);
  return { ok: true, empleado: candidato };
};

/** Una cookie de 30 días deja de servir si el empleado sale o cambia su versión de sesión. */
export const validarSesionEmpleado = (carga: CargaSesion | null, empleado: EmpleadoFila | null): boolean =>
  carga !== null && empleado !== null && empleado.estado === 'activo' && empleado.sesion_version === carga.v;
