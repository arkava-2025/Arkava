'use client';

import Link from 'next/link';
import { Logo } from '@/components/marca';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resultadoDeEnvio, sincronizarCola, type Pendiente, type ResultadoEnvio } from '@/lib/asistencia/cola';
import { horaBogota } from '@/lib/asistencia/llegada';
import type { MiembroEquipo } from '@/lib/db/marcaciones';
import { VersiculoDelDia } from '@/components/versiculo-del-dia';
import type { Versiculo } from '@/lib/versiculos';
import { almacenIdb } from './almacen-idb';
import { abrirCamara, cerrarCamara, tomarFoto } from './camara';

/**
 * Pantalla de la tablet de obra: tarjetas del equipo → PIN → foto → registro.
 * Tarjetas: los asignados hoy a la obra (y quien ya marcó aquí). Los demás se
 * buscan en "Soy de otra obra" y su marcación queda en revisión.
 * Sin internet: tarjeta → foto → cola local (sin PIN) que se envía al volver la red.
 */

type Pantalla =
  | { tipo: 'lista' }
  | { tipo: 'otra_obra' }
  | { tipo: 'marcar'; miembro: MiembroEquipo }
  | { tipo: 'enviando'; miembro: MiembroEquipo }
  | { tipo: 'resultado'; ok: boolean; titulo: string; detalle?: string };

/** Cada cuánto se recarga el equipo del día (asignaciones nuevas, cambio de día). */
const REFRESCO_MS = 5 * 60_000;

const iniciales = (nombre: string) =>
  nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

const estadoDia = (m: MiembroEquipo) => {
  const entrada = m.marcaciones.find((x) => x.tipo === 'entrada');
  const salida = m.marcaciones.find((x) => x.tipo === 'salida');
  if (salida) return `Salió ${horaBogota(salida.hora)}`;
  if (entrada) return `Entró ${horaBogota(entrada.hora)}`;
  return 'Sin marcar';
};

const enviar = async (cuerpo: Record<string, unknown>): Promise<{ red: boolean; status: number; datos: Record<string, string> }> => {
  try {
    const res = await fetch('/api/obra/marcaciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      // Una red colgada no puede dejar la pantalla en "Registrando…": se trata como sin conexión.
      signal: AbortSignal.timeout(15_000),
    });
    return { red: true, status: res.status, datos: await res.json().catch(() => ({})) };
  } catch {
    return { red: false, status: 0, datos: {} };
  }
};

const Reloj = () => {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return <span className="font-semibold tabular-nums">{horaBogota(ahora.toISOString())}</span>;
};

const TecladoPin = ({ largo, alTocar, alBorrar, deshabilitado }: { largo: number; alTocar: (d: string) => void; alBorrar: () => void; deshabilitado: boolean }) => (
  <div className="flex flex-col items-center gap-5">
    <div className="flex gap-4" aria-label={`${largo} de 4 dígitos`}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={`h-5 w-5 rounded-full ${i < largo ? 'bg-marca' : 'border-2 border-marca/40'}`} />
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
            disabled={deshabilitado}
            onClick={() => (t === '⌫' ? alBorrar() : alTocar(t))}
            aria-label={t === '⌫' ? 'Borrar' : t}
            className="h-20 w-20 rounded-2xl bg-white text-3xl font-semibold text-tinta shadow-sm ring-1 ring-neutral-200 active:bg-suave disabled:opacity-40"
          >
            {t}
          </button>
        ),
      )}
    </div>
  </div>
);

const TarjetaMiembro = ({ miembro, alElegir }: { miembro: MiembroEquipo; alElegir: () => void }) => (
  <button
    type="button"
    onClick={alElegir}
    className="flex w-full flex-col items-center gap-3 rounded-3xl bg-white p-5 text-center shadow-sm ring-1 ring-neutral-200 active:bg-suave"
  >
    <span className="flex h-20 w-20 items-center justify-center rounded-full bg-marca text-3xl font-semibold text-white">{iniciales(miembro.nombre)}</span>
    <span className="text-lg font-semibold leading-tight text-tinta">{miembro.nombre}</span>
    <span className="text-sm text-neutral-500">
      {miembro.rol === 'encargado' && miembro.asignado ? 'Encargado · ' : ''}
      {miembro.asignado ? '' : 'De otra obra · '}
      {estadoDia(miembro)}
    </span>
  </button>
);

export const Tablet = ({
  obra,
  proyectoId,
  tablet,
  fecha,
  equipoInicial,
  versiculo,
}: {
  obra: string;
  proyectoId: string;
  tablet: string;
  fecha: string;
  equipoInicial: MiembroEquipo[];
  versiculo: Versiculo;
}) => {
  const router = useRouter();
  const [equipo, setEquipo] = useState(equipoInicial);
  // El equipo llega del servidor; cada recarga (router.refresh) trae uno nuevo y lo reemplaza.
  const [equipoRecibido, setEquipoRecibido] = useState(equipoInicial);
  if (equipoRecibido !== equipoInicial) {
    setEquipoRecibido(equipoInicial);
    setEquipo(equipoInicial);
  }
  const [rechazadas, setRechazadas] = useState<{ nombre: string; motivo: string }[]>([]);
  const [pantalla, setPantalla] = useState<Pantalla>({ tipo: 'lista' });
  const [pin, setPin] = useState('');
  const [enLinea, setEnLinea] = useState(true);
  const [pendientes, setPendientes] = useState(0);
  const [errorCamara, setErrorCamara] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [busquedaOtra, setBusquedaOtra] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  // Service worker: la pantalla abre aunque no haya internet.
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw-obra.js').catch(() => {});
  }, []);


  // La tablet queda encendida por días: recarga el equipo cada 5 minutos y al cambiar el día.
  useEffect(() => {
    const t = setInterval(() => {
      if (navigator.onLine) router.refresh();
    }, REFRESCO_MS);
    return () => clearInterval(t);
  }, [router]);

  const sincronizar = useCallback(async () => {
    const motivos = new Map<string, string>();
    const enviarPendiente = async (p: Pendiente): Promise<ResultadoEnvio> => {
      const r = await enviar({ id: p.id, empleadoId: p.empleadoId, foto: p.foto, horaDispositivo: p.horaDispositivo, offline: true, proyectoId: p.proyectoId });
      const resultado = resultadoDeEnvio(r.red, r.status);
      if (resultado === 'rechazada') motivos.set(p.id, r.datos.error ?? 'Rechazada');
      return resultado;
    };
    try {
      const r = await sincronizarCola(almacenIdb, enviarPendiente);
      if (r.rechazadas.length) {
        setRechazadas((prev) => [...prev, ...r.rechazadas.map((p) => ({ nombre: p.nombre, motivo: motivos.get(p.id) ?? 'Rechazada' }))]);
      }
    } finally {
      setPendientes(await almacenIdb.contar().catch(() => 0));
    }
  }, []);

  useEffect(() => {
    const actualizar = () => setEnLinea(navigator.onLine);
    actualizar();
    const alVolver = () => {
      actualizar();
      void sincronizar();
    };
    window.addEventListener('online', alVolver);
    window.addEventListener('offline', actualizar);
    void sincronizar();
    const t = setInterval(() => void sincronizar(), 60_000);
    return () => {
      window.removeEventListener('online', alVolver);
      window.removeEventListener('offline', actualizar);
      clearInterval(t);
    };
  }, [sincronizar]);

  // La cámara se abre al elegir una tarjeta y se cierra al volver a la lista.
  useEffect(() => {
    if (pantalla.tipo !== 'marcar' || !video.current) return;
    let cancelado = false;
    abrirCamara(video.current)
      .then((s) => {
        if (cancelado) cerrarCamara(s);
        else stream.current = s;
      })
      .catch(() => setErrorCamara('No se pudo abrir la cámara. Revisa el permiso de cámara de la tablet.'));
    return () => {
      cancelado = true;
      cerrarCamara(stream.current);
      stream.current = null;
    };
  }, [pantalla]);

  // Si la tablet sigue abierta cuando cambia el día, recarga para traer el equipo nuevo.
  useEffect(() => {
    const t = setInterval(() => {
      const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
      if (hoy !== fecha && navigator.onLine) router.refresh();
    }, 60_000);
    return () => clearInterval(t);
  }, [fecha, router]);

  // La pantalla de resultado vuelve sola a la lista.
  useEffect(() => {
    if (pantalla.tipo !== 'resultado') return;
    const t = setTimeout(() => setPantalla({ tipo: 'lista' }), pantalla.ok ? 4000 : 6000);
    return () => clearTimeout(t);
  }, [pantalla]);

  const elegir = (miembro: MiembroEquipo) => {
    setPin('');
    setErrorCamara(null);
    setPantalla({ tipo: 'marcar', miembro });
  };

  /**
   * Guarda en la cola local. Usa el MISMO id del intento en línea: si ese envío sí
   * llegó al servidor, al sincronizar no se duplica (el registro es idempotente).
   */
  const guardarSinConexion = async (miembro: MiembroEquipo, foto: string, id: string, horaDispositivo: string) => {
    try {
      await almacenIdb.guardar({ id, empleadoId: miembro.id, nombre: miembro.nombre, foto, horaDispositivo, proyectoId });
    } catch {
      setPantalla({ tipo: 'resultado', ok: false, titulo: 'No se pudo guardar la marcación', detalle: 'Intenta de nuevo. Si sigue fallando, avisa a administración.' });
      return;
    }
    setPendientes(await almacenIdb.contar());
    setPantalla({
      tipo: 'resultado',
      ok: true,
      titulo: `${miembro.nombre.split(' ')[0]}, quedó guardada`,
      detalle: `Sin internet a las ${horaBogota(new Date().toISOString())}. Se enviará sola y queda en revisión.`,
    });
  };

  const marcar = async (miembro: MiembroEquipo, pinIngresado: string | null) => {
    if (!video.current || !stream.current) {
      setErrorCamara('La cámara no está lista. Espera un momento e intenta de nuevo.');
      return;
    }
    const foto = tomarFoto(video.current);
    const id = crypto.randomUUID();
    const horaDispositivo = new Date().toISOString();
    setPantalla({ tipo: 'enviando', miembro });

    if (pinIngresado === null) return guardarSinConexion(miembro, foto, id, horaDispositivo);

    // Lo pendiente sale primero, para que el servidor vea las marcaciones en orden.
    if (pendientes > 0) await sincronizar();

    const r = await enviar({ id, empleadoId: miembro.id, pin: pinIngresado, foto, horaDispositivo, offline: false });
    // Se cayó la red justo al enviar: se guarda sin PIN para no perder la marcación.
    if (!r.red) return guardarSinConexion(miembro, foto, id, horaDispositivo);

    if (r.status === 200) {
      const tipo = r.datos.tipo === 'salida' ? 'Salida' : 'Entrada';
      setEquipo((eq) =>
        eq.map((m) =>
          m.id === miembro.id
            ? {
                ...m,
                marcoAqui: true,
                marcaciones: [...m.marcaciones, { tipo: r.datos.tipo as 'entrada' | 'salida', hora: new Date().toISOString(), estado: r.datos.estado }],
              }
            : m,
        ),
      );
      setPantalla({
        tipo: 'resultado',
        ok: true,
        titulo: `${tipo} ${r.datos.hora}`,
        detalle: [miembro.nombre, miembro.asignado ? r.datos.llegada : 'Queda en revisión: no estás asignado a esta obra'].filter(Boolean).join(' · '),
      });
      return;
    }
    if (r.status === 403 && r.datos.error === 'PIN incorrecto.') {
      setPin('');
      setPantalla({ tipo: 'marcar', miembro });
      setErrorCamara('PIN incorrecto. Intenta de nuevo.');
      return;
    }
    setPantalla({ tipo: 'resultado', ok: false, titulo: r.datos.error ?? 'No se pudo registrar.', detalle: miembro.nombre });
  };

  const tocar = (d: string) => {
    if (pantalla.tipo !== 'marcar' || pin.length >= 4) return;
    const nuevo = pin + d;
    setPin(nuevo);
    if (nuevo.length === 4) void marcar(pantalla.miembro, nuevo);
  };

  const deLaObra = useMemo(() => equipo.filter((m) => m.asignado || m.marcoAqui), [equipo]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return q ? deLaObra.filter((m) => m.nombre.toLowerCase().includes(q)) : deLaObra;
  }, [deLaObra, busqueda]);

  // De otra obra solo se muestran resultados al escribir: no se lista a toda la empresa.
  const deOtraObra = useMemo(() => {
    const q = busquedaOtra.trim().toLowerCase();
    if (q.length < 2) return [];
    return equipo.filter((m) => !m.asignado && !m.marcoAqui && m.nombre.toLowerCase().includes(q)).slice(0, 12);
  }, [equipo, busquedaOtra]);

  const abrirOtraObra = () => {
    setBusquedaOtra('');
    setPantalla({ tipo: 'otra_obra' });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-marca px-6 py-4 text-white">
        <div>
          <div className="flex items-center gap-4">
            <Logo variante="blanco" className="h-9 w-auto" prioridad />
            <div className="border-l border-white/25 pl-4">
              <p className="text-xs uppercase tracking-[0.2em] text-marca-pastel">{tablet}</p>
              <h1 className="text-xl font-semibold">{obra}</h1>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 text-lg">
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${enLinea ? 'bg-white/15' : 'bg-amber-400 text-tinta'}`}>
            {enLinea ? 'En línea' : 'Sin conexión'}
            {pendientes > 0 ? ` · ${pendientes} por enviar` : ''}
          </span>
          <Reloj />
          <Link href="/encargado" className="rounded-xl px-3 py-1.5 text-sm font-medium ring-1 ring-white/40 active:bg-white/10">
            Modo encargado
          </Link>
        </div>
      </header>

      {rechazadas.length > 0 && pantalla.tipo === 'lista' ? (
        <div role="alert" className="flex flex-wrap items-start justify-between gap-3 bg-red-50 px-6 py-3 text-red-800">
          <div>
            <p className="font-semibold">Marcaciones guardadas sin conexión que no se pudieron registrar:</p>
            <ul className="mt-1 text-sm">
              {rechazadas.map((r, i) => (
                <li key={i}>
                  {r.nombre}: {r.motivo}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-sm">Avisa a administración.</p>
          </div>
          <button type="button" onClick={() => setRechazadas([])} className="rounded-lg px-3 py-2 text-sm font-medium ring-1 ring-red-300">
            Entendido
          </button>
        </div>
      ) : null}

      {pantalla.tipo === 'lista' ? (
        <main className="flex-1 p-6">
          <VersiculoDelDia v={versiculo} className="mb-5" />
          {deLaObra.length > 12 ? (
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Busca tu nombre"
              aria-label="Buscar por nombre"
              className="mb-5 w-full rounded-2xl border border-neutral-300 bg-white px-5 py-4 text-xl outline-none focus:border-marca"
            />
          ) : null}
          {deLaObra.length === 0 ? (
            <p className="mt-20 text-center text-xl text-neutral-600">No hay nadie asignado hoy a esta obra. Pide a administración que asigne el equipo.</p>
          ) : (
            <>
              <p className="mb-4 text-lg text-neutral-600">Toca tu nombre para marcar.</p>
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {visibles.map((m) => (
                  <li key={m.id}>
                    <TarjetaMiembro miembro={m} alElegir={() => elegir(m)} />
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="mt-8 flex justify-center">
            <button type="button" onClick={abrirOtraObra} className="rounded-2xl px-6 py-4 text-lg font-medium text-marca ring-1 ring-marca/40 active:bg-suave">
              ¿No apareces? Soy de otra obra
            </button>
          </div>
        </main>
      ) : null}

      {pantalla.tipo === 'otra_obra' ? (
        <main className="flex-1 p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold text-tinta">Soy de otra obra</h2>
              <p className="text-lg text-neutral-600">No estás asignado a esta obra hoy: tu marcación queda en revisión para administración.</p>
            </div>
            <button type="button" onClick={() => setPantalla({ tipo: 'lista' })} className="text-lg text-neutral-600 underline">
              Volver
            </button>
          </div>
          <input
            autoFocus
            value={busquedaOtra}
            onChange={(e) => setBusquedaOtra(e.target.value)}
            placeholder="Escribe tu nombre"
            aria-label="Buscar por nombre en otras obras"
            className="mb-5 w-full rounded-2xl border border-neutral-300 bg-white px-5 py-4 text-xl outline-none focus:border-marca"
          />
          {busquedaOtra.trim().length < 2 ? (
            <p className="text-center text-lg text-neutral-500">Escribe al menos 2 letras de tu nombre o apellido.</p>
          ) : deOtraObra.length === 0 ? (
            <p className="text-center text-lg text-neutral-500">No encontramos a nadie con ese nombre.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {deOtraObra.map((m) => (
                <li key={m.id}>
                  <TarjetaMiembro miembro={m} alElegir={() => elegir(m)} />
                </li>
              ))}
            </ul>
          )}
        </main>
      ) : null}

      {pantalla.tipo === 'marcar' || pantalla.tipo === 'enviando' ? (
        <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 lg:flex-row lg:gap-12">
          <div className="flex flex-col items-center gap-3">
            <video ref={video} muted playsInline className="h-60 w-80 -scale-x-100 rounded-3xl bg-black object-cover" />
            <p className="text-2xl font-semibold text-tinta">{pantalla.miembro.nombre}</p>
            {errorCamara ? <p role="alert" className="max-w-80 text-center text-lg text-red-700">{errorCamara}</p> : null}
          </div>
          <div className="flex flex-col items-center gap-5">
            {pantalla.tipo === 'enviando' ? (
              <p className="text-2xl text-neutral-600">Registrando…</p>
            ) : enLinea ? (
              <>
                <p className="text-xl text-neutral-700">Escribe tu PIN</p>
                <TecladoPin largo={pin.length} alTocar={tocar} alBorrar={() => setPin((p) => p.slice(0, -1))} deshabilitado={false} />
              </>
            ) : (
              <>
                <p className="max-w-sm text-center text-lg text-neutral-700">Sin internet: la marcación se guarda con tu foto y se envía después.</p>
                <button
                  type="button"
                  onClick={() => void marcar(pantalla.miembro, null)}
                  className="rounded-2xl bg-marca px-8 py-5 text-2xl font-semibold text-white active:bg-marca-claro"
                >
                  Tomar foto y marcar
                </button>
              </>
            )}
            <button type="button" onClick={() => setPantalla({ tipo: 'lista' })} className="text-lg text-neutral-600 underline">
              Cancelar
            </button>
          </div>
        </main>
      ) : null}

      {pantalla.tipo === 'resultado' ? (
        <button type="button" onClick={() => setPantalla({ tipo: 'lista' })} className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
          <span className={`flex h-28 w-28 items-center justify-center rounded-full text-6xl text-white ${pantalla.ok ? 'bg-emerald-600' : 'bg-red-700'}`}>
            {pantalla.ok ? '✓' : '!'}
          </span>
          <span role="status" className="text-center text-4xl font-semibold text-tinta">{pantalla.titulo}</span>
          {pantalla.detalle ? <span className="text-center text-xl text-neutral-600">{pantalla.detalle}</span> : null}
          <span className="mt-6 text-sm text-neutral-500">Toca para volver</span>
        </button>
      ) : null}
    </div>
  );
};
