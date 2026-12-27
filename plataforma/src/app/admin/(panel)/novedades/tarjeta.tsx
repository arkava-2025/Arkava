'use client';

import { useActionState, useState } from 'react';
import { Aviso, BotonPrimario, CampoSelect, CampoTexto, Etiqueta, claseBotonSecundario } from '@/components/panel/ui';
import type { NovedadAdmin } from '@/lib/db/revision';
import { formatoFecha } from '@/lib/fechas';
import { Foto } from '../asistencia/revision';
import { resolver } from './acciones';

const TIPO: Record<string, string> = {
  ausencia: 'Ausencia',
  tardanza: 'Tardanza',
  sin_salida: 'Sin salida',
  marcacion_dudosa: 'Marcación dudosa',
  incidente_obra: 'Incidente en la obra',
  equipo: 'Equipo o herramienta',
  material: 'Material',
  otro: 'Otro',
};

const COLOR = { abierta: 'ambar', en_revision: 'ambar', resuelta: 'verde', descartada: 'gris' } as const;
const ESTADO = { abierta: 'Abierta', en_revision: 'En revisión', resuelta: 'Resuelta', descartada: 'Descartada' } as const;

export const TarjetaNovedad = ({ n, urls }: { n: NovedadAdmin; urls: Record<string, string> }) => {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState<{ error?: string; exito?: string }, FormData>(resolver.bind(null, n.id), {});
  return (
    <article className={`rounded-2xl border bg-white p-4 ${n.estado === 'abierta' || n.estado === 'en_revision' ? 'border-atencion-borde shadow-[0_1px_3px_rgba(121,74,4,0.08)]' : 'border-neutral-200'}`}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-tinta">
          {TIPO[n.tipo] ?? n.tipo} · {n.obra}
          {n.persona ? ` · ${n.persona}` : ''}
        </p>
        <Etiqueta color={COLOR[n.estado]}>{ESTADO[n.estado]}</Etiqueta>
      </header>
      <p className="mt-1 text-sm text-neutral-500">
        {formatoFecha(n.fecha)} · {n.reportada_por ? `reportó ${n.reportada_por}` : n.origen === 'sistema' ? 'creada por el sistema' : 'creada en admin'}
      </p>
      <p className="mt-2 text-sm text-neutral-800">{n.descripcion}</p>
      {n.fotos_paths.length ? (
        <div className="mt-2 flex gap-2">
          {n.fotos_paths.map((p, i) => (
            <Foto key={p} url={urls[p]} alt={`Foto ${i + 1} de la novedad`} clase="h-20 w-20 rounded-lg" />
          ))}
        </div>
      ) : null}
      {n.resolucion ? <p className="mt-2 text-sm text-neutral-600">Resolución: {n.resolucion}</p> : null}
      {n.estado === 'abierta' || n.estado === 'en_revision' ? (
        abierto ? (
          <form action={accion} className="mt-3 grid gap-3 rounded-xl bg-suave/60 p-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
            <CampoSelect etiqueta="Resultado" name="estado" opciones={[['resuelta', 'Resuelta'], ['descartada', 'Descartada']]} defaultValue="resuelta" />
            <CampoTexto etiqueta="¿Cómo se resolvió?" name="resolucion" required />
            <div className="flex gap-2">
              <BotonPrimario>Guardar</BotonPrimario>
              <button type="button" onClick={() => setAbierto(false)} className={claseBotonSecundario}>Cerrar</button>
            </div>
            {estado.error ? <div className="sm:col-span-3"><Aviso>{estado.error}</Aviso></div> : null}
          </form>
        ) : (
          <button type="button" onClick={() => setAbierto(true)} className={`mt-3 ${claseBotonSecundario}`}>Resolver</button>
        )
      ) : null}
    </article>
  );
};
