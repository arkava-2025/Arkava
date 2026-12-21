import { NextResponse, type NextRequest } from 'next/server';
import { procesarMarcacion } from '@/lib/asistencia/marcar';
import { verificarPinCedula } from '@/lib/empleados/pin';
import { buscarDispositivoPorToken, confirmarIntentoPin, reservarIntentoPin } from '@/lib/db/identidad';
import { ajustesDelDia, documentoDeEmpleado, empleadoActivo, horarioDeObra, registrarMarcacion, subirFotoMarcacion } from '@/lib/db/marcaciones';
import { sha256Hex } from '@/lib/dispositivo-token';
import { COOKIE_PORTAL } from '@/lib/portal';

export const dynamic = 'force-dynamic';

/**
 * Marcación desde la tablet. /api no pasa por el proxy de portales, así que
 * la ruta valida la tablet ella misma (cookie ark_obra). Solo se aceptan
 * peticiones del mismo origen: la cookie no debe servir desde otro sitio.
 */
export async function POST(request: NextRequest) {
  const origen = request.headers.get('origin');
  if (origen && new URL(origen).host !== request.headers.get('host')) {
    return NextResponse.json({ error: 'Origen no permitido.' }, { status: 403 });
  }

  let cuerpo: { id?: unknown; empleadoId?: unknown; pin?: unknown; foto?: unknown; horaDispositivo?: unknown; offline?: unknown; proyectoId?: unknown };
  try {
    cuerpo = await request.json();
  } catch {
    return NextResponse.json({ error: 'Marcación inválida.' }, { status: 400 });
  }

  const token = request.cookies.get(COOKIE_PORTAL.obra)?.value;
  const dispositivo = token ? await buscarDispositivoPorToken(sha256Hex(token)) : null;
  const activo = dispositivo?.activo ? dispositivo : null;
  const proyecto = activo?.proyecto_id ? await horarioDeObra(activo.proyecto_id) : null;

  const foto = typeof cuerpo.foto === 'string' ? Uint8Array.from(Buffer.from(cuerpo.foto, 'base64')) : new Uint8Array(0);

  const r = await procesarMarcacion(
    {
      id: String(cuerpo.id ?? ''),
      empleadoId: String(cuerpo.empleadoId ?? ''),
      pin: typeof cuerpo.pin === 'string' ? cuerpo.pin : undefined,
      foto,
      horaDispositivo: String(cuerpo.horaDispositivo ?? ''),
      offline: cuerpo.offline === true,
      proyectoId: typeof cuerpo.proyectoId === 'string' ? cuerpo.proyectoId : undefined,
    },
    {
      dispositivo: activo,
      proyecto,
      esActivo: empleadoActivo,
      buscarDocumento: documentoDeEmpleado,
      verificar: async (pin, documento) => verificarPinCedula(pin, documento),
      // El bloqueo por intentos es el mismo de Somos. Sin límite por IP: todo el equipo usa la IP de la tablet.
      reservarIntento: reservarIntentoPin,
      confirmarIntento: confirmarIntentoPin,
      subirFoto: subirFotoMarcacion,
      registrar: registrarMarcacion,
      ahora: new Date(),
      ajustesDelDia,
    },
  );
  return NextResponse.json(r.cuerpo, { status: r.status });
}
