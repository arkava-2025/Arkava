'use client';

/** Si algo falla en la tablet, una pantalla clara en vez del error genérico de Next. */
export default function ErrorTablet({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-crema p-6 text-center">
      <h1 className="text-3xl font-semibold text-tinta">Algo falló</h1>
      <p className="max-w-md text-lg text-neutral-700">Puede ser la conexión. Revisa el internet de la tablet e intenta de nuevo.</p>
      <div className="flex gap-3">
        <button type="button" onClick={reset} className="rounded-2xl bg-marca px-6 py-4 text-xl font-semibold text-white">
          Intentar de nuevo
        </button>
        <a href="/" className="rounded-2xl px-6 py-4 text-xl font-semibold text-marca ring-1 ring-marca">
          Volver al inicio
        </a>
      </div>
    </main>
  );
}
