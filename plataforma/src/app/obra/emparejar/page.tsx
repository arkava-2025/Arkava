import type { Metadata } from 'next';
import { MarcoAcceso } from '@/components/acceso';
import { FormularioEmparejar } from './formulario';

export const metadata: Metadata = { title: 'Emparejar tablet — Arkava Obra' };

export default function Emparejar() {
  return (
    <MarcoAcceso titulo="Tablet de obra" subtitulo="Digita el código que generó administración. Vence a los 15 minutos.">
      <FormularioEmparejar />
    </MarcoAcceso>
  );
}
