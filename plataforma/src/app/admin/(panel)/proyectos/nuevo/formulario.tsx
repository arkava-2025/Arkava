'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Aviso, BotonPrimario, Seccion, claseBotonSecundario } from '@/components/panel/ui';
import type { EstadoFormulario } from '../../empleados/estado-formulario';
import { CamposHorario, CamposProyecto } from '../campos';
import { crear } from './acciones';

export const FormularioNuevaObra = () => {
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(crear, {});
  return (
    <form action={accion} className="flex flex-col gap-5">
      <Seccion titulo="Datos de la obra" descripcion="El código (ARK-año-número) se asigna solo.">
        <CamposProyecto valores={estado.valores} errores={estado.errores} />
      </Seccion>
      <Seccion titulo="Horario y puntualidad" descripcion="Minutos contados desde la hora de entrada.">
        <CamposHorario valores={estado.valores} errores={estado.errores} />
      </Seccion>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      {estado.errores ? <Aviso>Revisa los campos marcados.</Aviso> : null}
      <div className="flex gap-3">
        <BotonPrimario pendiente="Creando…">Crear obra</BotonPrimario>
        <Link href="/proyectos" className={claseBotonSecundario}>
          Cancelar
        </Link>
      </div>
    </form>
  );
};
