'use client';

import { useActionState, useState, useTransition } from 'react';
import { Aviso, BotonPrimario, CampoSelect, CampoTexto, Etiqueta, Seccion, claseBotonSecundario } from '@/components/panel/ui';
import type { TabletFila } from '@/lib/db/dispositivos';
import { ETIQUETA_TABLET } from '@/lib/dispositivo-estado';
import { formatoFecha, hoyBogota } from '@/lib/fechas';
import { horaBogota } from '@/lib/asistencia/llegada';
import { cambiarObra, crear, desactivar, nuevoCodigo, type EstadoTablets } from './acciones';

const COLOR = { emparejada: 'verde', codigo_vigente: 'ambar', sin_emparejar: 'gris', desactivada: 'rojo' } as const;

const Codigo = ({ estado, alCerrar }: { estado: EstadoTablets; alCerrar: () => void }) =>
  estado.codigo ? (
    <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-marca bg-crema p-4">
      <p className="text-sm text-neutral-700">
        Código para <strong>{estado.tablet}</strong>. En la tablet abre <strong>obra.arkava.com.co</strong> y escríbelo. Vence en 15 minutos y se
        muestra una sola vez.
      </p>
      <p className="font-mono text-4xl font-bold tracking-[0.25em] text-marca">{estado.codigo}</p>
      <button type="button" onClick={alCerrar} className={claseBotonSecundario}>
        Listo, ya lo usé
      </button>
    </div>
  ) : null;

const Fila = ({ t, obras }: { t: TabletFila; obras: [string, string][] }) => {
  const [codigo, setCodigo] = useState<EstadoTablets>({});
  const [confirmar, setConfirmar] = useState(false);
  const [confirmarCodigo, setConfirmarCodigo] = useState(false);
  const [generando, iniciar] = useTransition();
  const generar = () =>
    iniciar(async () => {
      setConfirmarCodigo(false);
      try {
        setCodigo(await nuevoCodigo(t.id, t.nombre));
      } catch {
        setCodigo({ error: 'No se pudo generar el código. Intenta de nuevo.' });
      }
    });
  const estado = t.estado;
  return (
    <li className="flex flex-col gap-3 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <strong className="text-base font-semibold text-tinta">{t.nombre}</strong>
          <Etiqueta color={COLOR[estado]}>{ETIQUETA_TABLET[estado]}</Etiqueta>
          <span className="text-neutral-500">
            {t.obra ?? 'Sin obra'} · último uso:{' '}
            {t.ultimoUso ? `${formatoFecha(hoyBogota(new Date(t.ultimoUso)))} ${horaBogota(t.ultimoUso)}` : 'nunca'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <form action={cambiarObra.bind(null, t.id)} className="flex items-center gap-2">
            <label className="sr-only" htmlFor={`obra-${t.id}`}>Obra</label>
            <select id={`obra-${t.id}`} name="proyecto_id" defaultValue={t.proyecto_id ?? ''} className="rounded-lg border border-neutral-300 px-2 py-1.5 text-sm">
              {obras.map(([id, nombre]) => (
                <option key={id} value={id}>{nombre}</option>
              ))}
            </select>
            <button type="submit" className="text-marca underline">Cambiar obra</button>
          </form>
          {confirmarCodigo ? (
            <span className="flex items-center gap-2">
              <span className="text-amber-800">La tablet se desconecta hasta escribir el código nuevo. ¿Seguir?</span>
              <button type="button" disabled={generando} onClick={generar} className="font-medium text-marca underline">Sí</button>
              <button type="button" onClick={() => setConfirmarCodigo(false)} className="underline">No</button>
            </span>
          ) : (
            <button
              type="button"
              disabled={generando}
              onClick={() => (estado === 'emparejada' ? setConfirmarCodigo(true) : generar())}
              className="text-marca underline disabled:opacity-50"
            >
              {generando ? 'Generando…' : estado === 'emparejada' ? 'Re-emparejar' : 'Generar código'}
            </button>
          )}
          {t.activo ? (
            confirmar ? (
              <form action={desactivar.bind(null, t.id)} className="flex items-center gap-2">
                <span className="text-red-700">¿Desactivar? Dejará de marcar al instante.</span>
                <button type="submit" className="font-medium text-red-700 underline">Sí</button>
                <button type="button" onClick={() => setConfirmar(false)} className="underline">No</button>
              </form>
            ) : (
              <button type="button" onClick={() => setConfirmar(true)} className="text-red-700 underline">Desactivar</button>
            )
          ) : null}
        </div>
      </div>
      {codigo.error ? <Aviso>{codigo.error}</Aviso> : null}
      <Codigo estado={codigo} alCerrar={() => setCodigo({})} />
    </li>
  );
};

export const Tablets = ({ tablets, obras }: { tablets: TabletFila[]; obras: [string, string][] }) => {
  const [estado, accion] = useActionState<EstadoTablets, FormData>(crear, {});
  const [oculto, setOculto] = useState<string | null>(null);
  const mostrarCodigo = estado.codigo && estado.codigo !== oculto;
  return (
    <div className="flex flex-col gap-5">
      <Seccion titulo="Nueva tablet" descripcion="Se crea ligada a una obra y entrega un código para emparejarla.">
        {obras.length === 0 ? (
          <p className="text-sm text-neutral-500">Primero crea una obra activa.</p>
        ) : (
          <form action={accion} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <CampoTexto etiqueta="Nombre" name="nombre" placeholder="Ej. Tablet 01" required />
            <CampoSelect etiqueta="Obra" name="proyecto_id" opciones={obras} vacio="Elige…" defaultValue="" />
            <BotonPrimario pendiente="Creando…">Crear y generar código</BotonPrimario>
          </form>
        )}
        {estado.error ? <div className="mt-3"><Aviso>{estado.error}</Aviso></div> : null}
        {mostrarCodigo ? <div className="mt-4"><Codigo estado={estado} alCerrar={() => setOculto(estado.codigo ?? null)} /></div> : null}
      </Seccion>
      <Seccion titulo={`Tablets (${tablets.length})`}>
        {tablets.length === 0 ? (
          <p className="text-sm text-neutral-500">Aún no hay tablets.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
            {tablets.map((t) => (
              <Fila key={t.id} t={t} obras={obras} />
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  );
};
