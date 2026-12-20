/** Qué logros celebrar en Somos: la meta más alta lograda y el último hito de la racha. */
import { formatoCOP } from '@/lib/dinero';
import type { MetaPuntos } from './puntos';
import type { Racha } from './racha';

export interface Logro {
  clave: string;
  titulo: string;
  mensaje: string;
}

export const logrosPorCelebrar = (d: { empleadoId: string; ciclo: string; metas: MetaPuntos[]; racha: Racha | null }): Logro[] => {
  const logros: Logro[] = [];
  const meta = [...d.metas].reverse().find((m) => m.estado === 'lograda');
  if (meta) {
    const tope = meta.puntos === d.metas.at(-1)?.puntos;
    logros.push({
      clave: `meta:${d.empleadoId}:${d.ciclo}:${meta.puntos}`,
      titulo: tope ? '¡Llegaste al tope!' : `¡Llegaste a ${meta.puntos.toLocaleString('es-CO')} puntos!`,
      mensaje: tope
        ? `Tus puntos ya valen ${formatoCOP(meta.valor)}, lo máximo. Puedes canjearlos por dinero cuando quieras.`
        : `Tus puntos ya valen ${formatoCOP(meta.valor)}. Tu puntualidad de cada día hace grande a Arkava. ¡Sigue así!`,
    });
  }
  if (d.racha?.hito && d.racha.inicio) {
    logros.push({
      clave: `racha:${d.empleadoId}:${d.racha.inicio}:${d.racha.hito}`,
      titulo: `¡${d.racha.hito} días seguidos a tiempo!`,
      mensaje: `Llevas ${d.racha.actual} días laborales seguidos llegando a tiempo y marcando tu salida. Así se construye una gran obra. ¡No la sueltes!`,
    });
  }
  return logros;
};
