# Plataforma interna — F3c (alertas, vencimiento, retiro y limpieza) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cerrar la Fase 3: alertas automáticas por acumulación en el mes, vencimiento anual de los puntos, liquidación de puntos al retiro, aviso de llamados emitidos cuyo hecho desapareció y limpieza de fotos viejas de marcaciones.

**Spec:** `docs/superpowers/plans/2026-12-11-plataforma-f3-reglas.md` (F3c, propuestas 8–10), `docs/colaboradores/puntos.md` (vencimiento 31 de diciembre), `docs/plataforma/modelo-datos.md` §6 y §8. Base: rama `feat/plataforma-f3b` (PR #9).

## Diseño

**Base de datos** (migración `20261218000100_alertas.sql`):
- `alertas_reglas` (`codigo`, `nombre`, `umbral`, `activa`) con seed: `tardanzas_mes` 5, `ausencias_mes` 3, `sin_salida_mes` 3, `avances_diferencia_mes` 2.
- `alertas` (`regla_id`, `empleado_id`, `periodo` 'YYYY-MM', `conteo`, `estado` `nueva|vista|atendida|retirada`, `nota`, `atendida_por/en`), única por (regla, empleado, periodo).
- `evaluar_alertas(p_mes date)`: cuenta en el mes novedades no descartadas (tardanza y sin salida del sistema; ausencias de cualquier origen, una por día) y avances con diferencia positiva por encargado. Crea la alerta al llegar al umbral, actualiza el conteo, la retira si baja del umbral (si nadie la atendió) y la reabre si vuelve a subir. Idempotente.
- `llamados_atencion.hecho_corregido boolean`: `retirar_llamados` (nueva versión) marca emitidos y firmados cuyo hecho ya no aplica; `proponer_llamado` lo desmarca si el hecho vuelve.
- `puntos_movimientos.valor_pesos numeric`: valor del saldo liquidado o vencido con la escala.
- `liquidar_puntos(p_empleado, p_admin)`: movimiento `liquidacion_retiro` por el saldo real (si no es cero) con su valor en pesos. `cambiar_estado_empleado` (nueva versión) lo llama al retirar.
- `vencer_puntos(p_anio)`: por cada empleado con saldo real distinto de cero, movimiento `vencimiento` (referencia `vencimiento:<año>`, único) que lo deja en cero, con el valor en pesos de lo que vence. Idempotente.

**Cierre nocturno:** pasos independientes (uno que falle no frena los demás) y resumen en auditoría: 1) cerrar días; 2) alertas del mes actual y del mes del primer día cerrado; 3) cada noche `vencer_puntos(año anterior)` (solo vence lo que quede; tras la revisión pasó a correr primero y a no tocar a los retirados); 4) limpiar hasta 1.000 fotos de marcaciones de más de 90 días (borra el archivo y deja `foto_path` nulo).

**Admin:** Alertas (nuevas, vistas, atendidas con nota; reglas editables), Inicio con alertas nuevas, llamados pendientes y llamados con hecho corregido; aviso de vencimiento en noviembre y diciembre (Inicio y Puntos); llamado con aviso "el hecho se corrigió"; ficha de retirado con saldo pendiente → "Liquidar saldo".

## Tasks

### Task 1: Migración

- [ ] tests PGlite (RED→GREEN): alertas (umbral, conteo, retiro, reapertura, atendida no se reabre, regla inactiva), hecho corregido, liquidación al retiro (valor, idempotente, saldo negativo), vencimiento (cero, valor, idempotente, prueba no vence). Commit.

### Task 2: Cierre nocturno

- [ ] puros con tests: `mesesDeAlertas(fechas, hoy)`, `anioPorVencer(hoy, ultimo)`; capa de datos (alertas, vencimiento, limpieza de fotos); ruta del cron por pasos. Commit.

### Task 3: Admin

- [ ] Alertas (listado por estado, vista/atendida, reglas), Inicio, aviso de vencimiento, hecho corregido en llamados, liquidar saldo en la ficha. Commit.

### Task 4: Guía, docs y Supabase

- [ ] Guía (Alertas, vencimiento, retiro), docs (modelo, plan-v1, VISION), `supabase db push`. Commit.
