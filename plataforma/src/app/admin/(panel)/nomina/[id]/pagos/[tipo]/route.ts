import { NextResponse } from 'next/server';
import { auditar } from '@/lib/db/auditoria';
import { colillasDelPeriodo, obtenerPeriodo } from '@/lib/db/nomina';
import { requireAdmin } from '@/lib/guardias';
import { agruparPagos, csvBancolombia, csvNequi, csvOtros, referenciaPago } from '@/lib/nomina/pagos';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIPOS = ['bancolombia', 'nequi', 'otros'] as const;

/** Archivo de pago de un periodo cerrado. Lleva números de cuenta: se genera al descargar y no se guarda. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; tipo: string }> }) {
  const admin = await requireAdmin();
  const { id, tipo } = await params;
  if (!UUID.test(id) || !TIPOS.includes(tipo as (typeof TIPOS)[number])) return new NextResponse('No encontrado', { status: 404 });
  const periodo = await obtenerPeriodo(id);
  if (!periodo) return new NextResponse('No encontrado', { status: 404 });
  if (periodo.estado !== 'cerrado' && periodo.estado !== 'pagado') return new NextResponse('Cierra el periodo antes de descargar los pagos.', { status: 409 });
  const g = agruparPagos(
    (await colillasDelPeriodo(id)).map((c) => ({ documento: c.empleado.documento, nombre: c.empleado.nombre, banco: c.cuenta?.banco ?? null, tipo_cuenta: c.cuenta?.tipo_cuenta ?? null, numero: c.cuenta?.numero ?? null, neto: c.neto })),
  );
  const referencia = referenciaPago(periodo.inicio, periodo.fin);
  const contenido = tipo === 'bancolombia' ? csvBancolombia(g.bancolombia, referencia) : tipo === 'nequi' ? csvNequi(g.nequi, referencia) : csvOtros(g.otros);
  // Solo cuántas filas y el total: nunca números de cuenta.
  const filas = tipo === 'bancolombia' ? g.bancolombia.length : tipo === 'nequi' ? g.nequi.length : g.otros.length;
  await auditar({ actorId: admin.id, accion: 'descargar_pagos_nomina', tabla: 'nomina_periodos', registroId: id, datos: { tipo, filas, total: g.totales[tipo as (typeof TIPOS)[number]] } }).catch(() => {});
  return new NextResponse(contenido, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="pagos-${tipo}-${periodo.inicio}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
