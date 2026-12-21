'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { resolverModoEncargado } from '@/lib/asistencia/encargado';
import { ErrorNegocio } from '@/lib/asistencia/marcar';
import { validarAvanceForm, validarNovedadForm } from '@/lib/asistencia/reportes';
import { verificarPinCedula } from '@/lib/empleados/pin';
import { encargadoHoy, existeReporte, registrarAvance, registrarNovedad, subirFotoObra } from '@/lib/db/encargado';
import { confirmarIntentoPin, reservarIntentoPin } from '@/lib/db/identidad';
import { documentoDeEmpleado } from '@/lib/db/marcaciones';
import { hoyBogota } from '@/lib/fechas';
import { requireDispositivo, sesionEncargado } from '@/lib/guardias';
import { borrarCookieEncargado, guardarCookieSesion } from '@/lib/sesion';

export interface EstadoEncargado {
  error?: string;
  errores?: Record<string, string>;
  exito?: string;
  /** La sesión de 10 minutos se venció: la pantalla vuelve al PIN. */
  expirada?: boolean;
}

export const entrar = async (pin: string): Promise<EstadoEncargado> => {
  const dispositivo = await requireDispositivo();
  const r = await resolverModoEncargado(
    { pin },
    {
      dispositivo,
      encargadoHoy,
      buscarDocumento: documentoDeEmpleado,
      verificar: async (pin, documento) => verificarPinCedula(pin, documento),
      reservarIntento: reservarIntentoPin,
      confirmarIntento: confirmarIntentoPin,
      ahora: new Date(),
    },
  );
  if (!r.ok) return { error: r.error };
  await guardarCookieSesion({ sub: r.encargado.id, portal: 'encargado', v: r.encargado.sesion_version, d: dispositivo.id });
  revalidatePath('/obra/encargado');
  return { exito: 'ok' };
};

export const salir = async (): Promise<void> => {
  await borrarCookieEncargado();
  redirect('/');
};

const subirFotos = async (base: string, fotos: Uint8Array[]): Promise<string[]> => {
  const rutas = fotos.map((_, i) => `${base}/${i + 1}.jpg`);
  await Promise.all(fotos.map((f, i) => subirFotoObra(rutas[i], f)));
  return rutas;
};

export const reportarAvance = async (_p: EstadoEncargado, fd: FormData): Promise<EstadoEncargado> => {
  const sesion = await sesionEncargado();
  if (!sesion?.dispositivo.proyecto_id) return { expirada: true, error: 'La sesión de encargado se cerró. Vuelve a entrar con tu PIN.' };
  const hoy = hoyBogota();
  const r = validarAvanceForm(fd, hoy);
  if (!r.ok) return { errores: r.errores };
  const proyectoId = sesion.dispositivo.proyecto_id;
  // Un reporte que ya existe no se toca: sus fotos son evidencia.
  if (await existeReporte('avances', r.datos.id)) return { exito: 'Ese avance ya estaba registrado.' };
  try {
    const fotos = await subirFotos(`${proyectoId}/avances/${r.datos.id}`, r.datos.fotos);
    await registrarAvance({ ...r.datos, fotos, proyectoId, encargadoId: sesion.encargadoId, hoy });
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    throw e;
  }
  revalidatePath('/obra/encargado');
  return { exito: 'Avance registrado. Administración lo medirá antes de pagar.' };
};

export const reportarNovedad = async (_p: EstadoEncargado, fd: FormData): Promise<EstadoEncargado> => {
  const sesion = await sesionEncargado();
  if (!sesion?.dispositivo.proyecto_id) return { expirada: true, error: 'La sesión de encargado se cerró. Vuelve a entrar con tu PIN.' };
  const r = validarNovedadForm(fd);
  if (!r.ok) return { errores: r.errores };
  const proyectoId = sesion.dispositivo.proyecto_id;
  if (await existeReporte('novedades', r.datos.id)) return { exito: 'Esa novedad ya estaba registrada.' };
  try {
    const fotos = await subirFotos(`${proyectoId}/novedades/${r.datos.id}`, r.datos.fotos);
    await registrarNovedad({ ...r.datos, fotos, proyectoId, encargadoId: sesion.encargadoId, hoy: hoyBogota() });
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    throw e;
  }
  revalidatePath('/obra/encargado');
  return { exito: 'Novedad registrada.' };
};

/** Mientras el encargado usa la pantalla, renueva sus 10 minutos (las páginas no pueden escribir cookies). */
export const mantenerSesion = async (): Promise<boolean> => (await sesionEncargado()) !== null;
