'use client';

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { useFormStatus } from 'react-dom';
import { IconoSenal, type Tono } from './iconos';

/** Piezas de formulario y layout del panel admin. */

export const Seccion = ({
  titulo,
  descripcion,
  accion,
  children,
}: {
  titulo: string;
  descripcion?: string;
  accion?: ReactNode;
  children: ReactNode;
}) => (
  <section className="rounded-2xl border border-neutral-200 bg-white">
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-tinta">{titulo}</h2>
        {descripcion ? <p className="mt-0.5 text-sm text-neutral-500">{descripcion}</p> : null}
      </div>
      {accion}
    </header>
    <div className="px-5 py-4">{children}</div>
  </section>
);

const claseInput =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-tinta outline-none focus:border-marca focus:ring-2 focus:ring-marca/15 aria-[invalid=true]:border-alerta';

const Envoltura = ({ etiqueta, error, ayuda, children }: { etiqueta: string; error?: string; ayuda?: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1 text-sm font-medium text-neutral-700">
    {etiqueta}
    {children}
    {error ? <span className="text-xs font-normal text-alerta">{error}</span> : null}
    {!error && ayuda ? <span className="text-xs font-normal text-neutral-500">{ayuda}</span> : null}
  </label>
);

export const CampoTexto = ({
  etiqueta,
  error,
  ayuda,
  ...props
}: { etiqueta: string; error?: string; ayuda?: string } & InputHTMLAttributes<HTMLInputElement>) => (
  <Envoltura etiqueta={etiqueta} error={error} ayuda={ayuda}>
    <input {...props} aria-invalid={Boolean(error)} className={claseInput} />
  </Envoltura>
);

export const CampoSelect = ({
  etiqueta,
  error,
  opciones,
  vacio,
  ...props
}: {
  etiqueta: string;
  error?: string;
  opciones: [string, string][];
  vacio?: string;
} & SelectHTMLAttributes<HTMLSelectElement>) => (
  <Envoltura etiqueta={etiqueta} error={error}>
    <select {...props} aria-invalid={Boolean(error)} className={claseInput}>
      {vacio !== undefined ? <option value="">{vacio}</option> : null}
      {opciones.map(([valor, texto]) => (
        <option key={valor} value={valor}>
          {texto}
        </option>
      ))}
    </select>
  </Envoltura>
);

export const BotonPrimario = ({ children, pendiente = 'Guardando…' }: { children: ReactNode; pendiente?: string }) => {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-marca px-4 py-2 text-sm font-semibold text-white transition hover:bg-marca-claro disabled:opacity-60"
    >
      {pending ? pendiente : children}
    </button>
  );
};

export const BotonPeligro = ({ children, pendiente = 'Procesando…' }: { children: ReactNode; pendiente?: string }) => {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-alerta px-4 py-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(140,29,24,0.25)] transition hover:bg-alerta-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alerta disabled:opacity-60"
    >
      {pending ? pendiente : children}
    </button>
  );
};

export const claseBotonSecundario =
  'inline-flex items-center rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50';

/** Abre un formulario para editar o cambiar algo que ya existe: azul de plano con lápiz. */
export const claseBotonEditar =
  'con-icono icono-lapiz inline-flex items-center gap-1.5 rounded-lg border border-info-borde bg-white px-3 py-2 text-sm font-medium text-info-tinta transition hover:border-info hover:bg-info-fondo';

/** Abre un formulario para agregar algo nuevo: verde de marca con "+". */
export const claseBotonAgregar =
  'con-icono icono-mas inline-flex items-center gap-1.5 rounded-lg border border-marca-pastel bg-white px-3 py-2 text-sm font-medium text-marca transition hover:border-marca hover:bg-suave';

/** Botón con borde rojo para decisiones negativas (rechazar, anular) que no son la acción principal. */
export const claseBotonPeligroSuave =
  'rounded-lg border border-alerta-borde bg-white px-4 py-2 text-sm font-medium text-alerta-tinta transition hover:border-alerta hover:bg-alerta-fondo disabled:opacity-60';

const TONO_AVISO = {
  error: { clase: 'border-alerta-borde bg-alerta-fondo text-alerta-tinta', icono: 'alerta' },
  exito: { clase: 'border-exito-borde bg-exito-fondo text-exito-tinta', icono: 'exito' },
  atencion: { clase: 'border-atencion-borde bg-atencion-fondo text-atencion-tinta', icono: 'atencion' },
  info: { clase: 'border-info-borde bg-info-fondo text-info-tinta', icono: 'info' },
} as const satisfies Record<string, { clase: string; icono: Tono }>;

/** Resultado de una acción o aviso corto. */
export const Aviso = ({ tipo = 'error', children }: { tipo?: keyof typeof TONO_AVISO; children: ReactNode }) => (
  <p
    role={tipo === 'error' ? 'alert' : 'status'}
    className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${TONO_AVISO[tipo].clase}`}
  >
    <IconoSenal tono={TONO_AVISO[tipo].icono} className="mt-px h-4 w-4" />
    <span>{children}</span>
  </p>
);

const TONO_SENAL = {
  alerta: 'border-alerta-borde bg-alerta-fondo text-alerta-tinta',
  atencion: 'border-atencion-borde bg-atencion-fondo text-atencion-tinta',
  info: 'border-info-borde bg-info-fondo text-info-tinta',
  exito: 'border-exito-borde bg-exito-fondo text-exito-tinta',
} as const satisfies Record<Tono, string>;

const COLOR_ICONO_SENAL = { alerta: 'text-alerta', atencion: 'text-atencion', info: 'text-info', exito: 'text-exito' } as const;

/**
 * Aviso de página (cierre atrasado, vencimientos, datos que no cuadran): ícono,
 * título y explicación en el color de lo que significa.
 */
export const Senal = ({ tono, titulo, children, className = '' }: { tono: Tono; titulo: ReactNode; children?: ReactNode; className?: string }) => (
  <div role={tono === 'alerta' ? 'alert' : 'status'} className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${TONO_SENAL[tono]} ${className}`}>
    <IconoSenal tono={tono} className={`mt-px h-5 w-5 ${COLOR_ICONO_SENAL[tono]}`} />
    <div>
      <p className="font-semibold">{titulo}</p>
      {children ? <div className="mt-0.5">{children}</div> : null}
    </div>
  </div>
);

const COLOR_ETIQUETA = {
  verde: { clase: 'bg-exito-fondo text-exito-tinta ring-exito-borde', punto: 'bg-exito' },
  gris: { clase: 'bg-neutral-100 text-neutral-700 ring-neutral-200', punto: null },
  rojo: { clase: 'bg-alerta-fondo text-alerta-tinta ring-alerta-borde', punto: 'bg-alerta' },
  ambar: { clase: 'bg-atencion-fondo text-atencion-tinta ring-atencion-borde', punto: 'bg-atencion' },
  azul: { clase: 'bg-info-fondo text-info-tinta ring-info-borde', punto: 'bg-info' },
  marca: { clase: 'bg-suave text-marca ring-marca-pastel/40', punto: null },
};

/** Estado en pocas palabras. Las de señal llevan un punto de color además del texto. */
export const Etiqueta = ({ color = 'gris', children }: { color?: keyof typeof COLOR_ETIQUETA; children: ReactNode }) => {
  const { clase, punto } = COLOR_ETIQUETA[color];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${clase}`}>
      {punto ? <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${punto}`} /> : null}
      {children}
    </span>
  );
};
