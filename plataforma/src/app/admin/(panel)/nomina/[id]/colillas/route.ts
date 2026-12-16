import { NextResponse, type NextRequest } from 'next/server';
import { colillasDelPeriodo, obtenerPeriodo } from '@/lib/db/nomina';
import { ETIQUETAS } from '@/lib/empleados/tipos';
import { requireAdmin } from '@/lib/guardias';
import { enmascarar, pdfColillas } from '@/lib/nomina/colilla-pdf';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Colillas en PDF: una (?liq=) o todas las del periodo. Se generan al pedirlas desde los datos guardados. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const liq = req.nextUrl.searchParams.get('liq');
  if (!UUID.test(id) || (liq && !UUID.test(liq))) return new NextResponse('No encontrado', { status: 404 });
  const periodo = await obtenerPeriodo(id);
  const colillas = periodo ? await colillasDelPeriodo(id, liq ?? undefined) : [];
  if (!periodo || !colillas.length) return new NextResponse('No encontrado', { status: 404 });
  const pdf = await pdfColillas(
    colillas.map((c) => ({
      periodo: { inicio: periodo.inicio, fin: periodo.fin },
      empleado: c.empleado,
      tipoPago: ETIQUETAS[c.tipo_pago],
      cuenta: c.cuenta?.numero ? `${ETIQUETAS[c.cuenta.banco]} ${enmascarar(c.cuenta.numero)}` : null,
      lineas: c.lineas,
      devengado: c.devengado,
      deducciones: c.deducciones,
      neto: c.neto,
      referencia: c.id.slice(0, 8),
      previa: c.estado !== 'cerrada',
    })),
  );
  const nombre = liq ? `colilla-${colillas[0].empleado.documento}-${periodo.inicio}.pdf` : `colillas-${periodo.inicio}.pdf`;
  return new NextResponse(Buffer.from(pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${nombre}"`, 'Cache-Control': 'private, no-store' },
  });
}
