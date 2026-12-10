'use client';

import { useActionState, useState, type ReactNode } from 'react';
import {
  Aviso,
  BotonPeligro,
  BotonPrimario,
  CampoSelect,
  CampoTexto,
  Etiqueta,
  Seccion,
  claseBotonSecundario,
} from '@/components/panel/ui';
import { formatoCOP } from '@/lib/dinero';
import type { ContratoFila, FichaEmpleado, HorarioFila, TarifaFila } from '@/lib/db/empleados';
import { enmascararCuenta, ETIQUETA_PIN, horarioVigente, type EstadoPin } from '@/lib/empleados/ficha';
import { DIAS_SEMANA, ETIQUETAS, TIPOS_CONTRATO, TIPOS_PAGO, type TipoPago } from '@/lib/empleados/tipos';
import { formatoFecha } from '@/lib/fechas';
import { CamposCuenta, CamposTarifa } from '../campos-pago';
import { CamposPersonales } from '../campos-personales';
import type { EstadoFormulario } from '../estado-formulario';
import {
  crearContrato,
  crearHorario,
  crearTarifa,
  finalizarHorario,
  generarNuevoPin,
  guardarCuentaPago,
  guardarDatosPersonales,
  guardarTipoPago,
  reactivar,
  retirar,
  type EstadoPinAccion,
} from './acciones';

type Accion = (p: EstadoFormulario, fd: FormData) => Promise<EstadoFormulario>;

/** Formulario que se despliega con un botón y se cierra al guardar bien. */
const Desplegable = ({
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
        <form action={ejecutar} className="flex flex-col gap-4 rounded-xl bg-crema/60 p-4">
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
          <button type="button" onClick={() => setAbierto(true)} className={claseBotonSecundario}>
            {boton}
          </button>
        </div>
      )}
    </div>
  );
};

const Dato = ({ etiqueta, children }: { etiqueta: string; children: ReactNode }) => (
  <div>
    <dt className="text-xs uppercase tracking-wide text-neutral-500">{etiqueta}</dt>
    <dd className="mt-0.5 text-sm text-tinta">{children || '—'}</dd>
  </div>
);

export const SeccionDatos = ({ ficha }: { ficha: FichaEmpleado }) => {
  const e = ficha.empleado;
  const accion = guardarDatosPersonales.bind(null, e.id);
  const campos = ['documento', 'nombres', 'apellidos', 'telefono', 'email', 'cargo', 'fecha_ingreso'] as const;
  const valores = Object.fromEntries(campos.map((k) => [k, e[k] ?? '']));
  return (
    <Seccion titulo="Datos personales">
      <dl className="mb-4 grid gap-4 sm:grid-cols-3">
        <Dato etiqueta="Cédula">{e.documento}</Dato>
        <Dato etiqueta="Cargo">{e.cargo}</Dato>
        <Dato etiqueta="Celular">{e.telefono}</Dato>
        <Dato etiqueta="Correo">{e.email}</Dato>
        <Dato etiqueta="Ingreso">{formatoFecha(e.fecha_ingreso)}</Dato>
      </dl>
      <Desplegable boton="Editar datos" accion={accion} enviar="Guardar datos">
        {(estado) => <CamposPersonales valores={estado.valores ?? valores} errores={estado.errores} />}
      </Desplegable>
    </Seccion>
  );
};

const FilaTarifa = ({ t, vigente }: { t: TarifaFila; vigente: boolean }) => (
  <tr className={vigente ? 'bg-crema/60 font-medium' : 'text-neutral-600'}>
    <td className="px-3 py-2">
      {formatoFecha(t.vigente_desde)} {vigente ? <Etiqueta color="marca">Vigente</Etiqueta> : null}
    </td>
    <td className="px-3 py-2 text-right tabular-nums">{formatoCOP(t.diaria)}</td>
    <td className="px-3 py-2 text-right tabular-nums">{t.hora_extra === null ? 'Por ley' : formatoCOP(t.hora_extra)}</td>
    <td className="px-3 py-2 text-right tabular-nums">{t.dominical === null ? 'Por ley' : formatoCOP(t.dominical)}</td>
    <td className="px-3 py-2 text-right tabular-nums">{t.festivo === null ? 'Por ley' : formatoCOP(t.festivo)}</td>
    <td className="px-3 py-2 text-right tabular-nums">{formatoCOP(t.auxilio_transporte_dia)}</td>
  </tr>
);

export const SeccionPago = ({ ficha, vigenteId, hoy }: { ficha: FichaEmpleado; vigenteId: string | null; hoy: string }) => {
  const id = ficha.empleado.id;
  const [tipoEstado, accionTipo] = useActionState<EstadoFormulario, FormData>(guardarTipoPago.bind(null, id), {});
  return (
    <Seccion titulo="Pago" descripcion="Las tarifas no se editan: se agrega una nueva con su fecha de vigencia.">
      <form action={accionTipo} className="mb-5 flex flex-wrap items-end gap-3">
        <div className="w-48">
          <CampoSelect
            etiqueta="Tipo de pago"
            name="tipo_pago"
            opciones={TIPOS_PAGO.map((t) => [t, ETIQUETAS[t]])}
            defaultValue={ficha.empleado.tipo_pago}
            error={tipoEstado.errores?.tipo_pago}
          />
        </div>
        <BotonPrimario>Cambiar</BotonPrimario>
        {tipoEstado.exito ? <span className="text-sm text-emerald-700">{tipoEstado.exito}</span> : null}
      </form>

      {ficha.tarifas.length > 0 ? (
        <div className="mb-4 overflow-x-auto rounded-xl border border-neutral-200">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Vigente desde</th>
                <th className="px-3 py-2 text-right font-medium">Diaria</th>
                <th className="px-3 py-2 text-right font-medium">Hora extra</th>
                <th className="px-3 py-2 text-right font-medium">Dominical</th>
                <th className="px-3 py-2 text-right font-medium">Festivo</th>
                <th className="px-3 py-2 text-right font-medium">Aux. transporte</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {ficha.tarifas.map((t) => (
                <FilaTarifa key={t.id} t={t} vigente={t.id === vigenteId} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mb-4 text-sm text-neutral-500">Sin tarifas registradas.</p>
      )}

      <Desplegable boton="Nueva tarifa" accion={crearTarifa.bind(null, id)} enviar="Agregar tarifa">
        {(estado) => (
          <CamposTarifa
            tipoPago={ficha.empleado.tipo_pago as TipoPago}
            valores={estado.valores ?? { tarifa_vigente_desde: hoy }}
            errores={estado.errores}
            conFecha
          />
        )}
      </Desplegable>
    </Seccion>
  );
};

export const SeccionContrato = ({ contratos, empleadoId, hoy, retirado }: { contratos: ContratoFila[]; empleadoId: string; hoy: string; retirado: boolean }) => (
  <Seccion titulo="Contrato" descripcion="Un contrato nuevo cierra el vigente el día anterior a su inicio.">
    {contratos.length > 0 ? (
      <ul className="mb-4 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
        {contratos.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
            <span className={c.vigente ? 'font-medium' : 'text-neutral-600'}>
              {ETIQUETAS[c.tipo]} · {formatoFecha(c.fecha_inicio)} → {c.fecha_fin ? formatoFecha(c.fecha_fin) : 'sin fecha de fin'}
            </span>
            {c.vigente ? <Etiqueta color="verde">Vigente</Etiqueta> : <Etiqueta>Cerrado</Etiqueta>}
          </li>
        ))}
      </ul>
    ) : (
      <p className="mb-4 text-sm text-amber-700">Sin contrato vigente.</p>
    )}
    {retirado ? (
      <p className="text-sm text-neutral-500">Para registrar un contrato, primero reactiva al empleado.</p>
    ) : (
    <Desplegable boton="Nuevo contrato" accion={crearContrato.bind(null, empleadoId)} enviar="Registrar contrato">
      {(estado) => (
        <div className="grid gap-4 sm:grid-cols-3">
          <CampoSelect
            etiqueta="Tipo"
            name="contrato_tipo"
            opciones={TIPOS_CONTRATO.map((t) => [t, ETIQUETAS[t]])}
            defaultValue={estado.valores?.contrato_tipo ?? 'obra_labor'}
            error={estado.errores?.contrato_tipo}
          />
          <CampoTexto
            etiqueta="Inicio"
            name="contrato_fecha_inicio"
            type="date"
            defaultValue={estado.valores?.contrato_fecha_inicio ?? hoy}
            error={estado.errores?.contrato_fecha_inicio}
            required
          />
          <CampoTexto
            etiqueta="Fin (opcional)"
            name="contrato_fecha_fin"
            type="date"
            defaultValue={estado.valores?.contrato_fecha_fin}
            error={estado.errores?.contrato_fecha_fin}
          />
        </div>
      )}
    </Desplegable>
    )}
  </Seccion>
);

export const SeccionCuenta = ({ cuenta, empleadoId }: { cuenta: FichaEmpleado['cuenta']; empleadoId: string }) => {
  const [visible, setVisible] = useState(false);
  return (
    <Seccion titulo="Cuenta de pago" descripcion="Siempre a nombre del empleado.">
      {cuenta ? (
        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
          <span className="font-medium">
            {ETIQUETAS[cuenta.banco]} · {ETIQUETAS[cuenta.tipo_cuenta]}
          </span>
          <span className="tabular-nums">{visible ? cuenta.numero : enmascararCuenta(cuenta.numero)}</span>
          <button type="button" onClick={() => setVisible(!visible)} className="text-xs text-marca underline">
            {visible ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      ) : (
        <p className="mb-4 text-sm text-amber-700">Sin cuenta registrada.</p>
      )}
      <Desplegable boton={cuenta ? 'Cambiar cuenta' : 'Agregar cuenta'} accion={guardarCuentaPago.bind(null, empleadoId)} enviar="Guardar cuenta">
        {(estado) => (
          <CamposCuenta
            valores={estado.valores ?? (cuenta ? { cuenta_banco: cuenta.banco, cuenta_tipo: cuenta.tipo_cuenta, cuenta_numero: cuenta.numero } : undefined)}
            errores={estado.errores}
          />
        )}
      </Desplegable>
    </Seccion>
  );
};

const COLOR_PIN = { sin_pin: 'ambar', temporal: 'ambar', definido: 'verde', bloqueado: 'rojo' } as const;

export const SeccionPin = ({ empleadoId, estadoPin, activo }: { empleadoId: string; estadoPin: EstadoPin; activo: boolean }) => {
  const [estado, accion] = useActionState<EstadoPinAccion, FormData>(() => generarNuevoPin(empleadoId), {});
  const [entregado, setEntregado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const mostrarPin = estado.pin && !entregado;

  return (
    <Seccion titulo="PIN" descripcion="Para marcar en la tablet de obra y entrar a Somos Arkava.">
      <div className="mb-4 flex items-center gap-2 text-sm">
        Estado: <Etiqueta color={COLOR_PIN[estadoPin]}>{ETIQUETA_PIN[estadoPin]}</Etiqueta>
      </div>
      {mostrarPin ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-marca bg-crema p-4">
          <p className="text-sm text-neutral-700">Entrégale este PIN al empleado. No se volverá a mostrar.</p>
          <p className="font-mono text-4xl font-bold tracking-[0.4em] text-marca">{estado.pin}</p>
          <button type="button" onClick={() => setEntregado(true)} className={claseBotonSecundario}>
            Ya lo entregué
          </button>
        </div>
      ) : !activo ? (
        <p className="text-sm text-neutral-500">El empleado no está activo.</p>
      ) : confirmar ? (
        <form
          action={(fd) => {
            setEntregado(false);
            setConfirmar(false);
            accion(fd);
          }}
          className="flex flex-wrap items-center gap-3 rounded-xl bg-crema/60 p-4 text-sm"
        >
          <span>
            {estadoPin === 'sin_pin'
              ? '¿Generar el PIN del empleado?'
              : 'El PIN actual dejará de servir y se cerrarán sus sesiones abiertas. ¿Continuar?'}
          </span>
          <BotonPrimario pendiente="Generando…">Sí, generar</BotonPrimario>
          <button type="button" onClick={() => setConfirmar(false)} className={claseBotonSecundario}>
            Cancelar
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setConfirmar(true)} className={claseBotonSecundario}>
          {estadoPin === 'sin_pin' ? 'Generar PIN' : 'Restablecer PIN'}
        </button>
      )}
      {estado.error ? <div className="mt-3"><Aviso>{estado.error}</Aviso></div> : null}
    </Seccion>
  );
};

const diasTexto = (dias: number[]) => DIAS_SEMANA.filter(([n]) => dias.includes(n)).map(([, t]) => t).join(', ');

export const SeccionHorarios = ({ horarios, empleadoId, hoy }: { horarios: HorarioFila[]; empleadoId: string; hoy: string }) => (
  <Seccion titulo="Horarios especiales" descripcion="Mientras estén vigentes, no se restan puntos por entrar o salir en ese horario.">
    {horarios.length > 0 ? (
      <ul className="mb-4 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
        {horarios.map((h) => {
          const vigente = horarioVigente(h, hoy);
          return (
            <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className={vigente ? '' : 'text-neutral-500'}>
                <strong className="font-medium">{diasTexto(h.dias_semana)}</strong>
                {h.hora_entrada ? ` · entra ${h.hora_entrada.slice(0, 5)}` : ''}
                {h.hora_salida ? ` · sale ${h.hora_salida.slice(0, 5)}` : ''} · {h.motivo} · {formatoFecha(h.desde)} →{' '}
                {h.hasta ? formatoFecha(h.hasta) : 'indefinido'}
              </span>
              {vigente || h.desde > hoy ? (
                <form action={finalizarHorario.bind(null, empleadoId, h.id)}>
                  <button type="submit" className="text-xs text-red-700 underline">
                    {h.desde < hoy ? 'Terminar (deja de aplicar hoy)' : 'Cancelar'}
                  </button>
                </form>
              ) : (
                <Etiqueta>Terminado</Etiqueta>
              )}
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="mb-4 text-sm text-neutral-500">Sin horarios especiales.</p>
    )}
    <Desplegable boton="Agregar horario" accion={crearHorario.bind(null, empleadoId)} enviar="Agregar horario">
      {(estado) => (
        <>
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-neutral-700">Días</legend>
            <div className="flex flex-wrap gap-2">
              {DIAS_SEMANA.map(([n, t]) => (
                <label key={n} className="flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2 py-1 text-sm">
                  <input type="checkbox" name="dias" value={n} /> {t}
                </label>
              ))}
            </div>
            {estado.errores?.dias ? <span className="text-xs text-red-600">{estado.errores.dias}</span> : null}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <CampoTexto etiqueta="Entra a las" name="hora_entrada" type="time" defaultValue={estado.valores?.hora_entrada} error={estado.errores?.hora_entrada} />
            <CampoTexto etiqueta="Sale a las" name="hora_salida" type="time" defaultValue={estado.valores?.hora_salida} error={estado.errores?.hora_salida} />
            <CampoTexto etiqueta="Desde" name="desde" type="date" defaultValue={estado.valores?.desde ?? hoy} error={estado.errores?.desde} />
            <CampoTexto etiqueta="Hasta (opcional)" name="hasta" type="date" defaultValue={estado.valores?.hasta} error={estado.errores?.hasta} />
          </div>
          <CampoTexto etiqueta="Motivo" name="motivo" placeholder="Ej. estudia los martes y jueves" defaultValue={estado.valores?.motivo} error={estado.errores?.motivo} required />
        </>
      )}
    </Desplegable>
  </Seccion>
);

export const SeccionRetiro = ({ ficha, hoy }: { ficha: FichaEmpleado; hoy: string }) => {
  const e = ficha.empleado;
  const [estado, accion] = useActionState<EstadoFormulario, FormData>(retirar.bind(null, e.id), {});
  const [abierto, setAbierto] = useState(false);

  if (e.estado === 'retirado') {
    return (
      <Seccion titulo="Retiro">
        <p className="mb-3 text-sm">
          Retirado el {formatoFecha(e.fecha_retiro)}. Motivo: {e.motivo_retiro ?? '—'}
        </p>
        {abierto ? (
          <form action={reactivar.bind(null, e.id)} className="flex flex-col gap-3 rounded-xl bg-crema/60 p-4 text-sm">
            <p>
              Al reactivarlo vuelve a la lista de activos. No tendrá contrato vigente ni PIN: regístrale un contrato y
              genérale un PIN nuevo. El registro de este retiro se conserva.
            </p>
            <div className="flex gap-2">
              <BotonPrimario pendiente="Reactivando…">Sí, reactivar</BotonPrimario>
              <button type="button" onClick={() => setAbierto(false)} className={claseBotonSecundario}>
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setAbierto(true)} className={claseBotonSecundario}>
            Reactivar empleado
          </button>
        )}
      </Seccion>
    );
  }

  return (
    <Seccion titulo="Retiro" descripcion="Retirar no borra nada: cierra el contrato vigente, sus sesiones y su PIN. El historial se conserva.">
      {e.fecha_retiro ? (
        <p className="mb-3 text-sm text-neutral-500">
          Último retiro: {formatoFecha(e.fecha_retiro)} · {e.motivo_retiro ?? '—'}
        </p>
      ) : null}
      {abierto ? (
        <form action={accion} className="flex flex-col gap-4 rounded-xl border border-red-200 bg-red-50/50 p-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <CampoTexto etiqueta="Fecha de retiro" name="fecha" type="date" max={hoy} defaultValue={estado.valores?.fecha ?? hoy} error={estado.errores?.fecha} required />
            <div className="sm:col-span-2">
              <CampoTexto etiqueta="Motivo" name="motivo" defaultValue={estado.valores?.motivo} error={estado.errores?.motivo} required />
            </div>
          </div>
          {estado.error ? <Aviso>{estado.error}</Aviso> : null}
          <div className="flex gap-2">
            <BotonPeligro pendiente="Retirando…">Confirmar retiro</BotonPeligro>
            <button type="button" onClick={() => setAbierto(false)} className={claseBotonSecundario}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAbierto(true)} className="text-sm font-medium text-red-700 underline">
          Retirar empleado
        </button>
      )}
    </Seccion>
  );
};
