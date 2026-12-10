# Web pública — arkava.com.co

Sitio de marketing de Arkava: presenta servicios, proyectos y metodología, posiciona en Google (Medellín y Valle de Aburrá) y convierte visitas en contactos por WhatsApp y formulario.

- **URL:** https://www.arkava.com.co
- **Público:** clientes premium residenciales y sector hospitality en Medellín.
- **Objetivo de negocio:** generar leads calificados (WhatsApp / formulario de contacto).

## Índice

- [Arquitectura y stack](arquitectura.md)
- [Rutas y páginas](rutas.md)
- [Contenido y datos (Hygraph, colecciones, archivos TS)](contenido.md)
- [SEO, analítica y despliegue](seo-y-despliegue.md)

## Resumen rápido

| Tema | Cómo funciona |
|---|---|
| Framework | Astro 5, salida estática (SSG), islas React donde hay interacción |
| Estilos | Tailwind CSS v4 vía `@tailwindcss/vite` |
| CMS | Hygraph (GraphQL) para home, proyectos y datos generales |
| Contenido local | Blog, FAQs y testimonios en `src/content/`; landings de servicios en `src/lib/servicios/landings/*.ts` |
| Contacto | WhatsApp (`src/lib/utils/whatsapp.ts`) + formulario EmailJS |
| Hosting | Vercel (estático, `trailingSlash: true`) |
| Analítica | Vercel Analytics + Speed Insights; Google Search Console |

## Lo que la web NO hace hoy

- No tiene login, usuarios ni base de datos propia.
- No guarda los leads: el formulario solo envía un correo vía EmailJS.
- No tiene panel de administración propio; el contenido editable vive en Hygraph o en el repo.

Estos puntos son la base de lo que se plantea en `admin/`, `colaboradores/` y `encargado/`.
