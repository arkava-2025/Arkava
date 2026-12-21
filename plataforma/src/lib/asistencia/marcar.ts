/**
 * Reglas para registrar una marcación de la tablet. Sin Next ni Supabase: la
 * ruta /api/obra/marcaciones arma las dependencias reales.
 */
import { pinValido } from '@/lib/credenciales';
import { hoyBogota } from '@/lib/fechas';
import { clasificarLlegada, ETIQUETA_LLEGADA, horaBogota } from './llegada';

/** Error de negocio que viene de la base (raise exception): su mensaje ya está en español. */
export class ErrorNegocio extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_FOTO_BYTES = 200 * 1024;
const MAX_ATRASO_OFFLINE_MS = 7 * 24 * 60 * 60 * 1000;

export interface EntradaMarcacion {
  id: string;
  empleadoId: string;
  pin?: string;
  foto: Uint8Array;
  horaDispositivo: string;
  offline: boolean;
  /** Obra donde se tomó una marcación sin conexión (la tablet pudo cambiar de obra antes de sincronizar). */
  proyectoId?: string;
}

export interface Registro {
  id: string;
  tipo: 'entrada' | 'salida';
  hora: string;
  estado: 'valida' | 'en_revision' | 'rechazada';
  nueva: boolean;
}

export interface DepsMarcacion {
  dispositivo: { id: string; proyecto_id: string | null } | null;
  proyecto: { hora_entrada: string; corte_puntos_min: number; corte_tarde_min: number; corte_grave_min: number } | null;
  /** Cualquier empleado activo puede marcar en cualquier obra; si no está asignado a ella ese día, queda en revisión (lo decide la base). */
  esActivo: (empleadoId: string) => Promise<boolean>;
  buscarDocumento: (empleadoId: string) => Promise<string | null>;
  verificar: (pin: string, documento: string | null) => Promise<boolean>;
  reservarIntento: (empleadoId: string) => Promise<boolean>;
  confirmarIntento: (empleadoId: string) => Promise<void>;
  subirFoto: (ruta: string, foto: Uint8Array) => Promise<void>;
  registrar: (r: {
    id: string;
    empleadoId: string;
    proyectoId: string;
    dispositivoId: string;
    horaDispositivo: string;
    offline: boolean;
    fotoPath: string;
  }) => Promise<Registro>;
  ahora: Date;
  /** Horario especial del empleado y si el día es opcional (domingo o festivo), para la etiqueta de llegada. */
  ajustesDelDia?: (empleadoId: string, fecha: string) => Promise<{ horaEntrada: string | null; opcional: boolean }>;
}

export interface Respuesta {
  status: number;
  cuerpo: Record<string, unknown>;
}

const error = (status: number, mensaje: string): Respuesta => ({ status, cuerpo: { error: mensaje } });

export const procesarMarcacion = async (e: EntradaMarcacion, d: DepsMarcacion): Promise<Respuesta> => {
  // 401 = la tablet no puede operar ahora: la cola sin conexión se conserva hasta que se resuelva.
  if (!d.dispositivo) return error(401, 'Esta tablet no está emparejada.');
  if (!d.dispositivo.proyecto_id || !d.proyecto) return error(401, 'Esta tablet no tiene obra asignada.');
  if (!UUID.test(e.id) || !UUID.test(e.empleadoId)) return error(400, 'Marcación inválida.');
  if (e.foto.length === 0 || e.foto.length > MAX_FOTO_BYTES) return error(400, 'La foto no llegó bien. Intenta de nuevo.');

  const horaDispositivo = new Date(e.horaDispositivo);
  if (Number.isNaN(horaDispositivo.getTime())) return error(400, 'Marcación inválida.');
  if (e.offline) {
    const atraso = d.ahora.getTime() - horaDispositivo.getTime();
    // Un reloj adelantado no invalida la marcación (queda en revisión); solo se descarta lo absurdo.
    if (atraso > MAX_ATRASO_OFFLINE_MS || atraso < -24 * 60 * 60_000) return error(400, 'La marcación guardada es demasiado antigua o tiene la hora mal.');
  } else if (!e.pin || !pinValido(e.pin)) {
    return error(400, 'Escribe tu PIN de 4 dígitos.');
  }

  // Sin conexión manda la obra donde se marcó; en línea, siempre la obra actual de la tablet.
  const proyectoId = e.offline && e.proyectoId && UUID.test(e.proyectoId) ? e.proyectoId : d.dispositivo.proyecto_id;
  // Sin conexión el día es el del dispositivo; en línea, el del servidor.
  const fecha = e.offline ? hoyBogota(horaDispositivo) : hoyBogota(d.ahora);
  if (!(await d.esActivo(e.empleadoId))) return error(403, 'Esta persona no está activa. Habla con administración.');

  if (!e.offline) {
    if (!(await d.reservarIntento(e.empleadoId))) return error(423, 'PIN bloqueado por intentos. Pide ayuda al encargado.');
    const ok = await d.verificar(e.pin as string, await d.buscarDocumento(e.empleadoId));
    if (!ok) return error(403, 'PIN incorrecto.');
    await d.confirmarIntento(e.empleadoId);
  }

  const fotoPath = `${fecha}/${proyectoId}/${e.id}.jpg`;
  await d.subirFoto(fotoPath, e.foto);

  let r: Registro;
  try {
    r = await d.registrar({
      id: e.id,
      empleadoId: e.empleadoId,
      proyectoId,
      dispositivoId: d.dispositivo.id,
      horaDispositivo: e.horaDispositivo,
      offline: e.offline,
      fotoPath,
    });
  } catch (err) {
    if (err instanceof ErrorNegocio) return error(409, err.message);
    throw err;
  }

  const hora = horaBogota(r.hora);
  let llegada: string | undefined;
  if (r.tipo === 'entrada') {
    const ajustes = d.ajustesDelDia ? await d.ajustesDelDia(e.empleadoId, fecha) : { horaEntrada: null, opcional: false };
    const estado = clasificarLlegada(hora, { ...d.proyecto, hora_entrada: ajustes.horaEntrada ?? d.proyecto.hora_entrada });
    // Domingos y festivos nunca restan: tarde solo significa que no suma.
    llegada = ajustes.opcional && estado !== 'a_tiempo_con_puntos' ? 'Día opcional: sin puntos' : ETIQUETA_LLEGADA[estado];
  }
  return {
    status: 200,
    cuerpo: {
      tipo: r.tipo,
      hora,
      ...(llegada ? { llegada } : {}),
      estado: r.estado,
      nueva: r.nueva,
    },
  };
};
