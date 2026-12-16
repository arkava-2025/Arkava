import { NextResponse } from 'next/server';
import { obtenerPeriodo, pdfDelPeriodo } from '@/lib/db/nomina';
import { colillasEmpleado } from '@/lib/db/somos';
import { requireEmpleado } from '@/lib/guardias';

/** El empleado descarga su propia colilla, solo de un periodo cerrado. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const empleado = await requireEmpleado();
  const { id } = await params;
  const propia = (await colillasEmpleado(empleado.id)).find((c) => c.id === id);
  const periodo = propia ? await obtenerPeriodo(propia.periodo_id) : null;
  const r = periodo ? await pdfDelPeriodo(periodo, propia!.id) : null;
  if (!periodo || !r) return new NextResponse('No encontrado', { status: 404 });
  return new NextResponse(Buffer.from(r.pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="colilla-${periodo.inicio}.pdf"`, 'Cache-Control': 'private, no-store' },
  });
}
