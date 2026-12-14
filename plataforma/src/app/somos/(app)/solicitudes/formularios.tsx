'use client';

import { useActionState, useState } from 'react';
import { ETIQUETA_PERMISO, TIPOS_PERMISO } from '@/lib/reglas/permisos';
import { ETIQUETA_INCAPACIDAD } from '@/lib/somos/solicitudes';
import { pedir, reportar, type EstadoSolicitud } from './acciones';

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

const Enviar = ({ texto }: { texto: string }) => (
  <button type="submit" className="w-full rounded-lg bg-marca px-4 py-3 text-base font-semibold text-white hover:bg-marca-claro">
    {texto}
  </button>
);

export const FormPermiso = ({ hoy }: { hoy: string }) => {
  const [estado, accion] = useActionState<EstadoSolicitud, FormData>(pedir, {});
  const [tipo, setTipo] = useState('dias');
  const e = estado.errores;
  return (
    <form action={accion} className="flex flex-col gap-3">
      <Campo etiqueta="¿Qué necesitas?" error={e?.tipo}>
        <select name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value)} className={campo}>
          {TIPOS_PERMISO.map((t) => (
            <option key={t} value={t}>{ETIQUETA_PERMISO[t]}</option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta={tipo === 'dias' ? 'Desde' : 'Día'} error={e?.fecha_inicio}>
        <input type="date" name="fecha_inicio" defaultValue={hoy} required className={campo} />
      </Campo>
      {tipo === 'dias' ? (
        <Campo etiqueta="Hasta" error={e?.fecha_fin}>
          <input type="date" name="fecha_fin" defaultValue={hoy} className={campo} />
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
      <Enviar texto="Pedir permiso" />
    </form>
  );
};

/** Reduce una foto del celular (a menudo 3–5 MB) a ~1600 px en JPEG antes de enviarla. */
const reducirFoto = async (archivo: File): Promise<File> => {
  if (!archivo.type.startsWith('image/')) return archivo;
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, 1600 / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext('2d')?.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.8));
  return blob ? new File([blob], 'soporte.jpg', { type: 'image/jpeg' }) : archivo;
};

export const FormIncapacidad = ({ hoy }: { hoy: string }) => {
  const [estado, accion] = useActionState<EstadoSolicitud, FormData>(reportar, {});
  const [aviso, setAviso] = useState<string | null>(null);
  const e = estado.errores;
  return (
    <form action={accion} className="flex flex-col gap-3">
      <Campo etiqueta="Tipo" error={e?.tipo}>
        <select name="tipo" defaultValue="enfermedad_general" className={campo}>
          {Object.entries(ETIQUETA_INCAPACIDAD).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </select>
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Desde" error={e?.fecha_inicio}>
          <input type="date" name="fecha_inicio" defaultValue={hoy} required className={campo} />
        </Campo>
        <Campo etiqueta="Hasta" error={e?.fecha_fin}>
          <input type="date" name="fecha_fin" defaultValue={hoy} required className={campo} />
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
          capture="environment"
          required
          className="text-sm font-normal"
          onChange={async (ev) => {
            const input = ev.currentTarget;
            const archivo = input.files?.[0];
            if (!archivo) return;
            const listo = await reducirFoto(archivo);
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
      <Enviar texto="Reportar incapacidad" />
    </form>
  );
};
