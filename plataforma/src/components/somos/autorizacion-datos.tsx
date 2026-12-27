import {
  esBorrador,
  RESUMEN_AUTORIZACION_DATOS,
  SECCIONES_AUTORIZACION_DATOS,
  TITULO_AUTORIZACION_DATOS,
  VERSION_AUTORIZACION_DATOS,
} from '@/lib/legal/autorizacion-datos';

/** Texto completo de la autorización de datos (lo usan la página de documentos y el modal). */
export const TextoAutorizacionDatos = ({ conTitulo = true }: { conTitulo?: boolean }) => (
  <div className="flex flex-col gap-4 text-sm leading-relaxed text-neutral-700">
    {conTitulo ? <h2 className="text-lg font-semibold text-tinta">{TITULO_AUTORIZACION_DATOS}</h2> : null}
    {esBorrador(VERSION_AUTORIZACION_DATOS) ? (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
        Borrador: este texto lo está revisando Arkava y puede cambiar.
      </p>
    ) : null}
    <div className="rounded-xl bg-suave px-4 py-3">
      <p className="font-semibold text-marca">En pocas palabras</p>
      <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-tinta">
        {RESUMEN_AUTORIZACION_DATOS.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
    {SECCIONES_AUTORIZACION_DATOS.map((s) => (
      <section key={s.titulo}>
        <h3 className="font-semibold text-tinta">{s.titulo}</h3>
        {s.parrafos?.map((p) => (
          <p key={p} className="mt-1">
            {p}
          </p>
        ))}
        {s.lista ? (
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
            {s.lista.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        ) : null}
      </section>
    ))}
    <p className="text-xs text-neutral-500">Versión {VERSION_AUTORIZACION_DATOS}</p>
  </div>
);
