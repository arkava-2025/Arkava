/** ¿Corrió bien el cierre nocturno? Para avisar en el inicio de admin. */
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { restarDias } from './dias';

export type SaludCierre = { estado: 'ok' } | { estado: 'atrasado' | 'con_errores' | 'pendiente'; mensaje: string };

const PASOS: Record<string, string> = { jornadas: 'jornadas', alertas: 'alertas', vencimiento: 'vencimiento', fotos: 'fotos' };

export const saludDelCierre = (e: {
  /** Primera marcación del sistema (desde cuándo se usa). */
  primeraMarcacion: string | null;
  ultimoCierre: string | null;
  ahora: Date;
  /** Última corrida registrada en auditoría (cierre_diario). */
  ultimaCorrida: { en: string; errores: Record<string, string> } | null;
}): SaludCierre => {
  const hoy = hoyBogota(e.ahora);
  const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', hourCycle: 'h23' }).format(e.ahora));
  // Corre a la 1:00 a. m.; desde las 2:00 ya debería haber cerrado ayer (antes, al menos anteayer).
  const esperado = restarDias(hoy, hora >= 2 ? 1 : 2);
  const reciente = e.ultimaCorrida && e.ahora.getTime() - Date.parse(e.ultimaCorrida.en) < 26 * 3_600_000;
  const pasos = reciente ? Object.keys(e.ultimaCorrida!.errores).map((p) => PASOS[p] ?? p) : [];
  if (e.ultimoCierre === null) {
    if (pasos.length) return { estado: 'con_errores', mensaje: `El cierre de anoche tuvo errores en: ${pasos.join(', ')}. Se reintenta esta noche.` };
    // Con marcaciones de días que ya debieron cerrarse, que nunca haya cerrado es una falla, no "pendiente".
    if (e.primeraMarcacion && e.primeraMarcacion < esperado) {
      return {
        estado: 'atrasado',
        mensaje: `Hay marcaciones desde el ${formatoFecha(e.primeraMarcacion)} y el cierre nocturno nunca ha cerrado un día: revisa la tarea programada (CRON_SECRET) en Vercel.`,
      };
    }
    return { estado: 'pendiente', mensaje: 'El cierre nocturno aún no ha corrido. La primera vez corre a la 1:00 a. m.' };
  }
  if (e.ultimoCierre < esperado) {
    return {
      estado: 'atrasado',
      mensaje: `El cierre nocturno no corre desde el ${formatoFecha(e.ultimoCierre)}: los puntos, novedades y alertas de los días siguientes no se han calculado.`,
    };
  }
  if (pasos.length) {
    return { estado: 'con_errores', mensaje: `El cierre de anoche tuvo errores en: ${pasos.join(', ')}. Los demás pasos sí corrieron; se reintenta esta noche.` };
  }
  return { estado: 'ok' };
};
