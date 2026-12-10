# Rutas y páginas

Todas las rutas se generan en build (estático) y terminan en `/` (`trailingSlash: true` en `vercel.json`).

| Ruta | Archivo | Fuente de datos | Qué hace |
|---|---|---|---|
| `/` | `pages/index.astro` | Hygraph (`getHomePage`, `getGeneralPage`) | Home armada por secciones del CMS: Hero, Experiencia, Servicios, HowWeWorks, ProyectosHome, FaqHome, TestimonialsHome, Alianzas |
| `/servicios/` | `pages/servicios/index.astro` | `lib/servicios/hub.ts`, `lib/servicios-hero/spots.ts` | Hub de servicios: hero WebGL interactivo, tarjetas por tipo de proyecto y especialidad, tabla de precios de referencia, calculadora, proceso, garantías, FAQ |
| `/servicios/obra-blanca/` | `pages/servicios/obra-blanca.astro` | `landings/obra-blanca.ts` | Landing + etapas de obra |
| `/servicios/pintura/` | `pages/servicios/pintura.astro` | `landings/pintura.ts`, `pintura-colores.ts` | Landing + probador de color (WebGL2) |
| `/servicios/enchape/` | `pages/servicios/enchape.astro` | `landings/enchape.ts`, `enchape-opciones.ts` | Landing + simulador de enchape (WebGL2) |
| `/servicios/estuco/` | `pages/servicios/estuco.astro` | `landings/estuco.ts` | Landing + capas del estuco |
| `/servicios/cielo-raso/` | `pages/servicios/cielo-raso.astro` | `landings/cielo-raso.ts` | Landing + visor de cielo raso |
| `/servicios/muros-drywall/` | `pages/servicios/muros-drywall.astro` | `landings/muros-drywall.ts`, `drywall-composiciones.ts` | Landing + simulador acústico |
| `/servicios/muros-decorativos/` | `pages/servicios/muros-decorativos.astro` | `landings/muros-decorativos.ts` | Landing + galería |
| `/servicios/argamasa/` | `pages/servicios/argamasa.astro` | `landings/argamasa.ts` | Landing + ficha técnica |
| `/servicios/carpinteria/` | `pages/servicios/carpinteria.astro` | `landings/carpinteria.ts` | Landing + piezas a medida |
| `/proyectos/` | `pages/proyectos/index.astro` | Hygraph (`getPageProjects`) | Portafolio de proyectos |
| `/proyectos/[slug]/` | `pages/proyectos/[slug].astro` | Hygraph (`getAllProjects`, `getProject`) | Detalle de proyecto: galería, cliente, ubicación, servicios enlazados a sus landings (`enlaces-proyecto.ts`) |
| `/blog/` | `pages/blog/index.astro` | Colección `blog` | Listado de artículos |
| `/blog/[slug]/` | `pages/blog/[slug].astro` | Colección `blog` | Artículo con FAQ opcional |
| `/sobre-nosotros/` | `pages/sobre-nosotros.astro` | Estático en el componente | Historia, misión/visión, equipo |
| `/contacto/` | `pages/contacto.astro` | Estático | Formulario EmailJS, datos de contacto, mapa Leaflet |
| `/404` | `pages/404.astro` | — | Página de error (excluida del sitemap) |

## Elementos globales (en `BaseLayout.astro`)

- **Header** con menú y mega-menú de servicios (`ServiciosMenu.astro`: vista previa en desktop, acordeón en móvil).
- **Footer** con CTA, las 5 etapas, NAP en `<address>`, columnas de enlaces internos y cobertura.
- **Botón flotante de WhatsApp** (`WhatsappHome.astro`).
- **Schema LocalBusiness** en todas las páginas; cada página puede sumar su propio schema por la prop `schema`.

## Código heredado

`ServiciosRenderer.astro`, `lib/utils/servicios/` y las queries `getPageServices` / `getServicioByIds` venían de la versión anterior de servicios (alimentada por Hygraph). Ya no las usa ninguna página; las landings actuales viven en `lib/servicios/landings/`. Candidatas a borrar.
