import { NextResponse, type NextRequest } from 'next/server';
import { buscarAdminPorId, buscarEmpleadoPorId } from '@/lib/db/identidad';
import { env } from '@/lib/env';
import { guardarCookieSesion } from '@/lib/sesion';
import { verificarPaseVista } from '@/lib/sesion-token';

/** Recibe el pase de admin y abre Somos como el empleado, en solo lectura por una hora. */
export async function GET(req: NextRequest) {
  // La URL interna pierde el subdominio tras la reescritura del proxy: se usa el host real.
  const base = `${req.nextUrl.protocol}//${req.headers.get('host')}`;
  const pase = await verificarPaseVista(req.nextUrl.searchParams.get('t'), env.authSecret);
  const [empleado, admin] = pase ? await Promise.all([buscarEmpleadoPorId(pase.empleado), buscarAdminPorId(pase.admin)]) : [null, null];
  if (!pase || !empleado || empleado.estado !== 'activo' || !admin?.activo) return NextResponse.redirect(new URL('/login', base));
  await guardarCookieSesion({ sub: empleado.id, portal: 'somos', v: empleado.sesion_version, a: admin.id });
  return NextResponse.redirect(new URL('/', base));
}
