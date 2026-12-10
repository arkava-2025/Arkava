import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

/**
 * Mantiene viva la base de datos. Supabase pausa los proyectos del plan free
 * tras 7 días sin actividad; un cron diario que consulte Postgres reinicia
 * ese contador. Si el proyecto pasa a Pro, esta ruta y el cron sobran.
 */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  // Vercel manda este header en las llamadas del cron cuando existe CRON_SECRET.
  const esperado = process.env.CRON_SECRET;
  if (!esperado || request.headers.get('authorization') !== `Bearer ${esperado}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const { error } = await supabaseAdmin().from('usuarios_admin').select('id').limit(1);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, en: new Date().toISOString() });
}
