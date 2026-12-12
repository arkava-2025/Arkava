import { NextResponse } from 'next/server';
import { auditar } from '@/lib/db/auditoria';
import { ejecutarCierre, ventanaDeCierre } from '@/lib/db/cierre';
import { hoyBogota } from '@/lib/fechas';

/**
 * Cierre diario (01:00 de Bogotá = 06:00 UTC): recalcula los últimos 7 días
 * cerrados, porque las marcaciones sin internet pueden llegar hasta 7 días
 * después. Es idempotente: correrlo dos veces deja el mismo resultado.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: Request) {
  const esperado = process.env.CRON_SECRET;
  if (!esperado || request.headers.get('authorization') !== `Bearer ${esperado}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }
  const fechas = ventanaDeCierre(hoyBogota());
  const jornadas = await ejecutarCierre(fechas);
  await auditar({
    actorId: '00000000-0000-0000-0000-000000000000',
    accion: 'cierre_diario',
    tabla: 'puntos_movimientos',
    registroId: '00000000-0000-0000-0000-000000000000',
    datos: { desde: fechas[fechas.length - 1], hasta: fechas[0], jornadas },
  }).catch(() => {});
  return NextResponse.json({ ok: true, jornadas, desde: fechas[fechas.length - 1], hasta: fechas[0] });
}
