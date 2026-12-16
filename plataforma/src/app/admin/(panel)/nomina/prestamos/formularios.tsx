'use client';

import { useActionState, useState } from 'react';
import { Aviso, BotonPrimario, CampoSelect, CampoTexto } from '@/components/panel/ui';
import { formatoCOP } from '@/lib/dinero';
import { abonar, actualizarCuota, anular, confirmarSaldos, crear, previsualizarSaldos, type EstadoPrestamo, type EstadoSaldos } from './acciones';

const Mensaje = ({ e }: { e: EstadoPrestamo }) => (e.error ? <Aviso>{e.error}</Aviso> : e.exito ? <Aviso tipo="exito">{e.exito}</Aviso> : null);
const TIPOS: [string, string][] = [
  ['prestamo', 'Préstamo'],
  ['adelanto', 'Adelanto'],
  ['arriendo', 'Arriendo'],
];

export const FormPrestamo = ({ empleados, hoy }: { empleados: [string, string][]; hoy: string }) => {
  const [estado, accion] = useActionState<EstadoPrestamo, FormData>(crear, {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <CampoSelect etiqueta="Empleado" name="empleado_id" vacio="Elige…" opciones={empleados} defaultValue="" required />
        <CampoSelect etiqueta="Tipo" name="tipo" opciones={TIPOS} defaultValue="prestamo" />
        <CampoTexto etiqueta="Monto" name="monto" inputMode="numeric" placeholder="Ej. 300.000" required />
        <CampoTexto etiqueta="Cuota por catorcena" name="cuota" inputMode="numeric" ayuda="Vacía = se descuenta todo en la siguiente nómina" />
        <CampoTexto etiqueta="Cobrar desde" name="cobrar_desde" type="date" defaultValue={hoy} required ayuda="Se descuenta en la nómina que termina desde esta fecha" />
        <CampoTexto etiqueta="Motivo" name="motivo" maxLength={120} required />
      </div>
      <div><BotonPrimario>Registrar</BotonPrimario></div>
      <Mensaje e={estado} />
    </form>
  );
};

export const FormCuota = ({ id, cuota }: { id: string; cuota: number | null }) => {
  const [estado, accion] = useActionState<EstadoPrestamo, FormData>(actualizarCuota.bind(null, id), {});
  return (
    <form action={accion} className="flex flex-wrap items-end gap-3">
      <div className="w-56"><CampoTexto etiqueta="Cuota por catorcena" name="cuota" inputMode="numeric" defaultValue={cuota === null ? '' : String(cuota)} ayuda="Vacía = todo el saldo" /></div>
      <BotonPrimario>Guardar cuota</BotonPrimario>
      <div className="w-full"><Mensaje e={estado} /></div>
    </form>
  );
};

export const FormAbono = ({ id, hoy }: { id: string; hoy: string }) => {
  const [estado, accion] = useActionState<EstadoPrestamo, FormData>(abonar.bind(null, id), {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-4">
        <CampoSelect etiqueta="Tipo" name="tipo" opciones={[['pago', 'Pagó aparte'], ['condonacion', 'Condonar']]} defaultValue="pago" />
        <CampoTexto etiqueta="Monto" name="monto" inputMode="numeric" required />
        <CampoTexto etiqueta="Fecha" name="fecha" type="date" defaultValue={hoy} required />
        <CampoTexto etiqueta="Motivo" name="motivo" maxLength={200} required />
      </div>
      <div><BotonPrimario>Registrar abono</BotonPrimario></div>
      <Mensaje e={estado} />
    </form>
  );
};

export const FormAnularPrestamo = ({ id }: { id: string }) => {
  const [estado, accion, pendiente] = useActionState<EstadoPrestamo, FormData>(anular.bind(null, id), {});
  if (estado.exito) return <Aviso tipo="exito">{estado.exito}</Aviso>;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-red-700">Anular (registrado por error)</summary>
      <form action={accion} className="mt-2 flex flex-col gap-2">
        <input name="motivo" maxLength={200} required placeholder="Por qué se anula" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-marca" />
        <div>
          <button type="submit" disabled={pendiente} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">Anular</button>
        </div>
        {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      </form>
    </details>
  );
};

const TIPO_SALDO = { prestamo: 'Préstamo', arriendo: 'Arriendo', adelanto: 'Adelanto', retenido: 'Retenido' } as const;

/** Paso 1: pegar la lista. Paso 2: marcar los saldos correctos y confirmar. */
export const ImportarSaldos = ({ hoy }: { hoy: string }) => {
  const [vista, previsualizar] = useActionState<EstadoSaldos, FormData>(previsualizarSaldos, {});
  const [resultado, confirmar] = useActionState<EstadoSaldos, FormData>(confirmarSaldos, {});
  const [marcadas, setMarcadas] = useState<Set<number>>(new Set());
  const filas = vista.filas ?? [];
  const alternar = (i: number) => setMarcadas((m) => {
    const n = new Set(m);
    if (n.has(i)) n.delete(i);
    else n.add(i);
    return n;
  });
  if (resultado.exito) return <Aviso tipo="exito">{resultado.exito}</Aviso>;
  return (
    <div className="flex flex-col gap-4">
      <form action={(fd) => { setMarcadas(new Set()); previsualizar(fd); }} className="flex flex-col gap-2">
        <textarea
          name="texto"
          rows={7}
          className="w-full rounded-lg border border-neutral-300 px-3 py-2 font-mono text-sm outline-none focus:border-marca"
          placeholder={'Una fila por saldo: cédula;tipo;monto;detalle\n1036000000;préstamo;600.000;Resta del préstamo de octubre\n1036000001;arriendo;150.000\n1036000002;retenido;48.500'}
        />
        <div><BotonPrimario pendiente="Leyendo…">Ver vista previa</BotonPrimario></div>
        {vista.error ? <Aviso>{vista.error}</Aviso> : null}
        {vista.invalidas?.length ? <p className="text-sm text-amber-800">No se entendieron {vista.invalidas.length}: {vista.invalidas.slice(0, 6).join(' · ')}{vista.invalidas.length > 6 ? '…' : ''}</p> : null}
      </form>

      {filas.length ? (
        <form action={confirmar} className="flex flex-col gap-3">
          <input type="hidden" name="filas" value={JSON.stringify(filas.filter((_, i) => marcadas.has(i)))} />
          <div className="overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 text-xs uppercase tracking-wide text-neutral-500">
                <tr>
                  <th className="px-3 py-2"><input type="checkbox" aria-label="Marcar todas" checked={marcadas.size === filas.length} onChange={(e) => setMarcadas(e.target.checked ? new Set(filas.map((_, i) => i)) : new Set())} /></th>
                  <th className="px-3 py-2 font-medium">Empleado</th>
                  <th className="px-3 py-2 font-medium">Tipo</th>
                  <th className="px-3 py-2 text-right font-medium">Saldo</th>
                  <th className="px-3 py-2 font-medium">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filas.map((f, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2"><input type="checkbox" aria-label={`Confirmar ${f.empleado}`} checked={marcadas.has(i)} onChange={() => alternar(i)} /></td>
                    <td className="px-3 py-2">{f.empleado} <span className="text-xs text-neutral-500">C.C. {f.documento}</span></td>
                    <td className="px-3 py-2">{TIPO_SALDO[f.tipo]}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatoCOP(f.monto)}</td>
                    <td className="px-3 py-2 text-neutral-600">{f.detalle || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-56"><CampoTexto etiqueta="Préstamos: cobrar desde" name="cobrar_desde" type="date" defaultValue={hoy} required /></div>
            <BotonPrimario pendiente="Cargando…">Confirmar {marcadas.size} {marcadas.size === 1 ? 'saldo' : 'saldos'}</BotonPrimario>
          </div>
          {resultado.error ? <Aviso>{resultado.error}</Aviso> : null}
        </form>
      ) : null}
    </div>
  );
};
