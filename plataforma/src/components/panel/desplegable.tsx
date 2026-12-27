'use client';

import { useActionState, useState, type ReactNode } from 'react';
import type { EstadoFormulario } from '@/app/admin/(panel)/empleados/estado-formulario';
import { Aviso, BotonPrimario, claseBotonAgregar, claseBotonEditar, claseBotonSecundario } from './ui';

/** El botón dice qué hace también con su color: editar en azul con lápiz, agregar en verde con "+". */
const claseDelBoton = (texto: string): string =>
  /^(Editar|Cambiar|Corregir)\b/.test(texto) ? claseBotonEditar : /^(Agregar|Nuevo|Nueva|Asignar)\b/.test(texto) ? claseBotonAgregar : claseBotonSecundario;

type Accion = (p: EstadoFormulario, fd: FormData) => Promise<EstadoFormulario>;

/** Formulario que se despliega con un botón y se cierra al guardar bien. */
export const Desplegable = ({
  boton,
  accion,
  children,
  enviar,
}: {
  boton: string;
  accion: Accion;
  children: (estado: EstadoFormulario) => ReactNode;
  enviar: string;
}) => {
  const [abierto, setAbierto] = useState(false);
  const [estado, ejecutar] = useActionState<EstadoFormulario, FormData>(async (p, fd) => {
    const r = await accion(p, fd);
    if (r.exito) setAbierto(false);
    return r;
  }, {});
  return (
    <div className="flex flex-col gap-3">
      {estado.exito && !abierto ? <Aviso tipo="exito">{estado.exito}</Aviso> : null}
      {abierto ? (
        <form action={ejecutar} className="flex flex-col gap-4 rounded-xl bg-suave/60 p-4">
          {children(estado)}
          {estado.error ? <Aviso>{estado.error}</Aviso> : null}
          <div className="flex gap-2">
            <BotonPrimario>{enviar}</BotonPrimario>
            <button type="button" onClick={() => setAbierto(false)} className={claseBotonSecundario}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div>
          <button type="button" onClick={() => setAbierto(true)} className={claseDelBoton(boton)}>
            {boton}
          </button>
        </div>
      )}
    </div>
  );
};

export const Dato = ({ etiqueta, children }: { etiqueta: string; children: ReactNode }) => (
  <div>
    <dt className="text-xs uppercase tracking-wide text-neutral-500">{etiqueta}</dt>
    <dd className="mt-0.5 text-sm text-tinta">{children || '—'}</dd>
  </div>
);

