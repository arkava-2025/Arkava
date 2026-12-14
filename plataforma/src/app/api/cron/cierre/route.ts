import { NextResponse } from 'next/server';
import { evaluarAlertas } from '@/lib/db/alertas';
import { auditar } from '@/lib/db/auditoria';
import { ejecutarCierre, fechasPorCerrar, leerParametro } from '@/lib/db/cierre';
import { limpiarFotosViejas, vencerPuntos } from '@/lib/db/mantenimiento';
import { guardarParametro } from '@/lib/db/puntos';
import { hoyBogota } from '@/lib/fechas';
import { anioPorVencer, mesesDeAlertas } from '@/lib/reglas/calendario';

/**
 * Cierre nocturno (01:00 de Bogotá = 06:00 UTC), por pasos independientes:
 * 1. Vencimiento de los puntos del año anterior (el 1 de enero vence todo; después
 *    solo lo que se corrija tarde). Va primero para que el tope de 2.400 de las
 *    jornadas nuevas no cuente puntos que ya vencieron.
 * 2. Jornadas: evalúa los días que aún no se han cerrado (normalmente ayer; si una
 *    noche falló, recupera hasta 7). No re-puntúa días ya cerrados.
 * 3. Alertas del mes de ayer y del anterior.
 * 4. Limpieza de fotos de marcaciones de más de 90 días (no las que esperan revisión).
 * Cada paso es idempotente; si uno falla, los demás siguen y queda en auditoría.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const CERO = '00000000-0000-0000-0000-000000000000';

export async function GET(request: Request) {
  const esperado = process.env.CRON_SECRET;
  if (!esperado || request.headers.get('authorization') !== `Bearer ${esperado}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }
  const hoy = hoyBogota();
  const resumen: Record<string, unknown> = {};
  const errores: Record<string, string> = {};
  const paso = async (nombre: string, fn: () => Promise<unknown>) => {
    try {
      resumen[nombre] = await fn();
    } catch (e) {
      errores[nombre] = e instanceof Error ? e.message : String(e);
    }
  };

  // Primero el vencimiento: así el tope de 2.400 de las jornadas nuevas se calcula sobre el saldo del año.
  await paso('vencimiento', async () => {
    const anio = anioPorVencer(hoy);
    return { anio, empleados: await vencerPuntos(anio) };
  });
  await paso('jornadas', async () => {
    const fechas = fechasPorCerrar(await leerParametro<string>('ultimo_cierre'), hoy);
    if (fechas.length === 0) return { jornadas: 0 };
    const jornadas = await ejecutarCierre(fechas);
    await guardarParametro('ultimo_cierre', fechas[fechas.length - 1]);
    return { desde: fechas[0], hasta: fechas[fechas.length - 1], jornadas };
  });
  await paso('alertas', async () => {
    const meses = mesesDeAlertas(hoy);
    for (const mes of meses) await evaluarAlertas(mes);
    return meses;
  });
  await paso('fotos', () => limpiarFotosViejas());

  await auditar({ actorId: CERO, accion: 'cierre_diario', tabla: 'puntos_movimientos', registroId: CERO, datos: { ...resumen, errores } }).catch(() => {});
  const ok = Object.keys(errores).length === 0;
  return NextResponse.json({ ok, ...resumen, ...(ok ? {} : { errores }) }, { status: ok ? 200 : 500 });
}
