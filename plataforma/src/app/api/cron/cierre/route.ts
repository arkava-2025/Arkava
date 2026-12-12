import { NextResponse } from 'next/server';
import { auditar } from '@/lib/db/auditoria';
import { ejecutarCierre, fechasPorCerrar, leerParametro } from '@/lib/db/cierre';
import { guardarParametro } from '@/lib/db/puntos';
import { hoyBogota } from '@/lib/fechas';

/**
 * Cierre diario (01:00 de Bogotá = 06:00 UTC): evalúa los días que aún no se han
 * cerrado (normalmente ayer; si una noche falló, recupera hasta 7). No re-puntúa
 * días ya cerrados, así un cambio de horario o de reglas nunca se aplica hacia
 * atrás. Es idempotente: correrlo dos veces deja el mismo resultado.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: Request) {
  const esperado = process.env.CRON_SECRET;
  if (!esperado || request.headers.get('authorization') !== `Bearer ${esperado}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }
  const fechas = fechasPorCerrar(await leerParametro<string>('ultimo_cierre'), hoyBogota());
  if (fechas.length === 0) return NextResponse.json({ ok: true, jornadas: 0, mensaje: 'Nada por cerrar' });
  const jornadas = await ejecutarCierre(fechas);
  await guardarParametro('ultimo_cierre', fechas[fechas.length - 1]);
  await auditar({
    actorId: '00000000-0000-0000-0000-000000000000',
    accion: 'cierre_diario',
    tabla: 'puntos_movimientos',
    registroId: '00000000-0000-0000-0000-000000000000',
    datos: { desde: fechas[0], hasta: fechas[fechas.length - 1], jornadas },
  }).catch(() => {});
  return NextResponse.json({ ok: true, jornadas, desde: fechas[0], hasta: fechas[fechas.length - 1] });
}
