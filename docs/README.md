# Documentación Arkava

Contexto funcional y técnico de cada parte de la plataforma Arkava. La idea es que cualquier persona (o agente) que entre al proyecto entienda qué hace cada módulo, cómo está construido y qué falta, antes de tocar código o planear algo nuevo.

| Carpeta | Módulo | Estado |
|---|---|---|
| [`web/`](web/README.md) | Sitio público arkava.com.co | En producción |
| [`admin/`](admin/README.md) | Panel administrativo | En definición |
| [`colaboradores/`](colaboradores/README.md) | Somos Arkava (empleados) | En definición |
| [`encargado/`](encargado/README.md) | Encargado de obra | En definición |
| [`plataforma/`](plataforma/README.md) | Arquitectura y modelo de datos compartidos de los portales internos | En definición |

Visión general de la plataforma interna: [`VISION-2027.md`](VISION-2027.md). Decisiones pendientes: [`PREGUNTAS-ABIERTAS.md`](PREGUNTAS-ABIERTAS.md).

Otros documentos que ya existen:

- `docs/superpowers/` — specs y planes de implementación puntuales (ej. hero de servicios).
- `.claude/pipelines/seo/` — auditorías SEO, análisis de competencia y `PLAN-CRECIMIENTO-2027.md`.

## Cómo documentar un módulo

Cada carpeta tiene un `README.md` como punto de entrada. Cuando un módulo crezca, se parte en archivos por tema (como `web/`). Secciones mínimas:

1. **Propósito** — qué problema resuelve y para quién.
2. **Usuarios y permisos** — quién entra y qué puede hacer.
3. **Funcionalidades** — lista de lo que hace hoy.
4. **Cómo está construido** — stack, rutas, datos, integraciones.
5. **Relación con otros módulos** — qué datos comparte y con quién.
6. **Pendientes y decisiones abiertas.**

Mantener la documentación al día con cada cambio relevante; si el código y el doc no coinciden, manda el código y se corrige el doc.
