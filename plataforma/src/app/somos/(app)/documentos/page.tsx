import type { Metadata } from 'next';
import { Aviso, Tarjeta } from '@/components/somos/piezas';
import { TextoAutorizacionDatos } from '@/components/somos/autorizacion-datos';
import { autorizacionDatosVigente } from '@/lib/db/consentimientos';
import { fechaHoraBogota } from '@/lib/legal/fecha';
import { requireEmpleado } from '@/lib/guardias';

export const metadata: Metadata = { title: 'Documentos · Somos Arkava' };

export default async function DocumentosSomos() {
  const empleado = await requireEmpleado();
  const aceptada = await autorizacionDatosVigente(empleado.id);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold text-tinta">Documentos</h1>
      {aceptada ? (
        <Aviso tono="verde">
          Aceptaste esta autorización el <strong>{fechaHoraBogota(aceptada.aceptado_en)}</strong>
        </Aviso>
      ) : (
        <Aviso>Aún no has aceptado esta autorización.</Aviso>
      )}
      <Tarjeta>
        <TextoAutorizacionDatos />
      </Tarjeta>
    </div>
  );
}
