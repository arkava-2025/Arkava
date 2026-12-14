# Plataforma interna — F3b (llamados de atención) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El cierre y la medición de avances proponen llamados de atención; admin los emite como memorando en PDF (provisional), los marca firmados o los anula, y crea llamados a mano.

**Spec:** `docs/superpowers/plans/2026-12-11-plataforma-f3-reglas.md` (F3b), `docs/plataforma/modelo-datos.md` §5 (`llamados_atencion`), `docs/VISION-2027.md`. Base: rama `feat/plataforma-f3` (F3a, PR #8).

## Diseño

**Base de datos** (migración `20261216000100_llamados.sql`):
- Enums `motivo_llamado` (`tardanza_grave`, `sin_salida`, `salida_temprana`, `ausencia`, `avance_inflado`, `otro`), `origen_llamado` (`sistema`, `admin`), `estado_llamado` (`pendiente`, `emitido`, `firmado`, `anulado`).
- `llamados_atencion`: `empleado_id`, `fecha` (día del hecho), `motivo`, `origen`, `referencia` (`jornada:<fecha>` o `avance:<id>`), `descripcion`, `estado`, `documento_path`, `firma_path`, `emitido_por/en`, `firmado_en`, `anulado_por/en`, `motivo_anulacion`, `creado_por`. Índice único parcial `(empleado_id, motivo, referencia) where origen = 'sistema'`.
- `aplicar_jornadas` (nueva versión): además de puntos y novedades, recibe `llamados` por día. Crea los propuestos que falten (`pendiente`); si uno anulado por el sistema vuelve a aplicar, se reabre; los `pendiente` del sistema que ya no aplican se anulan con "Corregido por el sistema". Emitidos y firmados no se tocan.
- `medir_avance` (nueva versión): si lo medido es menor que lo reportado, propone `avance_inflado` al encargado que reportó (referencia `avance:<id>`); si una nueva medición coincide, el pendiente se anula solo.
- `crear_llamado` (admin, motivo y descripción obligatorios), `emitir_llamado` (pendiente → emitido con el path del PDF), `firmar_llamado` (emitido → firmado, foto o escaneo opcional), `anular_llamado` (pendiente o emitido → anulado, motivo obligatorio).
- Bucket privado `documentos` (PDF, JPG, PNG; 5 MB): `llamados/<id>/memorando.pdf`, `llamados/<id>/firma.<ext>`.

**Memorando** (`src/lib/llamados/memorando.ts`): `textoMemorando(datos)` puro (líneas del documento, probado) y `pdfMemorando(datos)` con `pdf-lib` (Helvetica, carta): encabezado Arkava / Aca-vamos S.A.S., ciudad y fecha, para (nombre, C.C., cargo), asunto por motivo, hecho y descripción, firma del `firmante_memorando` y espacio de recibido del empleado. Texto normalizado a WinAnsi.

**Admin:** Llamados (pendientes / emitidos / firmados / anulados, nuevo llamado, firmante), detalle (emitir → PDF, ver PDF con URL firmada, marcar firmado con archivo opcional, anular con motivo), ficha del empleado con sus llamados. Guía y docs.

## Tasks

### Task 1: Migración

- [ ] tests PGlite (RED→GREEN): jornada con llamado crea pendiente, aplicar dos veces no duplica, al corregirse se anula y al volver se reabre, emitido no se toca; medir de menos propone `avance_inflado` al encargado y medir exacto lo anula; emitir/firmar/anular respetan estados y motivo obligatorio; crear manual exige descripción. Commit.

### Task 2: Memorando PDF

- [ ] `pdf-lib`; tests de `textoMemorando` (motivo → asunto, fechas largas, C.C., firmante vacío) y de `pdfMemorando` (empieza con `%PDF`, 1 página, caracteres fuera de WinAnsi no rompen). Commit.

### Task 3: Cierre y admin

- [ ] El cierre envía `llamados`; capa de datos `src/lib/db/llamados.ts`; páginas Llamados y detalle; acciones con auditoría; firmante en parámetros; barra lateral. Commit.

### Task 4: Ficha, guía, docs y Supabase

- [ ] Llamados en la ficha del empleado; guía (sección Llamados disponible); docs (modelo, plan-v1); `supabase db push`. Commit.
