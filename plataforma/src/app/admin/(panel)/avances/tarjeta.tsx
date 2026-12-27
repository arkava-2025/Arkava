'use client';

import { useActionState, useState } from 'react';
import { Aviso, BotonPeligro, BotonPrimario, CampoTexto, Etiqueta, claseBotonSecundario } from '@/components/panel/ui';
import { montoAPagar } from '@/lib/avances/pago';
import { formatoCOP } from '@/lib/dinero';
import type { AvanceAdmin } from '@/lib/db/revision';
import { formatoFecha } from '@/lib/fechas';
import { ETIQUETAS_PROYECTO } from '@/lib/proyectos/tipos';
import { Foto } from '../asistencia/revision';
import { medir, rechazar, type EstadoMedicion } from './acciones';

const etiquetaEstado = (a: AvanceAdmin) => {
  if (a.estado === 'reportado') return <Etiqueta color="azul">Por medir</Etiqueta>;
  if (a.estado === 'medido') return <Etiqueta color="verde">Medido · coincide</Etiqueta>;
  if (a.estado === 'rechazado') return <Etiqueta color="gris">Rechazado</Etiqueta>;
  if (a.estado === 'liquidado') return <Etiqueta color="gris">Liquidado</Etiqueta>;
  return (a.diferencia ?? 0) > 0 ? (
    <Etiqueta color="rojo">Reportó de más: {a.diferencia} {ETIQUETAS_PROYECTO[a.unidad]}</Etiqueta>
  ) : (
    <Etiqueta color="ambar">Reportó de menos: {Math.abs(a.diferencia ?? 0)} {ETIQUETAS_PROYECTO[a.unidad]}</Etiqueta>
  );
};

export const TarjetaAvance = ({ a, urls }: { a: AvanceAdmin; urls: Record<string, string> }) => {
  const [modo, setModo] = useState<'ver' | 'medir' | 'rechazar'>('ver');
  const [estadoMedir, accionMedir] = useActionState<EstadoMedicion, FormData>(medir.bind(null, a.id), {});
  const [estadoRechazar, accionRechazar] = useActionState<EstadoMedicion, FormData>(rechazar.bind(null, a.id), {});
  const unidad = ETIQUETAS_PROYECTO[a.unidad];
  const medible = a.estado !== 'rechazado' && a.estado !== 'liquidado';
  const pago = montoAPagar(a);
  const medido = a.cantidad_medida !== null;

  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-tinta">
            {a.actividad}
            {a.descripcion ? ` — ${a.descripcion}` : ''} · {a.obra}
          </p>
          <p className="text-sm text-neutral-500">
            {formatoFecha(a.fecha)} · reportó {a.encargado}
          </p>
        </div>
        {etiquetaEstado(a)}
      </header>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
        <div><dt className="text-neutral-500">Reportado</dt><dd className="font-medium">{a.cantidad_reportada} {unidad}</dd></div>
        <div><dt className="text-neutral-500">Medido</dt><dd className="font-medium">{a.cantidad_medida ?? '—'} {a.cantidad_medida !== null ? unidad : ''}</dd></div>
        <div>
          <dt className="text-neutral-500">Valor unitario</dt>
          <dd>
            {medido ? (
              a.valor_unitario === null ? (
                <span className="text-atencion-tinta">Por definir: fija el precio en la obra y vuelve a medir</span>
              ) : (
                formatoCOP(a.valor_unitario)
              )
            ) : a.valor_obra === null ? (
              <span className="text-atencion-tinta">Por definir en la obra</span>
            ) : (
              <span>{formatoCOP(a.valor_obra)} <span className="text-xs text-neutral-500">(se fija al medir)</span></span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-neutral-500">A pagar (sobre lo medido)</dt>
          <dd className="font-medium">{a.estado === 'rechazado' ? 'No se paga' : formatoCOP(pago)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-sm text-neutral-600">
        Cuadrilla: {a.participantes.map((p) => `${p.nombre} (${p.porcentaje}%)`).join(', ')}
      </p>
      {a.nota ? <p className="mt-1 text-sm text-neutral-600">Nota del encargado: {a.nota}</p> : null}
      {a.nota_medicion ? <p className="mt-1 text-sm text-neutral-600">Nota de medición: {a.nota_medicion}</p> : null}
      {a.fotos_paths.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {a.fotos_paths.map((p, i) => (
            <Foto key={p} url={urls[p]} alt={`Foto ${i + 1} del avance`} clase="h-20 w-20 rounded-lg" />
          ))}
        </div>
      ) : null}

      {medible && modo === 'ver' ? (
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => setModo('medir')} className={claseBotonSecundario}>
            {a.estado === 'reportado' ? 'Medir' : 'Medir de nuevo'}
          </button>
          <button type="button" onClick={() => setModo('rechazar')} className="accion accion-peligro text-sm">Rechazar</button>
        </div>
      ) : null}
      {modo === 'medir' ? (
        <form action={accionMedir} className="mt-3 grid gap-3 rounded-xl bg-suave/60 p-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
          <CampoTexto etiqueta={`Cantidad medida (${unidad})`} name="cantidad" inputMode="decimal" required />
          <CampoTexto etiqueta="Nota (opcional)" name="nota" />
          <div className="flex gap-2">
            <BotonPrimario>Guardar</BotonPrimario>
            <button type="button" onClick={() => setModo('ver')} className={claseBotonSecundario}>Cerrar</button>
          </div>
          {estadoMedir.error ? <div className="sm:col-span-3"><Aviso>{estadoMedir.error}</Aviso></div> : null}
          {estadoMedir.exito ? <div className="sm:col-span-3"><Aviso tipo="exito">{estadoMedir.exito}</Aviso></div> : null}
        </form>
      ) : null}
      {modo === 'rechazar' ? (
        <form action={accionRechazar} className="mt-3 grid gap-3 rounded-xl border border-alerta-borde bg-alerta-fondo/50 p-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <CampoTexto etiqueta="¿Por qué se rechaza? (no se paga)" name="nota" required />
          <div className="flex gap-2">
            <BotonPeligro>Rechazar</BotonPeligro>
            <button type="button" onClick={() => setModo('ver')} className={claseBotonSecundario}>Cerrar</button>
          </div>
          {estadoRechazar.error ? <div className="sm:col-span-2"><Aviso>{estadoRechazar.error}</Aviso></div> : null}
        </form>
      ) : null}
    </article>
  );
};
