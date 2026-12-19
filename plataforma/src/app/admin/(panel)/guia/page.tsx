import type { Metadata } from 'next';
import Link from 'next/link';
import { Etiqueta } from '@/components/panel/ui';
import { requireAdmin } from '@/lib/guardias';
import {
  buscarEnGuia,
  buscarPreguntas,
  CATEGORIAS,
  GUIA,
  PREGUNTAS,
  seccionesPorCategoria,
  type CategoriaGuia,
  type PortalGuia,
  type SeccionGuia,
} from '@/lib/guia/contenido';

export const metadata: Metadata = { title: 'Guía — Admin Arkava' };

const COLOR_PORTAL = { admin: 'marca', obra: 'ambar', somos: 'verde' } as const;

/** Una sección de la guía: título, portal, estado, pasos y enlaces. */
const Articulo = ({ s, portal, mostrarPortal }: { s: SeccionGuia; portal: PortalGuia; mostrarPortal: boolean }) => (
  <article
    id={`${portal.id}-${s.id}`}
    className={`scroll-mt-6 rounded-2xl border bg-white p-5 ${s.estado === 'disponible' ? 'border-neutral-200' : 'border-dashed border-neutral-300'}`}
  >
    <header className="flex flex-wrap items-center gap-2">
      <h3 className="font-semibold text-tinta">{s.titulo}</h3>
      {mostrarPortal ? <Etiqueta color={COLOR_PORTAL[portal.id]}>{portal.titulo}</Etiqueta> : null}
      {s.estado === 'disponible' ? <Etiqueta color="verde">Disponible</Etiqueta> : <Etiqueta color="ambar">Próximamente · {s.fase}</Etiqueta>}
    </header>
    {mostrarPortal ? <p className="mt-1 text-xs text-neutral-500">{portal.url}</p> : null}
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
);

const pestana = (activa: boolean) =>
  `rounded-lg px-4 py-2 text-sm font-medium ${activa ? 'bg-marca text-white' : 'border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'}`;

export default async function Guia({ searchParams }: { searchParams: Promise<{ vista?: string; tema?: string; q?: string }> }) {
  await requireAdmin();
  const { vista, tema, q } = await searchParams;
  const porPortal = vista === 'portal';
  const temaActivo = CATEGORIAS.find((c) => c.id === tema)?.id as CategoriaGuia | undefined;
  const consulta = q?.trim() ?? '';
  const resultados = consulta ? buscarEnGuia(consulta) : [];
  const preguntas = consulta ? buscarPreguntas(consulta) : [];
  const total = resultados.length + preguntas.length;

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold text-tinta">Guía de los portales</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Cómo funciona cada portal y cómo usarlo, paso a paso. Si es la primera vez, empieza por &quot;Primeros pasos y rutina&quot;; si buscas cómo hacer algo puntual, usa el buscador o las preguntas frecuentes.
      </p>

      <p className="mt-3 text-sm">
        Para imprimir:{' '}
        <Link href="/guia/imprimir/empleado" className="font-medium text-marca underline">instructivo del empleado</Link> ·{' '}
        <Link href="/guia/imprimir/encargado" className="font-medium text-marca underline">instructivo del encargado</Link> ·{' '}
        <Link href="/empleados/pines" className="font-medium text-marca underline">hoja de PIN</Link>
      </p>

      <form className="mt-5 flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">Buscar en la guía</label>
        <input
          id="q"
          name="q"
          defaultValue={consulta}
          placeholder="Buscar: PIN, tablet, préstamo, cerrar catorcena, olvidó salida…"
          className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-marca"
        />
        <button type="submit" className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium hover:bg-neutral-50">
          Buscar
        </button>
      </form>

      {consulta ? (
        <section className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-tinta">
              {total} {total === 1 ? 'resultado' : 'resultados'} para &quot;{consulta}&quot;
            </h2>
            <Link href="/guia" className="text-sm text-marca underline">Limpiar</Link>
          </div>
          <div className="mt-4 flex flex-col gap-4">
            {total === 0 ? (
              <p className="text-sm text-neutral-500">No hay nada con esas palabras. Prueba con otra, o revisa las preguntas frecuentes.</p>
            ) : (
              <>
                {preguntas.map((p) => (
                  <article key={p.pregunta} className="rounded-2xl border border-neutral-200 bg-white p-5">
                    <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">Pregunta frecuente</p>
                    <h3 className="mt-1 font-semibold text-tinta">{p.pregunta}</h3>
                    <p className="mt-2 text-sm text-neutral-700">{p.respuesta}</p>
                  </article>
                ))}
                {resultados.map(({ portal, seccion }) => (
                  <Articulo key={`${portal.id}-${seccion.id}`} s={seccion} portal={portal} mostrarPortal />
                ))}
              </>
            )}
          </div>
        </section>
      ) : (
        <>
          <nav aria-label="Cómo ver la guía" className="mt-6 flex gap-2">
            <Link href="/guia" className={pestana(!porPortal)} aria-current={!porPortal ? 'page' : undefined}>
              Por tema
            </Link>
            <Link href="/guia?vista=portal" className={pestana(porPortal)} aria-current={porPortal ? 'page' : undefined}>
              Por portal
            </Link>
          </nav>

          {porPortal ? (
            <>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {GUIA.map((p) => (
                  <a key={p.id} href={`#${p.id}`} className="rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-marca-pastel">
                    <p className="font-semibold text-marca">{p.titulo}</p>
                    <p className="mt-1 text-xs text-neutral-500">{p.url}</p>
                    <p className="mt-2 text-sm text-neutral-600">{p.paraQuien}</p>
                  </a>
                ))}
              </div>
              {GUIA.map((p) => (
                <section key={p.id} id={p.id} className="mt-10 scroll-mt-6">
                  <h2 className="text-xl font-semibold text-tinta">{p.titulo}</h2>
                  <p className="mt-1 text-sm text-neutral-500">
                    {p.url} · {p.paraQuien}
                  </p>
                  <p className="mt-3 text-sm text-neutral-700">{p.resumen}</p>
                  <div className="mt-5 flex flex-col gap-4">
                    {p.secciones.map((s) => (
                      <Articulo key={s.id} s={s} portal={p} mostrarPortal={false} />
                    ))}
                  </div>
                </section>
              ))}
            </>
          ) : (
            <>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {CATEGORIAS.map((c) => {
                  const secciones = seccionesPorCategoria(c.id);
                  const portales = [...new Set(secciones.map((s) => s.portal.titulo))];
                  return (
                    <Link
                      key={c.id}
                      href={temaActivo === c.id ? '/guia' : `/guia?tema=${c.id}#tema`}
                      aria-current={temaActivo === c.id ? 'true' : undefined}
                      className={`rounded-2xl border p-4 transition hover:border-marca-pastel ${temaActivo === c.id ? 'border-marca bg-suave' : 'border-neutral-200 bg-white'}`}
                    >
                      <p className="font-semibold text-marca">{c.titulo}</p>
                      <p className="mt-1 text-sm text-neutral-600">{c.descripcion}</p>
                      <p className="mt-2 text-xs text-neutral-500">
                        {secciones.length} {secciones.length === 1 ? 'tema' : 'temas'} · {portales.join(', ')}
                      </p>
                    </Link>
                  );
                })}
              </div>

              <div id="tema" className="scroll-mt-6">
                {(temaActivo ? CATEGORIAS.filter((c) => c.id === temaActivo) : CATEGORIAS).map((c) => (
                  <section key={c.id} className="mt-10">
                    <h2 className="text-xl font-semibold text-tinta">{c.titulo}</h2>
                    <p className="mt-1 text-sm text-neutral-500">{c.descripcion}</p>
                    <div className="mt-5 flex flex-col gap-4">
                      {seccionesPorCategoria(c.id).map((s) => (
                        <Articulo key={`${s.portal.id}-${s.id}`} s={s} portal={s.portal} mostrarPortal />
                      ))}
                    </div>
                  </section>
                ))}
                {temaActivo ? (
                  <Link href="/guia" className="mt-6 inline-block text-sm text-marca underline">
                    Ver todos los temas
                  </Link>
                ) : null}
              </div>
            </>
          )}
        </>
      )}

      <section id="preguntas" className="mt-12 scroll-mt-6">
        <h2 className="text-xl font-semibold text-tinta">Preguntas frecuentes</h2>
        <div className="mt-4 divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white">
          {PREGUNTAS.map((p) => (
            <details key={p.pregunta} className="px-5 py-4">
              <summary className="cursor-pointer font-medium text-tinta">{p.pregunta}</summary>
              <p className="mt-2 text-sm text-neutral-700">{p.respuesta}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
