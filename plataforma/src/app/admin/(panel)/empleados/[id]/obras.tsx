'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Desplegable } from '@/components/panel/desplegable';
import { Aviso, BotonPrimario, CampoSelect, CampoTexto, Etiqueta, Seccion } from '@/components/panel/ui';
import type { AsignacionFila } from '@/lib/db/proyectos';
import { formatoFecha } from '@/lib/fechas';
import { vigenteEn } from '@/lib/proyectos/equipo';
import { ETIQUETAS_PROYECTO, ROLES } from '@/lib/proyectos/tipos';
import type { EstadoFormulario } from '../estado-formulario';
import { asignarObra, cancelarObra, terminarObra } from './acciones';

const Terminar = ({ empleadoId, asignacionId, hoy }: { empleadoId: string; asignacionId: string; hoy: string }) => {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(terminarObra.bind(null, empleadoId, asignacionId), {});
  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className="text-xs text-red-700 underline">
        Terminar
      </button>
    );
  }
  return (
    <form action={accion} className="flex flex-wrap items-center gap-2">
      <label className="text-xs text-neutral-600">
        Último día <input type="date" name="hasta" defaultValue={hoy} className="ml-1 rounded border border-neutral-300 px-2 py-1 text-xs" />
      </label>
      <BotonPrimario pendiente="…">Confirmar</BotonPrimario>
      <button type="button" onClick={() => setAbierto(false)} className="text-xs underline">Cancelar</button>
      {estado.error || estado.errores?.hasta ? <span className="text-xs text-red-600">{estado.error ?? estado.errores?.hasta}</span> : null}
    </form>
  );
};

export const SeccionObras = ({
  empleadoId,
  asignaciones,
  obras,
  hoy,
  activo,
  errorAlCrear,
}: {
  empleadoId: string;
  asignaciones: AsignacionFila[];
  obras: { id: string; nombre: string }[];
  hoy: string;
  activo: boolean;
  errorAlCrear: boolean;
}) => {
  const actual = asignaciones.find((a) => vigenteEn(a, hoy));
  const programadas = asignaciones.filter((a) => a.desde > hoy).sort((a, b) => a.desde.localeCompare(b.desde));
  const historial = asignaciones.filter((a) => a !== actual && !programadas.includes(a));
  return (
    <Seccion
      titulo="Obras"
      descripcion="Una obra por día. La tablet de cada obra solo muestra a sus asignados; mover a otra obra cierra la anterior el día previo."
    >
      {errorAlCrear ? <Aviso>El empleado se creó, pero no se pudo asignar la obra. Asígnala aquí.</Aviso> : null}

      {actual ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-sm">
          <span>
            <span className="text-neutral-500">Hoy en </span>
            <Link href={`/proyectos/${actual.proyecto_id}`} className="font-medium text-marca hover:underline">{actual.nombre}</Link>{' '}
            {actual.rol === 'encargado' ? <Etiqueta color="marca">Encargado</Etiqueta> : null}
            <span className="ml-2 text-neutral-500">
              desde {formatoFecha(actual.desde)}
              {actual.hasta ? ` hasta ${formatoFecha(actual.hasta)}` : ''}
            </span>
          </span>
          <Terminar empleadoId={empleadoId} asignacionId={actual.id} hoy={hoy} />
        </div>
      ) : (
        <p className="mb-4 text-sm text-neutral-500">Sin obra asignada hoy: no aparece en ninguna tablet y no se le cuentan ausencias.</p>
      )}

      {programadas.length > 0 ? (
        <div className="mb-4">
          <p className="mb-1 text-sm font-medium text-neutral-700">Programadas</p>
          <ul className="divide-y divide-neutral-100 rounded-xl border border-dashed border-neutral-300">
            {programadas.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <span>
                  {a.nombre} · {ETIQUETAS_PROYECTO[a.rol]} · empieza {formatoFecha(a.desde)}
                </span>
                <form action={cancelarObra.bind(null, empleadoId, a.id)}>
                  <button type="submit" className="text-xs text-red-700 underline">Cancelar</button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {activo ? (
        <Desplegable boton={actual ? 'Mover a otra obra' : 'Asignar obra'} accion={asignarObra.bind(null, empleadoId)} enviar={actual ? 'Mover' : 'Asignar'}>
          {(estado) => (
            <div className="grid gap-4 sm:grid-cols-3">
              <CampoSelect
                etiqueta="Obra"
                name="proyecto_id"
                vacio="Elige…"
                opciones={obras.filter((o) => o.id !== actual?.proyecto_id).map((o) => [o.id, o.nombre])}
                defaultValue={estado.valores?.proyecto_id ?? ''}
                error={estado.errores?.proyecto_id}
              />
              <CampoTexto
                etiqueta="Desde"
                name="desde_obra"
                type="date"
                defaultValue={estado.valores?.desde_obra ?? hoy}
                error={estado.errores?.desde_obra}
                ayuda={actual ? `Su último día en ${actual.nombre} será el anterior.` : undefined}
              />
              <CampoSelect
                etiqueta="Rol"
                name="rol"
                opciones={ROLES.map((r) => [r, ETIQUETAS_PROYECTO[r]])}
                defaultValue={estado.valores?.rol ?? 'trabajador'}
                error={estado.errores?.rol}
              />
            </div>
          )}
        </Desplegable>
      ) : (
        <p className="text-sm text-neutral-500">Solo se asignan obras a empleados activos.</p>
      )}

      {historial.length > 0 ? (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-neutral-600">Historial ({historial.length})</summary>
          <ul className="mt-2 space-y-1 text-neutral-600">
            {historial.map((a) => (
              <li key={a.id}>
                <Link href={`/proyectos/${a.proyecto_id}`} className="hover:underline">{a.nombre}</Link> · {ETIQUETAS_PROYECTO[a.rol]} · {formatoFecha(a.desde)} →{' '}
                {a.hasta ? formatoFecha(a.hasta) : 'abierta'}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Seccion>
  );
};
