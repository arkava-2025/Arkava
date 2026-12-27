'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Dato, Desplegable } from '@/components/panel/desplegable';
import { CampoDinero } from '@/components/campo-dinero';
import { Aviso, BotonPrimario, CampoSelect, CampoTexto, Etiqueta, Seccion, claseBotonSecundario } from '@/components/panel/ui';
import { formatoCOP } from '@/lib/dinero';
import type { ActividadFila, FichaProyecto, ProyectoActividadFila } from '@/lib/db/proyectos';
import { formatoFecha } from '@/lib/fechas';
import { equipoEnFecha } from '@/lib/proyectos/equipo';
import { describirCortes } from '@/lib/proyectos/horario';
import { ETIQUETAS_PROYECTO, ROLES } from '@/lib/proyectos/tipos';
import type { EstadoFormulario } from '../../empleados/estado-formulario';
import { CamposHorario, CamposProyecto } from '../campos';
import { agregarActividad, alternarActividad, asignar, cancelar, editarActividad, guardarDatos, guardarHorario, terminar } from './acciones';

const comoTexto = (o: object) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v == null ? '' : String(v)]));

export const SeccionDatosObra = ({ ficha }: { ficha: FichaProyecto }) => {
  const p = ficha.proyecto;
  return (
    <Seccion titulo="Datos de la obra" descripcion="Marcar la obra como Terminado cierra hoy la asignación de todo su equipo.">
      <dl className="mb-4 grid gap-4 sm:grid-cols-3">
        <Dato etiqueta="Cliente">{p.cliente}</Dato>
        <Dato etiqueta="Dirección">{p.direccion}</Dato>
        <Dato etiqueta="Tipo">{ETIQUETAS_PROYECTO[p.tipo]}</Dato>
        <Dato etiqueta="Inicio">{formatoFecha(p.fecha_inicio)}</Dato>
        <Dato etiqueta="Fin estimado">{formatoFecha(p.fecha_fin_estimada)}</Dato>
      </dl>
      <Desplegable boton="Editar datos" accion={guardarDatos.bind(null, p.id)} enviar="Guardar datos">
        {(estado) => <CamposProyecto valores={estado.valores ?? comoTexto(p)} errores={estado.errores} />}
      </Desplegable>
    </Seccion>
  );
};

export const SeccionHorarioObra = ({ ficha }: { ficha: FichaProyecto }) => {
  const p = ficha.proyecto;
  return (
    <Seccion titulo="Horario y puntualidad" descripcion={describirCortes(p)}>
      <p className="mb-4 text-sm">
        Entrada <strong>{p.hora_entrada}</strong> · Salida <strong>{p.hora_salida}</strong> · Sábado sale <strong>{p.hora_salida_sabado}</strong>
      </p>
      <Desplegable boton="Cambiar horario" accion={guardarHorario.bind(null, p.id)} enviar="Guardar horario">
        {(estado) => <CamposHorario valores={estado.valores ?? comoTexto(p)} errores={estado.errores} />}
      </Desplegable>
    </Seccion>
  );
};

const FilaActividad = ({ proyectoId, pa }: { proyectoId: string; pa: ProyectoActividadFila }) => {
  const [editando, setEditando] = useState(false);
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(async (prev, fd) => {
    const r = await editarActividad(proyectoId, pa.id, prev, fd);
    if (r.exito) setEditando(false);
    return r;
  }, {});
  if (editando) {
    return (
      <tr>
        <td colSpan={6} className="bg-suave/60 px-3 py-3">
          <form action={accion} className="grid gap-3 sm:grid-cols-4 sm:items-end">
            <CampoTexto etiqueta="Descripción" name="descripcion" defaultValue={estado.valores?.descripcion ?? pa.descripcion ?? ''} />
            <CampoTexto etiqueta={`Meta (${ETIQUETAS_PROYECTO[pa.unidad]})`} name="cantidad_meta" inputMode="decimal" defaultValue={estado.valores?.cantidad_meta ?? pa.cantidad_meta ?? ''} error={estado.errores?.cantidad_meta} />
            <CampoDinero etiqueta="Valor unitario" name="valor_unitario" defaultValue={estado.valores?.valor_unitario ?? pa.valor_unitario ?? ''} error={estado.errores?.valor_unitario} />
            <div className="flex gap-2">
              <BotonPrimario>Guardar</BotonPrimario>
              <button type="button" onClick={() => setEditando(false)} className={claseBotonSecundario}>Cancelar</button>
            </div>
            {estado.error ? <div className="sm:col-span-4"><Aviso>{estado.error}</Aviso></div> : null}
          </form>
        </td>
      </tr>
    );
  }
  return (
    <tr className={pa.activa ? '' : 'text-neutral-400'}>
      <td className="px-3 py-2 font-medium">{pa.nombre}</td>
      <td className="px-3 py-2">{pa.descripcion ?? '—'}</td>
      <td className="px-3 py-2">{ETIQUETAS_PROYECTO[pa.unidad]}</td>
      <td className="px-3 py-2 text-right tabular-nums">{pa.cantidad_meta ?? '—'}</td>
      <td className="px-3 py-2 text-right tabular-nums">
        {pa.valor_unitario === null ? <span className="text-atencion-tinta">Por definir</span> : formatoCOP(pa.valor_unitario)}
      </td>
      <td className="px-3 py-2 text-right">
        <button type="button" onClick={() => setEditando(true)} className="accion accion-editar text-xs">Editar</button>
        <form action={alternarActividad.bind(null, proyectoId, pa.id, !pa.activa)} className="ml-3 inline">
          <button type="submit" className="text-xs text-neutral-500 underline">{pa.activa ? 'Desactivar' : 'Activar'}</button>
        </form>
      </td>
    </tr>
  );
};

export const SeccionActividadesObra = ({ ficha, catalogo }: { ficha: FichaProyecto; catalogo: ActividadFila[] }) => {
  const id = ficha.proyecto.id;
  const disponibles = catalogo.filter((a) => a.activa);
  return (
    <Seccion titulo="Actividades y destajo" descripcion="Valor unitario propio de esta obra. El encargado reporta cantidades sin ver precios.">
      {ficha.actividades.length > 0 ? (
        <div className="mb-4 overflow-x-auto rounded-xl border border-neutral-200">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Actividad</th>
                <th className="px-3 py-2 text-left font-medium">Descripción</th>
                <th className="px-3 py-2 text-left font-medium">Unidad</th>
                <th className="px-3 py-2 text-right font-medium">Meta</th>
                <th className="px-3 py-2 text-right font-medium">Valor unitario</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {ficha.actividades.map((pa) => (
                <FilaActividad key={pa.id} proyectoId={id} pa={pa} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mb-4 text-sm text-neutral-500">Sin actividades.</p>
      )}
      {disponibles.length === 0 ? (
        <p className="text-sm text-neutral-500">
          Primero crea actividades en el <Link href="/actividades" className="text-marca underline">catálogo</Link>.
        </p>
      ) : (
        <Desplegable boton="Agregar actividad" accion={agregarActividad.bind(null, id)} enviar="Agregar">
          {(estado) => (
            <div className="grid gap-4 sm:grid-cols-4">
              <CampoSelect
                etiqueta="Actividad"
                name="actividad_id"
                vacio="Elige…"
                opciones={disponibles.map((a) => [a.id, `${a.nombre} (${ETIQUETAS_PROYECTO[a.unidad]})`])}
                defaultValue={estado.valores?.actividad_id ?? ''}
                error={estado.errores?.actividad_id}
              />
              <CampoTexto etiqueta="Descripción (opcional)" name="descripcion" placeholder="Ej. piso 2" defaultValue={estado.valores?.descripcion} />
              <CampoTexto etiqueta="Meta (opcional)" name="cantidad_meta" inputMode="decimal" defaultValue={estado.valores?.cantidad_meta} error={estado.errores?.cantidad_meta} />
              <CampoDinero etiqueta="Valor unitario" name="valor_unitario" placeholder="Vacío = por definir" defaultValue={estado.valores?.valor_unitario} error={estado.errores?.valor_unitario} />
            </div>
          )}
        </Desplegable>
      )}
    </Seccion>
  );
};

const TerminarAsignacion = ({ proyectoId, asignacionId, hoy }: { proyectoId: string; asignacionId: string; hoy: string }) => {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(terminar.bind(null, proyectoId, asignacionId), {});
  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className="accion accion-peligro text-xs">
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
      {estado.error || estado.errores?.hasta ? <span className="text-xs text-alerta">{estado.error ?? estado.errores?.hasta}</span> : null}
    </form>
  );
};

export const SeccionEquipoObra = ({
  ficha,
  empleados,
  hoy,
}: {
  ficha: FichaProyecto;
  empleados: { id: string; nombre: string; obraActual: string | null }[];
  hoy: string;
}) => {
  const id = ficha.proyecto.id;
  const equipo = equipoEnFecha(ficha.asignaciones, hoy);
  const programadas = ficha.asignaciones.filter((a) => a.desde > hoy).sort((a, b) => a.desde.localeCompare(b.desde));
  const historial = ficha.asignaciones.filter((a) => !equipo.includes(a) && !programadas.includes(a));
  const terminada = ficha.proyecto.estado === 'terminado';
  return (
    <Seccion titulo="Equipo" descripcion="Un empleado está en una sola obra por día; asignarlo aquí cierra su obra anterior el día previo.">
      {equipo.length > 0 ? (
        <ul className="mb-4 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
          {equipo.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span>
                <Link href={`/empleados/${a.empleado_id}`} className="font-medium text-marca hover:underline">{a.nombre}</Link>{' '}
                {a.rol === 'encargado' ? <Etiqueta color="marca">Encargado</Etiqueta> : null}
                <span className="ml-2 text-neutral-500">desde {formatoFecha(a.desde)}{a.hasta ? ` hasta ${formatoFecha(a.hasta)}` : ''}</span>
              </span>
              <TerminarAsignacion proyectoId={id} asignacionId={a.id} hoy={hoy} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-neutral-500">Nadie asignado hoy.</p>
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
                <form action={cancelar.bind(null, id, a.id)}>
                  <button type="submit" className="accion accion-peligro text-xs">Cancelar</button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {terminada ? (
        <p className="text-sm text-neutral-500">La obra está terminada: no se asigna equipo.</p>
      ) : (
        <Desplegable boton="Asignar empleado" accion={asignar.bind(null, id)} enviar="Asignar">
          {(estado) => (
            <div className="grid gap-4 sm:grid-cols-3">
              <CampoSelect
                etiqueta="Empleado"
                name="empleado_id"
                vacio="Elige…"
                opciones={empleados.map((e) => [e.id, e.obraActual ? `${e.nombre} — hoy en ${e.obraActual}` : `${e.nombre} — sin obra`])}
                defaultValue={estado.valores?.empleado_id ?? ''}
                error={estado.errores?.empleado_id}
              />
              <CampoTexto etiqueta="Desde" name="desde" type="date" defaultValue={estado.valores?.desde ?? hoy} error={estado.errores?.desde} />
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
      )}

      {historial.length > 0 ? (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-neutral-600">Historial ({historial.length})</summary>
          <ul className="mt-2 space-y-1 text-neutral-600">
            {historial.map((a) => (
              <li key={a.id}>
                {a.nombre} · {ETIQUETAS_PROYECTO[a.rol]} · {formatoFecha(a.desde)} → {a.hasta ? formatoFecha(a.hasta) : 'abierta'}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Seccion>
  );
};
