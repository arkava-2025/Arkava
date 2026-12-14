import type { Metadata } from 'next';
import Link from 'next/link';
import { MarcoAcceso } from '@/components/acceso';
import { requireEmpleado } from '@/lib/guardias';
import { FormularioPin } from './formulario';

export const metadata: Metadata = { title: 'Mi PIN — Somos Arkava' };

export default async function MiPin() {
  const empleado = await requireEmpleado();
  return (
    <MarcoAcceso
      titulo={empleado.pin_temporal ? 'Elige tu PIN' : 'Cambiar mi PIN'}
      subtitulo={
        empleado.pin_temporal
          ? 'El PIN que te dieron es temporal. Elige uno de 4 dígitos que solo tú sepas: es el mismo con el que marcas en la tablet.'
          : 'Es el mismo con el que marcas en la tablet. Al cambiarlo se cierra tu sesión en otros celulares.'
      }
    >
      <FormularioPin temporal={empleado.pin_temporal} />
      <p className="mt-4 text-xs text-neutral-500">No uses números seguidos (1234), repetidos (0000) ni el final de tu cédula.</p>
      {empleado.pin_temporal ? null : (
        <Link href="/" className="mt-4 block text-center text-sm text-marca underline">
          Volver
        </Link>
      )}
    </MarcoAcceso>
  );
}
