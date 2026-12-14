import { NextResponse } from 'next/server';
import { urlDocumento } from '@/lib/db/llamados';
import { solicitudPorId } from '@/lib/db/solicitudes';
import { requireAdmin } from '@/lib/guardias';

/** Abre el soporte de una incapacidad con una URL firmada al momento. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new NextResponse('No encontrado', { status: 404 });
  const url = await urlDocumento((await solicitudPorId('incapacidad', id))?.soporte_path ?? null);
  if (!url) return new NextResponse('No encontrado', { status: 404 });
  return NextResponse.redirect(url);
}
