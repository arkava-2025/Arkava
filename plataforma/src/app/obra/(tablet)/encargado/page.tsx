import { urlsFirmadas } from '@/lib/db/asistencia';
import { actividadesDeObra, encargadoHoy, historialEncargado, nombreEmpleado } from '@/lib/db/encargado';
import { equipoDeHoy } from '@/lib/db/marcaciones';
import { hoyBogota } from '@/lib/fechas';
import { requireDispositivo, sesionEncargado } from '@/lib/guardias';
import { PanelEncargado, PinEncargado } from './panel';

export const dynamic = 'force-dynamic';

export default async function ModoEncargado() {
  const dispositivo = await requireDispositivo();
  const obra = dispositivo.proyecto_nombre ?? 'Obra';
  const hoy = hoyBogota();
  const sesion = await sesionEncargado();
  if (!sesion || !dispositivo.proyecto_id) {
    const actual = dispositivo.proyecto_id ? await encargadoHoy(dispositivo.proyecto_id, hoy) : null;
    return <PinEncargado obra={obra} encargado={actual ? await nombreEmpleado(actual.id) : null} />;
  }

  const [actividades, equipo, historial, nombre] = await Promise.all([
    actividadesDeObra(dispositivo.proyecto_id),
    equipoDeHoy(dispositivo.proyecto_id, hoy),
    historialEncargado(dispositivo.proyecto_id, sesion.encargadoId),
    nombreEmpleado(sesion.encargadoId),
  ]);
  const fotos = await urlsFirmadas('obra', historial.flatMap((r) => r.fotos));
  return (
    <PanelEncargado
      obra={obra}
      encargado={nombre ?? 'Encargado'}
      hoy={hoy}
      actividades={actividades}
      equipo={equipo.filter((m) => m.asignado || m.marcoAqui)}
      historial={historial}
      fotos={fotos}
    />
  );
}
