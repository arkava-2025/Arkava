'use client';

export const BotonImprimir = ({ texto = 'Imprimir' }: { texto?: string }) => (
  <button type="button" onClick={() => window.print()} className="rounded-lg bg-marca px-4 py-2 text-sm font-semibold text-white hover:bg-marca-claro print:hidden">
    {texto}
  </button>
);
