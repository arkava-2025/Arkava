# Contenido y datos

La web toma contenido de tres lugares. Saber cuál es cuál evita editar en el sitio equivocado.

## 1. Hygraph (CMS)

Cliente: `src/lib/hygraph/client.ts` (`hygraphRequest`). Queries en `src/lib/hygraph/queries/`.

| Query | Qué trae | Dónde se usa |
|---|---|---|
| `getHomePage` | Página `home` con sus secciones | `/` |
| `getGeneralPage` | Datos generales (WhatsApp, redes, etc.) | `BaseLayout`, home, proyectos |
| `getPageProjects` | Página de proyectos | `/proyectos/` |
| `getAllProjects` | Slugs de todos los proyectos | `getStaticPaths` de `/proyectos/[slug]/` |
| `getProject` | Detalle de un proyecto | `/proyectos/[slug]/` |
| `getPageServices`, `getServicioByIds` | Servicios (versión anterior) | Sin uso |

Como el sitio es estático, **un cambio en Hygraph solo se ve después de un nuevo build/deploy**.

Después de cambiar el esquema en Hygraph: `pnpm codegen` para regenerar `src/gql/`.

## 2. Colecciones de Astro (`src/content/`)

Esquemas en `src/content/config.ts`.

| Colección | Campos principales | Uso |
|---|---|---|
| `blog` | title, description, pubDate, updatedDate, seoTitle, category, tags, image, readTime, faq[] | `/blog/` |
| `faqs` | question, answer | FAQ de la home |
| `testimonials` | quote, name, role, company, featured | Testimonios de la home |

Para publicar un artículo: crear un `.md` en `src/content/blog/`. `pubDate`/`updatedDate` alimentan el `lastmod` del sitemap.

## 3. Archivos TypeScript (`src/lib/servicios/`)

| Archivo | Contenido |
|---|---|
| `hub.ts` | Tarjetas, precios de referencia (`PRECIOS_ACTUALIZADOS`), calculadora, proceso, garantías y FAQ de `/servicios/` |
| `landings/<slug>.ts` | Todo el texto de cada landing (tipo `Landing` en `tipos.ts`) |
| `pintura-colores.ts`, `enchape-opciones.ts`, `drywall-composiciones.ts` | Datos de las herramientas interactivas |
| `enlaces-proyecto.ts` | Reglas que convierten el texto de servicios de un proyecto en enlaces a landings |
| `../servicios-hero/spots.ts` | Puntos interactivos del hero de `/servicios/` |

Al editar contenido de servicios, actualizar también `SERVICIOS_LASTMOD` en `astro.config.mjs`.

## Reglas de contenido

- Todo en español, tono profesional y elegante, nunca informal.
- Texto nuevo pasa por el skill `humanizer` antes de publicarse.
- No ofrecer "visita gratuita" ni "visita sin costo" en ningún contenido.
- Comfort Design es aliado, no competencia (ver plan 2027 §11).

## Formulario de contacto

`FormContact.astro` + `src/lib/utils/form-emailjs.ts`:
1. Valida nombre, correo y mensaje en el navegador.
2. Envía con EmailJS (clave pública `PUBLIC_EMAILJS_KEY`).
3. El lead llega solo por correo: no queda registro en ningún sistema.
