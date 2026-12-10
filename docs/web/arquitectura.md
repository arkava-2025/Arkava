# Arquitectura y stack

## Stack

| Pieza | Uso |
|---|---|
| Astro 5 | Framework; páginas `.astro` renderizadas en build |
| `@astrojs/react` | Islas interactivas (carruseles, galería, modal) |
| Tailwind CSS v4 | Estilos; config en CSS (`src/styles/global.css`), no hay `tailwind.config` activo |
| Hygraph + `graphql-request` | CMS headless |
| GraphQL Codegen | Tipos en `src/gql/` (`pnpm codegen`, no editar a mano) |
| GSAP / Framer Motion | Animaciones |
| Radix UI, componentes estilo shadcn | `src/components/ui/` |
| EmailJS | Envío del formulario de contacto desde el navegador |
| Vercel Analytics / Speed Insights | Métricas |
| pnpm | Gestor de paquetes |

## Estructura de carpetas

```
src/
  pages/          Rutas (ver rutas.md)
  layouts/        BaseLayout.astro (head, SEO, schema LocalBusiness, header/footer, WhatsApp flotante)
                  ConditionalLayout.astro (envuelve o no en BaseLayout)
  components/
    atoms/        Botones, títulos, Section, WhatsappHome
    molecules/    Menu, ServiciosMenu (mega-menú), FormContact, LeafletMap, carruseles, ImageModal
    organisms/    Secciones de página: Hero, Servicios, HowWeWorks, Footer, Header, ServiciosHero, ServiciosHub...
      servicio/   ServicioLanding.astro + herramientas interactivas por servicio
    templates/    SectionWrapper
    ui/           button, carousel (React)
    ComponentRenderer.astro   Pinta una sección del CMS según su tipo
  lib/
    hygraph/      client.ts + queries/
    servicios/    hub.ts, landings/*.ts, datos de herramientas (colores, enchapes, drywall)
    servicios-hero/  spots del hero 3D de /servicios
    utils/        sections (orden/mapeo de secciones), whatsapp, form-emailjs, markdown
  scripts/
    servicios-hero/     Lógica del hero WebGL de /servicios (con tests)
    servicios-landing/  Lógica de las herramientas de cada landing (con tests)
  content/        Colecciones Astro: blog, faqs, testimonials
  gql/            Tipos generados
  icons/          Iconos SVG como componentes Astro
public/           fuentes WOFF2, og, robots.txt, llms.txt, verificación de Google
```

Alias de import (en `astro.config.mjs`): `@` → `src`, `@components`, `@layouts`, `@styles`, `@lib`.

## Patrones clave

### Secciones dinámicas desde el CMS (home)
1. `getHomePage('home', stage)` trae la página y sus `sections` de Hygraph.
2. `buildOrderedSections()` las ordena según `sectionOrder` (`src/lib/utils/sections/mapping.ts`).
3. `ComponentRenderer.astro` busca el componente en `sectionMapping`; si no existe, pinta `NoComponentFile`.

Para agregar una sección nueva: crear el organismo, registrarlo en `sectionMapping` y en `sectionOrder`, y crear el modelo en Hygraph.

### Landings de servicios (contenido en código)
- Cada servicio tiene su archivo en `src/lib/servicios/landings/<slug>.ts` con el tipo `Landing` (`tipos.ts`).
- `ServicioLanding.astro` pinta la estructura común y arma el schema (WebPage + Service + BreadcrumbList + FAQPage).
- Cada página `src/pages/servicios/<slug>.astro` inyecta su herramienta propia (probador de pintura, simulador de enchape, visor de cielo raso, simulador acústico de drywall, etc.).

### Islas React
Solo lo interactivo usa React con `client:load` / `client:visible`. Todo lo demás es HTML estático. Las dependencias de islas están en `optimizeDeps.include` para evitar el error de Vite "Outdated Optimize Dep" en dev.

### WhatsApp centralizado
Todo enlace de WhatsApp pasa por `normalizeWhatsapp()` / `whatsappLink()` en `src/lib/utils/whatsapp.ts`. Número oficial de respaldo: `ARKAVA_WHATSAPP = 573207672761`.

### Modo preview
`HYGRAPH_IS_PREVIEW=yes` hace que las queries pidan el stage `DRAFT` en vez de `PUBLISHED`.

## Variables de entorno

| Variable | Uso |
|---|---|
| `HYGRAPH_ENDPOINT` | URL GraphQL de Hygraph (obligatoria) |
| `HYGRAPH_IS_PREVIEW` | `yes` para leer borradores |
| `PUBLIC_EMAILJS_KEY` | Clave pública de EmailJS (hay un valor de respaldo en el código) |

## Comandos

```bash
pnpm dev       # http://localhost:4321
pnpm build     # build a ./dist
pnpm preview
pnpm codegen   # regenerar tipos de Hygraph
pnpm lint
pnpm test      # tests de scripts de servicios (node --test)
```
