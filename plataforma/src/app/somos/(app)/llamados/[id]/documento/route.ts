import { NextResponse } from 'next/server';
import { llamadosEmpleado } from '@/lib/db/somos';
import { urlDocumento } from '@/lib/db/llamados';
import { requireEmpleado } from '@/lib/guardias';

/** El empleado abre su propio memorando (solo emitidos o firmados, solo los suyos). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const empleado = await requireEmpleado();
  const { id } = await params;
  const propio = (await llamadosEmpleado(empleado.id)).find((l) => l.id === id);
  const url = await urlDocumento(propio?.documento_path ?? null);
  if (!url) return new NextResponse('No encontrado', { status: 404 });
  return NextResponse.redirect(url);
}
