import { NextResponse, type NextRequest } from 'next/server';
import { obtenerLlamado, urlDocumento } from '@/lib/db/llamados';
import { requireAdmin } from '@/lib/guardias';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Abre el memorando o el firmado con una URL temporal recién firmada (no caduca en la página). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) return new NextResponse('No encontrado', { status: 404 });
  const l = await obtenerLlamado(id);
  const ruta = req.nextUrl.searchParams.get('tipo') === 'firma' ? l?.firma_path : l?.documento_path;
  const url = await urlDocumento(ruta ?? null);
  if (!url) return new NextResponse('No encontrado', { status: 404 });
  return NextResponse.redirect(url);
}
