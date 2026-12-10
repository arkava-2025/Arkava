/**
 * Reglas del login de Somos Arkava: cédula + PIN de 4 dígitos (el mismo de la
 * tablet). Un PIN tan corto en internet exige tres frenos: por empleado
 * (5 → 15 min, 10 en el día → hasta que admin lo restablezca), por IP y un
 * mensaje que no revele si la cédula existe.
 */
import { normalizarDocumento, pinValido } from './credenciales';
import { estaBloqueado, MENSAJE_BLOQUEO, type ResultadoLogin } from './login-admin';
import type { CargaSesion } from './sesion-token';

export interface EmpleadoFila {
  id: string;
  documento: string;
  nombres: string;
  apellidos: string;
  estado: 'activo' | 'inactivo' | 'retirado';
  pin_hash: string | null;
  sesion_version: number;
  pin_bloqueado_hasta: string | null;
}

const MENSAJE_GENERICO = 'Cédula o PIN incorrectos.';

export const resolverLoginSomos = async (
  entrada: { documento: string; pin: string; ip: string },
  deps: {
    buscar: (documento: string) => Promise<EmpleadoFila | null>;
    verificar: (pin: string, hash: string | null) => Promise<boolean>;
    registrarIntento: (id: string, ok: boolean) => Promise<string | null>;
    ipPermitida: (ip: string) => Promise<boolean>;
    registrarFalloIp: (ip: string) => Promise<void>;
    ahora: Date;
  },
): Promise<ResultadoLogin<{ empleado: EmpleadoFila }>> => {
  if (!(await deps.ipPermitida(entrada.ip))) return { ok: false, error: MENSAJE_BLOQUEO };

  const documento = normalizarDocumento(entrada.documento);
  if (!documento || !pinValido(entrada.pin)) {
    await deps.registrarFalloIp(entrada.ip);
    return { ok: false, error: MENSAJE_GENERICO };
  }

  const empleado = await deps.buscar(documento);
  if (empleado && estaBloqueado(empleado.pin_bloqueado_hasta, deps.ahora)) {
    return { ok: false, error: MENSAJE_BLOQUEO };
  }

  const ok = await deps.verificar(entrada.pin, empleado?.pin_hash ?? null);
  if (!empleado || empleado.estado !== 'activo') {
    await deps.registrarFalloIp(entrada.ip);
    return { ok: false, error: MENSAJE_GENERICO };
  }

  const bloqueadoHasta = await deps.registrarIntento(empleado.id, ok);
  if (!ok) {
    await deps.registrarFalloIp(entrada.ip);
    return { ok: false, error: estaBloqueado(bloqueadoHasta, deps.ahora) ? MENSAJE_BLOQUEO : MENSAJE_GENERICO };
  }
  return { ok: true, empleado };
};

/** Una cookie de 30 días deja de servir si el empleado sale o le cambian el PIN. */
export const validarSesionEmpleado = (carga: CargaSesion | null, empleado: EmpleadoFila | null): boolean =>
  carga !== null && empleado !== null && empleado.estado === 'activo' && empleado.sesion_version === carga.v;
