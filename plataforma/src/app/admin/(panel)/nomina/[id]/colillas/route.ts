import { NextResponse, type NextRequest } from 'next/server';
import { obtenerPeriodo, pdfDelPeriodo } from '@/lib/db/nomina';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Colillas en PDF: una (?liq=) o todas las del periodo. Se generan al pedirlas desde los datos guardados. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const liq = req.nextUrl.searchParams.get('liq');
  if (!UUID.test(id) || (liq && !UUID.test(liq))) return new NextResponse('No encontrado', { status: 404 });
  const periodo = await obtenerPeriodo(id);
  const r = periodo ? await pdfDelPeriodo(periodo, liq ?? undefined) : null;
  if (!periodo || !r) return new NextResponse('No encontrado', { status: 404 });
  const nombre = liq ? `colilla-${r.documento}-${periodo.inicio}.pdf` : `colillas-${periodo.inicio}.pdf`;
  return new NextResponse(Buffer.from(r.pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${nombre}"`, 'Cache-Control': 'private, no-store' },
  });
}
