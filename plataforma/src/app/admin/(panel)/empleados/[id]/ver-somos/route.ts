import { NextResponse, type NextRequest } from 'next/server';
import { auditar } from '@/lib/db/auditoria';
import { buscarEmpleadoPorId } from '@/lib/db/identidad';
import { env } from '@/lib/env';
import { requireAdmin } from '@/lib/guardias';
import { firmarPaseVista } from '@/lib/sesion-token';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Abre Somos como el empleado (solo lectura): pase de 60 s hacia el subdominio de Somos. Queda en la auditoría. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const empleado = UUID.test(id) ? await buscarEmpleadoPorId(id) : null;
  if (!empleado || empleado.estado !== 'activo') return new NextResponse('Solo se puede ver el portal de un empleado activo.', { status: 404 });
  const pase = await firmarPaseVista({ empleado: id, admin: admin.id }, env.authSecret);
  await auditar({ actorId: admin.id, accion: 'ver_somos_como_empleado', tabla: 'empleados', registroId: id });
  const host = (req.headers.get('host') ?? '').replace(/^admin\./, 'somos.');
  const destino = new URL(`/ver?t=${encodeURIComponent(pase)}`, `${req.nextUrl.protocol}//${host}`);
  return NextResponse.redirect(destino);
}
