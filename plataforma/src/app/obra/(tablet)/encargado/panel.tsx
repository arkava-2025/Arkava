'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import type { ActividadObra, ReporteDelDia } from '@/lib/db/encargado';
import type { MiembroEquipo } from '@/lib/db/marcaciones';
import { ETIQUETA_NOVEDAD, MAX_FOTOS, TIPOS_NOVEDAD_ENCARGADO } from '@/lib/asistencia/reportes';
import { ETIQUETAS_PROYECTO } from '@/lib/proyectos/tipos';
import { entrar, mantenerSesion, reportarAvance, reportarNovedad, salir, type EstadoEncargado } from './acciones';
import { comprimirFoto } from './fotos';

/** La sesión del encargado se cierra sola tras 10 minutos sin tocar la pantalla. */
const INACTIVIDAD_MS = 10 * 60_000;

const suscribirRed = (avisar: () => void) => {
  window.addEventListener('online', avisar);
  window.addEventListener('offline', avisar);
  return () => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  };
};

const claseCampo = 'w-full rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-lg outline-none focus:border-marca';
const claseBoton = 'rounded-2xl bg-marca px-6 py-4 text-xl font-semibold text-white active:bg-marca-claro disabled:opacity-50';

export const PinEncargado = ({ obra }: { obra: string }) => {
  const router = useRouter();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const enLinea = useSyncExternalStore(suscribirRed, () => navigator.onLine, () => true);

  const tocar = (d: string) => {
    if (enviando || pin.length >= 4) return;
    const nuevo = pin + d;
    setPin(nuevo);
    if (nuevo.length < 4) return;
    iniciar(async () => {
      const r = await entrar(nuevo);
      setPin('');
      if (r.error) setError(r.error);
      else router.refresh();
    });
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-crema p-6">
      <p className="text-sm uppercase tracking-[0.3em] text-neutral-500">{obra}</p>
      <h1 className="text-3xl font-semibold text-tinta">Modo encargado</h1>
      {!enLinea ? (
        <p className="max-w-sm text-center text-lg text-amber-800">El modo encargado necesita internet. Vuelve a intentar cuando haya conexión.</p>
      ) : (
        <>
          <p className="text-lg text-neutral-700">Escribe tu PIN de encargado</p>
          <div className="flex gap-4" aria-label={`${pin.length} de 4 dígitos`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-5 w-5 rounded-full ${i < pin.length ? 'bg-marca' : 'border-2 border-marca/40'}`} />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((t, i) =>
              t === '' ? (
                <span key={i} />
              ) : (
                <button
                  key={i}
                  type="button"
                  disabled={enviando}
                  aria-label={t === '⌫' ? 'Borrar' : t}
                  onClick={() => (t === '⌫' ? setPin((p) => p.slice(0, -1)) : tocar(t))}
                  className="h-20 w-20 rounded-2xl bg-white text-3xl font-semibold shadow-sm ring-1 ring-neutral-200 active:bg-crema disabled:opacity-40"
                >
                  {t}
                </button>
              ),
            )}
          </div>
          {error ? <p role="alert" className="max-w-sm text-center text-lg text-red-700">{error}</p> : null}
          {enviando ? <p className="text-neutral-600">Verificando…</p> : null}
        </>
      )}
      <Link href="/" className="text-lg text-neutral-600 underline">
        Volver a marcar asistencia
      </Link>
    </main>
  );
};

const Fotos = ({ fotos, setFotos }: { fotos: string[]; setFotos: (f: string[]) => void }) => {
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <p className="mb-2 text-lg font-medium text-neutral-700">Fotos (opcional, máximo {MAX_FOTOS})</p>
      <div className="flex flex-wrap gap-3">
        {fotos.map((f, i) => (
          <div key={i} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/jpeg;base64,${f}`} alt={`Foto ${i + 1}`} className="h-24 w-24 rounded-xl object-cover" />
            <button type="button" onClick={() => setFotos(fotos.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 h-8 w-8 rounded-full bg-red-700 text-white" aria-label="Quitar foto">
              ×
            </button>
          </div>
        ))}
        {fotos.length < MAX_FOTOS ? (
          <label className="flex h-24 w-24 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-neutral-400 text-center text-sm text-neutral-600">
            Tomar foto
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={async (e) => {
                const archivo = e.target.files?.[0];
                e.target.value = '';
                if (!archivo) return;
                try {
                  setFotos([...fotos, await comprimirFoto(archivo)]);
                  setError(null);
                } catch {
                  setError('No se pudo usar esa foto. Toma otra.');
                }
              }}
            />
          </label>
        ) : null}
      </div>
      {error ? <p className="mt-1 text-red-700">{error}</p> : null}
    </div>
  );
};

/** Un error de red o del servidor no tumba la pantalla ni borra lo escrito: se muestra y se puede reintentar con el mismo id. */
const seguro = async (fn: () => Promise<EstadoEncargado>): Promise<EstadoEncargado> => {
  try {
    return await fn();
  } catch {
    return { error: 'No se pudo enviar (sin conexión o error del servidor). Revisa la red e intenta de nuevo; no se duplicará.' };
  }
};

/**
 * Envía sin pasar por <form action>: React 19 vacía los campos en cada envío
 * por esa vía, también cuando hay errores. Así solo se limpian al registrar bien.
 */
const alEnviar = (despachar: (fd: FormData) => void, iniciar: (cb: () => void) => void) => (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const fd = new FormData(e.currentTarget);
  iniciar(() => despachar(fd));
};

const Mensajes = ({ estado }: { estado: EstadoEncargado }) =>
  estado.error ? (
    <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-lg text-red-700">{estado.error}</p>
  ) : estado.errores ? (
    <ul role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-lg text-red-700">
      {Object.values(estado.errores).map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  ) : estado.exito ? (
    <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-lg text-emerald-800">{estado.exito}</p>
  ) : null;

const FormAvance = ({ actividades, equipo, hoy, alExpirar }: { actividades: ActividadObra[]; equipo: MiembroEquipo[]; hoy: string; alExpirar: () => void }) => {
  const [id, setId] = useState(() => crypto.randomUUID());
  const [fotos, setFotos] = useState<string[]>([]);
  const [, iniciar] = useTransition();
  const [estado, accion, enviando] = useActionState<EstadoEncargado, FormData>(async (p, fd) => {
    for (const f of fotos) fd.append('foto', f);
    const r = await seguro(() => reportarAvance(p, fd));
    if (r.expirada) alExpirar();
    if (r.exito) {
      setId(crypto.randomUUID());
      setFotos([]);
    }
    return r;
  }, {});
  const [actividad, setActividad] = useState('');
  const unidad = actividades.find((a) => a.id === actividad)?.unidad;

  if (actividades.length === 0) {
    return <p className="text-lg text-neutral-600">Esta obra aún no tiene actividades. Pide a administración que las agregue.</p>;
  }

  return (
    <form onSubmit={alEnviar(accion, iniciar)} className="flex flex-col gap-5" key={id}>
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-2 text-lg font-medium text-neutral-700">
        Actividad
        <select name="proyecto_actividad_id" value={actividad} onChange={(e) => setActividad(e.target.value)} className={claseCampo} required>
          <option value="">Elige…</option>
          {actividades.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre}
              {a.descripcion ? ` — ${a.descripcion}` : ''} ({ETIQUETAS_PROYECTO[a.unidad]})
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-2 text-lg font-medium text-neutral-700">
          Cantidad {unidad ? `(${ETIQUETAS_PROYECTO[unidad]})` : ''}
          <input name="cantidad" inputMode="decimal" placeholder="Ej. 40" className={claseCampo} required />
        </label>
        <label className="flex flex-col gap-2 text-lg font-medium text-neutral-700">
          Fecha del trabajo
          <input name="fecha" type="date" defaultValue={hoy} max={hoy} className={claseCampo} required />
        </label>
      </div>
      <fieldset>
        <legend className="mb-2 text-lg font-medium text-neutral-700">¿Quiénes lo hicieron?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {equipo.map((m) => (
            <label key={m.id} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-lg ring-1 ring-neutral-200">
              <input type="checkbox" name="participantes" value={m.id} defaultChecked={m.marcaciones.some((x) => x.tipo === 'entrada')} className="h-6 w-6" />
              {m.nombre}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-neutral-500">El pago se reparte en partes iguales entre los marcados.</p>
      </fieldset>
      <label className="flex flex-col gap-2 text-lg font-medium text-neutral-700">
        Nota (opcional)
        <input name="nota" placeholder="Ej. muro norte, segunda mano" className={claseCampo} />
      </label>
      <Fotos fotos={fotos} setFotos={setFotos} />
      <Mensajes estado={estado} />
      <button type="submit" disabled={enviando} className={claseBoton}>
        {enviando ? 'Enviando…' : 'Registrar avance'}
      </button>
    </form>
  );
};

const FormNovedad = ({ equipo, alExpirar }: { equipo: MiembroEquipo[]; alExpirar: () => void }) => {
  const [id, setId] = useState(() => crypto.randomUUID());
  const [fotos, setFotos] = useState<string[]>([]);
  const [, iniciar] = useTransition();
  const [estado, accion, enviando] = useActionState<EstadoEncargado, FormData>(async (p, fd) => {
    for (const f of fotos) fd.append('foto', f);
    const r = await seguro(() => reportarNovedad(p, fd));
    if (r.expirada) alExpirar();
    if (r.exito) {
      setId(crypto.randomUUID());
      setFotos([]);
    }
    return r;
  }, {});
  return (
    <form onSubmit={alEnviar(accion, iniciar)} className="flex flex-col gap-5" key={id}>
      <input type="hidden" name="id" value={id} />
      <label className="flex flex-col gap-2 text-lg font-medium text-neutral-700">
        Tipo de novedad
        <select name="tipo" className={claseCampo} required defaultValue="">
          <option value="">Elige…</option>
          {TIPOS_NOVEDAD_ENCARGADO.map((t) => (
            <option key={t} value={t}>{ETIQUETA_NOVEDAD[t]}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-lg font-medium text-neutral-700">
        Persona (opcional)
        <select name="empleado_id" className={claseCampo} defaultValue="">
          <option value="">Ninguna en particular</option>
          {equipo.map((m) => (
            <option key={m.id} value={m.id}>{m.nombre}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-lg font-medium text-neutral-700">
        ¿Qué pasó?
        <textarea name="descripcion" rows={3} className={claseCampo} required />
      </label>
      <Fotos fotos={fotos} setFotos={setFotos} />
      <Mensajes estado={estado} />
      <button type="submit" disabled={enviando} className={claseBoton}>
        {enviando ? 'Enviando…' : 'Registrar novedad'}
      </button>
    </form>
  );
};

export const PanelEncargado = ({
  obra,
  hoy,
  actividades,
  equipo,
  reportes,
}: {
  obra: string;
  hoy: string;
  actividades: ActividadObra[];
  equipo: MiembroEquipo[];
  reportes: ReporteDelDia[];
}) => {
  const router = useRouter();
  const [pestana, setPestana] = useState<'avance' | 'novedad' | 'hoy'>('avance');
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cualquier toque reinicia los 10 minutos; al vencer, sale del modo.
  useEffect(() => {
    let ultimaRenovacion = Date.now();
    const reiniciar = () => {
      if (temporizador.current) clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => void salir(), INACTIVIDAD_MS);
      // Renueva la sesión del servidor como mucho una vez por minuto mientras se usa la pantalla.
      if (Date.now() - ultimaRenovacion > 60_000) {
        ultimaRenovacion = Date.now();
        void mantenerSesion().catch(() => {});
      }
    };
    reiniciar();
    window.addEventListener('pointerdown', reiniciar);
    window.addEventListener('keydown', reiniciar);
    return () => {
      if (temporizador.current) clearTimeout(temporizador.current);
      window.removeEventListener('pointerdown', reiniciar);
      window.removeEventListener('keydown', reiniciar);
    };
  }, []);

  const alExpirar = () => router.refresh();

  return (
    <div className="flex min-h-dvh flex-col bg-crema">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-marca px-6 py-4 text-white">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-marca-pastel">Modo encargado</p>
          <h1 className="text-xl font-semibold">{obra}</h1>
        </div>
        <form action={salir}>
          <button type="submit" className="rounded-xl px-4 py-2 text-lg ring-1 ring-white/40 active:bg-white/10">
            Salir
          </button>
        </form>
      </header>
      <nav className="flex gap-2 px-6 pt-5" aria-label="Secciones">
        {(
          [
            ['avance', 'Avance'],
            ['novedad', 'Novedad'],
            ['hoy', `Hoy (${reportes.length})`],
          ] as const
        ).map(([id, texto]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPestana(id)}
            aria-pressed={pestana === id}
            className={`rounded-2xl px-5 py-3 text-lg font-medium ${pestana === id ? 'bg-marca text-white' : 'bg-white text-neutral-700 ring-1 ring-neutral-200'}`}
          >
            {texto}
          </button>
        ))}
      </nav>
      <main className="flex-1 p-6">
        {pestana === 'avance' ? <FormAvance actividades={actividades} equipo={equipo} hoy={hoy} alExpirar={alExpirar} /> : null}
        {pestana === 'novedad' ? <FormNovedad equipo={equipo} alExpirar={alExpirar} /> : null}
        {pestana === 'hoy' ? (
          reportes.length === 0 ? (
            <p className="text-lg text-neutral-600">Aún no has reportado nada hoy.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {reportes.map((r) => (
                <li key={r.id} className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
                  <p className="text-lg font-semibold text-tinta">{r.titulo}</p>
                  <p className="text-neutral-600">{r.detalle}</p>
                </li>
              ))}
              <p className="text-sm text-neutral-500">Lo reportado no se puede editar. Si hay un error, avisa a administración.</p>
            </ul>
          )
        ) : null}
      </main>
    </div>
  );
};
