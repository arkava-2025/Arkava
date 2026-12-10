/**
 * Emparejar una tablet de obra: admin genera un código de un solo uso, se
 * digita en la tablet y esta recibe un token de un año (cookie ark_obra).
 * En la base solo quedan los sha256 del código y del token.
 */
import { generarTokenDispositivo, normalizarCodigo, sha256Hex } from './dispositivo-token';
import { MENSAJE_BLOQUEO, type ResultadoLogin } from './login-admin';

export interface DispositivoFila {
  id: string;
  nombre: string;
  proyecto_id: string | null;
  activo: boolean;
  codigo_expira_en: string | null;
}

const MENSAJE_INVALIDO = 'Código inválido o vencido.';

export const resolverEmparejamiento = async (
  entrada: { codigo: string; ip: string },
  deps: {
    buscarPorCodigo: (hash: string) => Promise<DispositivoFila | null>;
    guardarToken: (id: string, tokenHash: string) => Promise<void>;
    ipPermitida: (ip: string) => Promise<boolean>;
    registrarFalloIp: (ip: string) => Promise<void>;
    ahora: Date;
  },
): Promise<ResultadoLogin<{ dispositivo: DispositivoFila; token: string }>> => {
  if (!(await deps.ipPermitida(entrada.ip))) return { ok: false, error: MENSAJE_BLOQUEO };

  const dispositivo = await deps.buscarPorCodigo(sha256Hex(normalizarCodigo(entrada.codigo)));
  const vigente =
    dispositivo?.activo &&
    dispositivo.codigo_expira_en !== null &&
    new Date(dispositivo.codigo_expira_en).getTime() > deps.ahora.getTime();
  if (!dispositivo || !vigente) {
    await deps.registrarFalloIp(entrada.ip);
    return { ok: false, error: MENSAJE_INVALIDO };
  }

  const token = generarTokenDispositivo();
  await deps.guardarToken(dispositivo.id, sha256Hex(token));
  return { ok: true, dispositivo, token };
};
