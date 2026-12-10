'use client';

import { useActionState, useState } from 'react';
import { Aviso, BotonPrimario, CampoSelect, CampoTexto, Etiqueta, Seccion, claseBotonSecundario } from '@/components/panel/ui';
import type { ActividadFila } from '@/lib/db/proyectos';
import { ETIQUETAS_PROYECTO, UNIDADES } from '@/lib/proyectos/tipos';
import type { EstadoFormulario } from '../empleados/estado-formulario';
import { alternar, crear, renombrar } from './acciones';

const opcionesUnidad = UNIDADES.map((u) => [u, ETIQUETAS_PROYECTO[u]] as [string, string]);

const Fila = ({ a }: { a: ActividadFila }) => {
  const [editando, setEditando] = useState(false);
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(async (p, fd) => {
    const r = await renombrar(a.id, p, fd);
    if (r.exito) setEditando(false);
    return r;
  }, {});
  if (editando) {
    return (
      <li className="px-3 py-3">
        <form action={accion} className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
          <CampoTexto etiqueta="Nombre" name="nombre" defaultValue={estado.valores?.nombre ?? a.nombre} error={estado.errores?.nombre} />
          <CampoSelect etiqueta="Unidad" name="unidad" opciones={opcionesUnidad} defaultValue={estado.valores?.unidad ?? a.unidad} />
          <div className="flex gap-2">
            <BotonPrimario>Guardar</BotonPrimario>
            <button type="button" onClick={() => setEditando(false)} className={claseBotonSecundario}>Cancelar</button>
          </div>
          {estado.error ? <div className="sm:col-span-3"><Aviso>{estado.error}</Aviso></div> : null}
        </form>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <span className={a.activa ? '' : 'text-neutral-400'}>
        <strong className="font-medium">{a.nombre}</strong> · {ETIQUETAS_PROYECTO[a.unidad]} {a.activa ? null : <Etiqueta>Inactiva</Etiqueta>}
      </span>
      <span className="flex gap-3">
        <button type="button" onClick={() => setEditando(true)} className="text-xs text-marca underline">Editar</button>
        <form action={alternar.bind(null, a.id, !a.activa)}>
          <button type="submit" className="text-xs text-neutral-500 underline">{a.activa ? 'Desactivar' : 'Activar'}</button>
        </form>
      </span>
    </li>
  );
};

export const CatalogoActividades = ({ actividades }: { actividades: ActividadFila[] }) => {
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(crear, {});
  return (
    <div className="flex flex-col gap-5">
      <Seccion titulo="Nueva actividad" descripcion="Después se agrega a cada obra con su propio valor unitario.">
        <form action={accion} className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
          <CampoTexto etiqueta="Nombre" name="nombre" placeholder="Ej. Pintura de muros" defaultValue={estado.valores?.nombre} error={estado.errores?.nombre} required />
          <CampoSelect etiqueta="Unidad" name="unidad" opciones={opcionesUnidad} defaultValue={estado.valores?.unidad ?? 'm2'} error={estado.errores?.unidad} />
          <BotonPrimario>Agregar</BotonPrimario>
          {estado.error ? <div className="sm:col-span-3"><Aviso>{estado.error}</Aviso></div> : null}
          {estado.exito ? <div className="sm:col-span-3"><Aviso tipo="exito">{estado.exito}</Aviso></div> : null}
        </form>
      </Seccion>
      <Seccion titulo={`Catálogo (${actividades.length})`}>
        {actividades.length === 0 ? (
          <p className="text-sm text-neutral-500">Aún no hay actividades.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
            {actividades.map((a) => (
              <Fila key={a.id} a={a} />
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  );
};
