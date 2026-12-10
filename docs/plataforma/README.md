# Plataforma interna — arquitectura

Base técnica compartida por los tres portales internos. Visión y decisiones de negocio en [`VISION-2027.md`](../VISION-2027.md).

- [Modelo de datos](modelo-datos.md)
- [Acceso a los portales](acceso.md)
- [Plan de ejecución V1](plan-v1.md)

## Resumen

| Pieza | Decisión |
|---|---|
| App | Una sola app Next.js (App Router) + TypeScript + Tailwind CSS v4 en `plataforma/` del repo |
| Deploy | Proyecto Vercel aparte, Root Directory = `plataforma`. La web Astro de la raíz no se toca |
| Portales | `somos.arkava.com.co` (empleados), `obra.arkava.com.co` (dispositivo de obra), `admin.arkava.com.co` (administración) |
| Enrutamiento | `proxy.ts` lee el host y reescribe internamente a `app/somos/`, `app/obra/` o `app/admin/` (ej. `somos.arkava.com.co/puntos` → `/somos/puntos`). Acceder a `/admin/...` desde otro host se bloquea |
| Redirecciones | `www.arkava.com.co/somos-arkava` → `somos.`; `www.arkava.com.co/encargado` → `obra.` (en `vercel.json` de la web) |
| BD / Archivos | Supabase (São Paulo), plan free con keep-alive diario y backups propios. Solo desde el servidor |
| Acceso | Sesión propia JWT en cookie por portal (patrón Comfort) — [`acceso.md`](acceso.md) |
| Indexación | `noindex` en los tres subdominios |
| Zona horaria | `America/Bogota` para todo cálculo de jornadas y puntos |
| Referencia | Patrones de `Comfort-Design/admin` (Next.js + Supabase en Vercel) |
