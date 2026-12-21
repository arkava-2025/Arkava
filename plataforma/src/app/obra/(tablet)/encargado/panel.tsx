'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import type { ActividadObra, EstadoReporte, ReporteEncargado } from '@/lib/db/encargado';
import type { MiembroEquipo } from '@/lib/db/marcaciones';
import { ETIQUETA_NOVEDAD, MAX_FOTOS, TIPOS_NOVEDAD_ENCARGADO } from '@/lib/asistencia/reportes';
import { hoyBogota } from '@/lib/fechas';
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

export const PinEncargado = ({ obra, encargado }: { obra: string; encargado: string | null }) => {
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
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-white p-6">
      <p className="text-sm uppercase tracking-[0.3em] text-neutral-500">{obra}</p>
      <h1 className="text-3xl font-semibold text-tinta">Modo encargado</h1>
      {encargado ? (
        <p className="-mt-3 text-center text-lg text-neutral-700">
          Encargado de hoy: <span className="font-semibold text-tinta">{encargado}</span>
        </p>
      ) : null}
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
                  className="h-20 w-20 rounded-2xl bg-white text-3xl font-semibold shadow-sm ring-1 ring-neutral-200 active:bg-suave disabled:opacity-40"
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

/** Abre la cámara o la galería; la foto se comprime antes de guardarla en el formulario. */
const BotonFoto = ({ texto, camara, onFoto }: { texto: string; camara?: boolean; onFoto: (archivo: File) => void }) => (
  <label className="flex h-24 w-24 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-neutral-400 p-2 text-center text-sm text-neutral-600 active:bg-suave">
    {texto}
    <input
      type="file"
      accept="image/*"
      capture={camara ? 'environment' : undefined}
      className="sr-only"
      onChange={(e) => {
        const archivo = e.target.files?.[0];
        e.target.value = '';
        if (archivo) onFoto(archivo);
      }}
    />
  </label>
);

const Fotos = ({ fotos, setFotos }: { fotos: string[]; setFotos: (f: string[]) => void }) => {
  const [error, setError] = useState<string | null>(null);
  const agregar = async (archivo: File) => {
    try {
      setFotos([...fotos, await comprimirFoto(archivo)]);
      setError(null);
    } catch {
      setError('No se pudo usar esa foto. Toma otra.');
    }
  };
  return (
    <div>
      <p className="text-lg font-medium text-neutral-700">Fotos de evidencia</p>
      <p className="mb-2 text-sm text-neutral-500">Recomendado: administración las ve al revisar el reporte. Máximo {MAX_FOTOS}.</p>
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
          <>
            <BotonFoto texto="Tomar foto" camara onFoto={agregar} />
            <BotonFoto texto="Elegir de la galería" onFoto={agregar} />
          </>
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

const ESTADO: Record<EstadoReporte, { texto: string; clase: string }> = {
  reportado: { texto: 'Por medir', clase: 'bg-amber-100 text-amber-900' },
  medido: { texto: 'Medido', clase: 'bg-emerald-100 text-emerald-900' },
  con_diferencia: { texto: 'Medido con diferencia', clase: 'bg-orange-100 text-orange-900' },
  rechazado: { texto: 'Rechazado', clase: 'bg-red-100 text-red-800' },
  liquidado: { texto: 'Pagado', clase: 'bg-marca/15 text-marca' },
  abierta: { texto: 'Abierta', clase: 'bg-amber-100 text-amber-900' },
  en_revision: { texto: 'En revisión', clase: 'bg-sky-100 text-sky-900' },
  resuelta: { texto: 'Resuelta', clase: 'bg-emerald-100 text-emerald-900' },
  descartada: { texto: 'Descartada', clase: 'bg-neutral-200 text-neutral-700' },
};

const fechaLarga = (fecha: string, hoy: string) =>
  fecha === hoy
    ? 'Hoy'
    : new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Miniatura que se amplía al tocarla. */
const FotoReporte = ({ url, alt }: { url: string | undefined; alt: string }) => {
  const [grande, setGrande] = useState(false);
  if (!url) return null;
  return (
    <>
      <button type="button" onClick={() => setGrande(true)} aria-label={`Ver ${alt}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt} className="h-20 w-20 rounded-xl object-cover" />
      </button>
      {grande ? (
        <button type="button" onClick={() => setGrande(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6" aria-label="Cerrar foto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={alt} className="max-h-full max-w-full rounded-xl" />
        </button>
      ) : null}
    </>
  );
};

/** Lo que el encargado ha reportado en esta obra, por día, con su estado y sus fotos. */
const Historial = ({ historial, fotos, hoy }: { historial: ReporteEncargado[]; fotos: Record<string, string>; hoy: string }) => {
  if (historial.length === 0) return <p className="text-lg text-neutral-600">Aún no has reportado nada en esta obra.</p>;
  const dias = [...new Set(historial.map((r) => r.fecha))].sort().reverse();
  const avances = historial.filter((r) => r.tipo === 'avance');
  return (
    <div className="flex flex-col gap-6">
      <p className="text-neutral-600">
        {avances.length} {avances.length === 1 ? 'avance' : 'avances'} y {historial.length - avances.length}{' '}
        {historial.length - avances.length === 1 ? 'novedad' : 'novedades'} en esta obra.
      </p>
      {dias.map((dia) => (
        <section key={dia}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-[0.15em] text-neutral-500 first-letter:uppercase">{fechaLarga(dia, hoy)}</h2>
          <ul className="flex flex-col gap-3">
            {historial
              .filter((r) => r.fecha === dia)
              .map((r) => (
                <li key={r.id} className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-lg font-semibold text-tinta">{r.titulo}</p>
                    <span className={`rounded-full px-3 py-1 text-sm font-medium ${ESTADO[r.estado].clase}`}>{ESTADO[r.estado].texto}</span>
                  </div>
                  {r.detalle ? <p className="text-neutral-600">{r.detalle}</p> : null}
                  {r.medido && r.estado !== 'rechazado' ? <p className="text-sm text-neutral-600">Medido por administración: {r.medido}</p> : null}
                  {r.fotos.length ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {r.fotos.map((p, i) => (
                        <FotoReporte key={p} url={fotos[p]} alt={`foto ${i + 1} de ${r.titulo}`} />
                      ))}
                    </div>
                  ) : null}
                </li>
              ))}
          </ul>
        </section>
      ))}
      <p className="text-sm text-neutral-500">Lo reportado no se puede editar. Si hay un error, avisa a administración.</p>
    </div>
  );
};

export const PanelEncargado = ({
  obra,
  encargado,
  hoy,
  actividades,
  equipo,
  historial,
  fotos,
}: {
  obra: string;
  encargado: string;
  hoy: string;
  actividades: ActividadObra[];
  equipo: MiembroEquipo[];
  historial: ReporteEncargado[];
  fotos: Record<string, string>;
}) => {
  const router = useRouter();
  const [pestana, setPestana] = useState<'avance' | 'novedad' | 'historial'>('avance');
  const deHoy = historial.filter((r) => hoyBogota(new Date(r.creado_en)) === hoy).length;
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
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-marca px-6 py-4 text-white">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-marca-pastel">Modo encargado</p>
          <h1 className="text-xl font-semibold">{obra}</h1>
          <p className="text-base text-white/90">Hola, {encargado}</p>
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
            ['historial', deHoy ? `Historial (${deHoy} hoy)` : 'Historial'],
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
        {pestana === 'historial' ? <Historial historial={historial} fotos={fotos} hoy={hoy} /> : null}
      </main>
    </div>
  );
};
