import { actividadesDeObra, reportesDeHoy } from '@/lib/db/encargado';
import { equipoDeHoy } from '@/lib/db/marcaciones';
import { hoyBogota } from '@/lib/fechas';
import { requireDispositivo, sesionEncargado } from '@/lib/guardias';
import { PanelEncargado, PinEncargado } from './panel';

export const dynamic = 'force-dynamic';

export default async function ModoEncargado() {
  const dispositivo = await requireDispositivo();
  const obra = dispositivo.proyecto_nombre ?? 'Obra';
  const sesion = await sesionEncargado();
  if (!sesion || !dispositivo.proyecto_id) return <PinEncargado obra={obra} />;

  const hoy = hoyBogota();
  const [actividades, equipo, reportes] = await Promise.all([
    actividadesDeObra(dispositivo.proyecto_id),
    equipoDeHoy(dispositivo.proyecto_id, hoy),
    reportesDeHoy(dispositivo.proyecto_id, sesion.encargadoId, hoy),
  ]);
  return (
    <PanelEncargado obra={obra} hoy={hoy} actividades={actividades} equipo={equipo.filter((m) => m.asignado || m.marcoAqui)} reportes={reportes} />
  );
}
