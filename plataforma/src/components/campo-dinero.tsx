'use client';

import type { InputHTMLAttributes } from 'react';
import { formatearEntradaDinero, valorCampoDinero } from '@/lib/dinero';

type Props = {
  etiqueta?: string;
  error?: string;
  ayuda?: string;
  className?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'inputMode' | 'defaultValue'> & {
  defaultValue?: string | number | null;
};

const claseAdmin =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-tinta outline-none focus:border-marca focus:ring-2 focus:ring-marca/15 aria-[invalid=true]:border-red-500';

/** Campo de pesos enteros: pone los puntos de miles mientras se escribe. */
export const CampoDinero = ({ etiqueta, error, ayuda, className, defaultValue, onChange, ...props }: Props) => {
  const input = (
    <input
      {...props}
      inputMode="numeric"
      defaultValue={valorCampoDinero(defaultValue)}
      aria-invalid={Boolean(error)}
      className={className ?? claseAdmin}
      onChange={(e) => {
        const formateado = formatearEntradaDinero(e.target.value);
        if (e.target.value !== formateado) e.target.value = formateado;
        onChange?.(e);
      }}
    />
  );
  if (!etiqueta) return input;
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-neutral-700">
      {etiqueta}
      {input}
      {error ? <span className="text-xs font-normal text-red-600">{error}</span> : null}
      {!error && ayuda ? <span className="text-xs font-normal text-neutral-500">{ayuda}</span> : null}
    </label>
  );
};
