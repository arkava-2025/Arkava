# SEO, analítica y despliegue

## SEO técnico

| Elemento | Dónde |
|---|---|
| Title, description, canonical, OG | Props de `BaseLayout.astro` por página |
| Schema LocalBusiness | `BaseLayout.astro` (global) |
| Schema por página | Prop `schema`; landings generan WebPage + Service + BreadcrumbList + FAQPage |
| Sitemap | `@astrojs/sitemap` en `astro.config.mjs`; `lastmod` real solo para blog y servicios |
| robots.txt | `public/robots.txt` (bloquea `/404` y `/draft/`) |
| llms.txt | `public/llms.txt` (resumen para motores de IA) |
| Fuentes | WOFF2 con subset latino, precargadas en `BaseLayout` |
| Imágenes remotas | Dominios permitidos en `image.domains` (Hygraph, Cloudinary, Vercel Blob, Framer) |

Auditorías, planes y análisis de competencia viven en `.claude/pipelines/seo/`. El agente SEO está en `.claude/pipelines/seo/AGENT.md`.

## Analítica

- Vercel Analytics y Speed Insights (cargados en `BaseLayout`).
- Google Search Console: propiedad `https://www.arkava.com.co/` (archivo de verificación en `public/`). Skill `seo-gsc` para consultar datos.

## Despliegue

- Hosting en Vercel, build estático (`pnpm build` → `dist/`).
- `vercel.json`: `trailingSlash: true` y headers de seguridad (`nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`).
- Rama principal: `master`. Cada push genera deploy; los cambios en Hygraph requieren redeploy para verse.
