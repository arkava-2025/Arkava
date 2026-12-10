'use client';

import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { useFormStatus } from 'react-dom';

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
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-tinta outline-none focus:border-marca focus:ring-2 focus:ring-marca/15 aria-[invalid=true]:border-red-500';

const Envoltura = ({ etiqueta, error, ayuda, children }: { etiqueta: string; error?: string; ayuda?: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1 text-sm font-medium text-neutral-700">
    {etiqueta}
    {children}
    {error ? <span className="text-xs font-normal text-red-600">{error}</span> : null}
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
      className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-800 disabled:opacity-60"
    >
      {pending ? pendiente : children}
    </button>
  );
};

export const claseBotonSecundario =
  'inline-flex items-center rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50';

export const Aviso = ({ tipo = 'error', children }: { tipo?: 'error' | 'exito'; children: ReactNode }) => (
  <p
    role={tipo === 'error' ? 'alert' : 'status'}
    className={`rounded-lg px-3 py-2 text-sm font-medium ${tipo === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}
  >
    {children}
  </p>
);

const COLOR_ETIQUETA = {
  verde: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  gris: 'bg-neutral-100 text-neutral-700 ring-neutral-200',
  rojo: 'bg-red-50 text-red-700 ring-red-200',
  ambar: 'bg-amber-50 text-amber-800 ring-amber-200',
  marca: 'bg-crema text-marca ring-marca-pastel/40',
};

export const Etiqueta = ({ color = 'gris', children }: { color?: keyof typeof COLOR_ETIQUETA; children: ReactNode }) => (
  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${COLOR_ETIQUETA[color]}`}>
    {children}
  </span>
);
