import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta } from '@/components/panel/ui';
import { requireAdmin } from '@/lib/guardias';
import { GUIA, PREGUNTAS } from '@/lib/guia/contenido';

export const metadata: Metadata = { title: 'Guía — Admin Arkava' };

export default async function Guia() {
  await requireAdmin();
  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold text-tinta">Guía de los portales</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Cómo funciona cada portal y cómo usarlo, paso a paso. Lo marcado como &quot;Próximamente&quot; llega en la fase indicada.
      </p>

      <nav aria-label="Portales" className="mt-6 grid gap-3 sm:grid-cols-3">
        {GUIA.map((p) => (
          <a key={p.id} href={`#${p.id}`} className="rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-marca-pastel">
            <p className="font-semibold text-marca">{p.titulo}</p>
            <p className="mt-1 text-xs text-neutral-500">{p.url}</p>
            <p className="mt-2 text-sm text-neutral-600">{p.paraQuien}</p>
          </a>
        ))}
        <a href="#preguntas" className="rounded-2xl border border-dashed border-neutral-300 bg-white p-4 text-sm font-medium text-neutral-700 hover:border-marca-pastel sm:col-span-3">
          Preguntas frecuentes →
        </a>
      </nav>

      {GUIA.map((p) => (
        <section key={p.id} id={p.id} className="mt-10 scroll-mt-6">
          <h2 className="text-xl font-semibold text-tinta">{p.titulo}</h2>
          <p className="mt-1 text-sm text-neutral-500">
            {p.url} · {p.paraQuien}
          </p>
          <p className="mt-3 text-sm text-neutral-700">{p.resumen}</p>

          <ul className="mt-3 flex flex-wrap gap-2 text-xs">
            {p.secciones.map((s) => (
              <li key={s.id}>
                <a href={`#${p.id}-${s.id}`} className="rounded-full bg-white px-3 py-1 text-neutral-600 ring-1 ring-neutral-200 hover:text-marca">
                  {s.titulo}
                </a>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-col gap-4">
            {p.secciones.map((s) => (
              <article
                key={s.id}
                id={`${p.id}-${s.id}`}
                className={`scroll-mt-6 rounded-2xl border bg-white p-5 ${s.estado === 'disponible' ? 'border-neutral-200' : 'border-dashed border-neutral-300'}`}
              >
                <header className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-tinta">{s.titulo}</h3>
                  {s.estado === 'disponible' ? (
                    <Etiqueta color="verde">Disponible</Etiqueta>
                  ) : (
                    <Etiqueta color="ambar">Próximamente · {s.fase}</Etiqueta>
                  )}
                </header>
                {s.intro ? <p className="mt-2 text-sm text-neutral-600">{s.intro}</p> : null}
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-neutral-700">
                  {s.pasos.map((paso, i) => (
                    <li key={i}>{paso}</li>
                  ))}
                </ol>
                {s.estado === 'disponible' && s.enlaces?.length ? (
                  <div className="mt-4 flex flex-wrap gap-3">
                    {s.enlaces.map((e) => (
                      <Link key={e.ruta} href={e.ruta} className="text-sm font-medium text-marca underline">
                        {e.texto} →
                      </Link>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ))}

      <section id="preguntas" className="mt-10 scroll-mt-6">
        <h2 className="text-xl font-semibold text-tinta">Preguntas frecuentes</h2>
        <div className="mt-4 divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white">
          {PREGUNTAS.map((q) => (
            <details key={q.pregunta} className="group px-5 py-4">
              <summary className="cursor-pointer font-medium text-tinta">{q.pregunta}</summary>
              <p className="mt-2 text-sm text-neutral-700">{q.respuesta}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
