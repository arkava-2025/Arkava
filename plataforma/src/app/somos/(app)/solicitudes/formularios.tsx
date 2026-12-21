'use client';

import { startTransition, useActionState, useState, type FormEvent } from 'react';
import { restarDias } from '@/lib/reglas/dias';
import { ETIQUETA_PERMISO, TIPOS_PERMISO } from '@/lib/reglas/permisos';
import { ETIQUETA_INCAPACIDAD } from '@/lib/somos/solicitudes';
import { formatoCOP, leerMonto } from '@/lib/dinero';
import { CampoDinero } from '@/components/campo-dinero';
import { Celebracion } from '@/components/somos/celebracion';
import { canjearAccion, cancelar, pedir, pedirAdelantoAccion, reportar, type EstadoSolicitud } from './acciones';

const campo = 'w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-base outline-none focus:border-marca focus:ring-2 focus:ring-marca/15';

const Campo = ({ etiqueta, error, children }: { etiqueta: string; error?: string; children: React.ReactNode }) => (
  <label className="flex flex-col gap-1 text-sm font-medium text-neutral-700">
    {etiqueta}
    {children}
    {error ? <span className="text-xs font-normal text-red-600">{error}</span> : null}
  </label>
);

const Resultado = ({ e }: { e: EstadoSolicitud }) =>
  e.exito ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{e.exito}</p> : e.error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{e.error}</p> : null;

const Enviar = ({ texto, ocupado, bloqueado = false, pendiente = 'Enviando…' }: { texto: string; ocupado: boolean; bloqueado?: boolean; pendiente?: string }) => (
  <button type="submit" disabled={ocupado || bloqueado} className="w-full rounded-lg bg-marca px-4 py-3 text-base font-semibold text-white hover:bg-marca-claro disabled:opacity-60">
    {ocupado ? pendiente : texto}
  </button>
);

/**
 * Envía sin el reinicio automático de React 19 (que borraría lo escrito y la foto
 * si hay un error). Tras un envío exitoso el formulario se limpia al cambiar su key.
 */
const enviarSinReiniciar = (accion: (fd: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const fd = new FormData(e.currentTarget);
  startTransition(() => accion(fd));
};

export const FormPermiso = ({ hoy }: { hoy: string }) => {
  const [estado, accion, ocupado] = useActionState<EstadoSolicitud, FormData>(pedir, {});
  const [tipo, setTipo] = useState('dias');
  const e = estado.errores;
  const [min, max] = [restarDias(hoy, 7), restarDias(hoy, -90)];
  return (
    <form key={estado.enviados ?? 0} onSubmit={enviarSinReiniciar(accion)} className="flex flex-col gap-3">
      <Campo etiqueta="¿Qué necesitas?" error={e?.tipo}>
        <select name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value)} className={campo}>
          {TIPOS_PERMISO.map((t) => (
            <option key={t} value={t}>{ETIQUETA_PERMISO[t]}</option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta={tipo === 'dias' ? 'Desde' : 'Día'} error={e?.fecha_inicio}>
        <input type="date" name="fecha_inicio" defaultValue={hoy} min={min} max={max} required className={campo} />
      </Campo>
      {tipo === 'dias' ? (
        <Campo etiqueta="Hasta" error={e?.fecha_fin}>
          <input type="date" name="fecha_fin" defaultValue={hoy} min={min} max={max} className={campo} />
        </Campo>
      ) : (
        <Campo etiqueta={tipo === 'salida_temprana' ? '¿A qué hora sales?' : '¿A qué hora llegas?'} error={e?.hora}>
          <input type="time" name="hora" required className={campo} />
        </Campo>
      )}
      <Campo etiqueta="Motivo" error={e?.motivo}>
        <textarea name="motivo" rows={2} maxLength={300} required className={campo} placeholder="Ej. cita médica, diligencia" />
      </Campo>
      <Resultado e={estado} />
      <Enviar texto="Pedir permiso" ocupado={ocupado} />
    </form>
  );
};

/** Reduce una foto del celular (a menudo 3–5 MB) a ~1600 px en JPEG antes de enviarla. */
const reducirFoto = async (archivo: File): Promise<File> => {
  if (!archivo.type.startsWith('image/')) return archivo;
  // Si el navegador no puede leer la imagen (p. ej. HEIC), se deja tal cual y se valida su peso.
  const imagen = await createImageBitmap(archivo).catch(() => null);
  if (!imagen) return archivo;
  const escala = Math.min(1, 1600 / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext('2d')?.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.8));
  return blob ? new File([blob], 'soporte.jpg', { type: 'image/jpeg' }) : archivo;
};

export const FormIncapacidad = ({ hoy }: { hoy: string }) => {
  const [estado, accion, ocupado] = useActionState<EstadoSolicitud, FormData>(reportar, {});
  const [aviso, setAviso] = useState<string | null>(null);
  const [reduciendo, setReduciendo] = useState(false);
  const e = estado.errores;
  const [min, max] = [restarDias(hoy, 30), restarDias(hoy, -30)];
  return (
    <form key={estado.enviados ?? 0} onSubmit={enviarSinReiniciar(accion)} className="flex flex-col gap-3">
      <Campo etiqueta="Tipo" error={e?.tipo}>
        <select name="tipo" defaultValue="enfermedad_general" className={campo}>
          {Object.entries(ETIQUETA_INCAPACIDAD).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </select>
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Desde" error={e?.fecha_inicio}>
          <input type="date" name="fecha_inicio" defaultValue={hoy} min={min} max={max} required className={campo} />
        </Campo>
        <Campo etiqueta="Hasta" error={e?.fecha_fin}>
          <input type="date" name="fecha_fin" defaultValue={hoy} min={min} required className={campo} />
        </Campo>
      </div>
      <Campo etiqueta="EPS o ARL que la expidió" error={e?.entidad}>
        <input name="entidad" maxLength={80} required className={campo} placeholder="Ej. Sura EPS" />
      </Campo>
      <Campo etiqueta="Foto de la incapacidad (o PDF)" error={e?.soporte ?? aviso ?? undefined}>
        <input
          type="file"
          name="soporte"
          accept="image/*,application/pdf"
          required
          className="text-sm font-normal"
          onChange={async (ev) => {
            const input = ev.currentTarget;
            const archivo = input.files?.[0];
            if (!archivo) return;
            setReduciendo(true);
            const listo = await reducirFoto(archivo);
            setReduciendo(false);
            if (listo.size > 1_500_000) {
              setAviso('El archivo pesa más de 1,5 MB. Toma la foto de nuevo o sube un PDF más liviano.');
              input.value = '';
              return;
            }
            setAviso(null);
            const dt = new DataTransfer();
            dt.items.add(listo);
            input.files = dt.files;
          }}
        />
      </Campo>
      <Campo etiqueta="Observación (opcional)" error={e?.observacion}>
        <textarea name="observacion" rows={2} maxLength={500} className={campo} />
      </Campo>
      <Resultado e={estado} />
      <Enviar texto="Reportar incapacidad" ocupado={ocupado || reduciendo} pendiente={reduciendo ? 'Preparando la foto…' : 'Enviando…'} />
    </form>
  );
};

/** Cancelar pide confirmar con un segundo toque y muestra si algo falla. */
export const BotonCancelar = ({ clase, id }: { clase: 'permiso' | 'incapacidad' | 'adelanto' | 'canje'; id: string }) => {
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  if (!confirmando) {
    return (
      <button type="button" onClick={() => setConfirmando(true)} className="mt-1 text-xs text-red-700 underline">
        Cancelar solicitud
      </button>
    );
  }
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-neutral-700">¿Seguro que la cancelas?</span>
      <button
        type="button"
        disabled={ocupado}
        onClick={async () => {
          setOcupado(true);
          const r = await cancelar(clase, id);
          setOcupado(false);
          if (r.error) setError(r.error);
        }}
        className="rounded-md bg-red-700 px-2 py-1 font-medium text-white disabled:opacity-60"
      >
        Sí, cancelar
      </button>
      <button type="button" onClick={() => setConfirmando(false)} className="text-neutral-600 underline">
        No
      </button>
      {error ? <span className="w-full text-red-700">{error}</span> : null}
    </div>
  );
};

export const FormAdelanto = ({ maximo }: { maximo: number | null }) => {
  const [estado, accion, ocupado] = useActionState<EstadoSolicitud, FormData>(pedirAdelantoAccion, {});
  const [monto, setMonto] = useState<number | null>(null);
  const e = estado.errores;
  const excede = maximo !== null && monto !== null && monto > maximo;
  return (
    <form
      key={estado.enviados ?? 0}
      onSubmit={enviarSinReiniciar(accion)}
      onReset={() => setMonto(null)}
      className="flex flex-col gap-3"
    >
      <Campo etiqueta={maximo === null ? '¿Cuánto necesitas?' : `¿Cuánto necesitas? (hasta ${formatoCOP(maximo)})`} error={e?.monto}>
        <CampoDinero
          name="monto"
          required
          aria-describedby={excede ? 'monto-excede' : undefined}
          className={excede ? campo.replace('border-neutral-300', 'border-amber-500').replace('focus:border-marca', 'focus:border-amber-500') : campo}
          placeholder="Ej. 200.000"
          onChange={(ev) => setMonto(leerMonto(ev.target.value))}
        />
      </Campo>
      {excede ? (
        <p id="monto-excede" role="alert" className="-mt-1 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span aria-hidden="true">⚠️</span>
          <span>
            Ese valor supera lo que tienes disponible. Puedes pedir hasta <strong>{formatoCOP(maximo)}</strong>.
          </span>
        </p>
      ) : null}
      <Campo etiqueta="Cuéntanos brevemente en qué lo usarás" error={e?.motivo}>
        <textarea name="motivo" rows={2} maxLength={200} required className={campo} placeholder="Ej. mercado, transporte" />
      </Campo>
      <p className="text-xs text-neutral-500">No tiene intereses. Administración lo revisa y, si lo aprueba, se descuenta completo en tu siguiente pago.</p>
      <Resultado e={estado} />
      <Enviar texto="Pedir préstamo" ocupado={ocupado} bloqueado={excede} />
    </form>
  );
};

export const FormCanje = ({ puntos, valor }: { puntos: number; valor: number }) => {
  const [estado, accion, ocupado] = useActionState<EstadoSolicitud, FormData>(canjearAccion, {});
  const [confirmando, setConfirmando] = useState(false);
  const [celebrando, setCelebrando] = useState(true);
  if (estado.exito)
    return (
      <>
        <Resultado e={estado} />
        {celebrando ? (
          <Celebracion
            titulo="¡Tu canje va en camino!"
            mensaje={`Cambiaste ${puntos.toLocaleString('es-CO')} puntos por ${formatoCOP(valor)}. Administración lo revisa y te llega en la siguiente nómina.`}
            onCerrar={() => setCelebrando(false)}
          />
        ) : null}
      </>
    );
  if (!confirmando) {
    return (
      <button type="button" onClick={() => setConfirmando(true)} className="w-full rounded-lg bg-marca px-4 py-3 text-base font-semibold text-white hover:bg-marca-claro">
        Canjear {puntos.toLocaleString('es-CO')} puntos por {formatoCOP(valor)}
      </button>
    );
  }
  return (
    <form action={accion} className="flex flex-col gap-2">
      <p className="text-sm text-neutral-700">
        Se canjea <strong>todo tu saldo</strong> y queda en cero; vuelves a sumar desde $150 por punto. ¿Seguro?
      </p>
      <Resultado e={estado} />
      <div className="flex gap-2">
        <button type="submit" disabled={ocupado} className="flex-1 rounded-lg bg-marca px-4 py-3 text-base font-semibold text-white hover:bg-marca-claro disabled:opacity-60">
          {ocupado ? 'Enviando…' : 'Sí, canjear'}
        </button>
        <button type="button" onClick={() => setConfirmando(false)} className="rounded-lg border border-neutral-300 px-4 py-3 text-base text-neutral-700">
          No
        </button>
      </div>
    </form>
  );
};
