# Plataforma interna — F3a (motor de jornada y puntos) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada noche el sistema evalúa la jornada de cada empleado asignado (últimos 7 días cerrados) y deja sus movimientos de puntos y novedades correctos, idempotentes y corregibles; admin ve saldos, pasivo, movimientos, registra permisos y ajusta puntos.

**Spec:** `docs/superpowers/plans/2026-12-11-plataforma-f3-reglas.md` (sección F3a, Decisiones y propuestas aceptadas por el usuario el 2026-12-12: "arranca la F3a"), `docs/VISION-2027.md`, `docs/colaboradores/puntos.md`, `docs/plataforma/modelo-datos.md` §6–7.

## Diseño

**Motor puro** (`src/lib/reglas/jornada.ts`): `evaluarDia(e: EntradaDia, reglas: ReglasPuntos) → ResultadoDia`.
- `EntradaDia`: `fecha`, `diaSemana` (1 lun … 7 dom), `festivo`, `obra { hora_entrada, hora_salida, hora_salida_sabado, corte_puntos_min, corte_tarde_min, corte_grave_min }`, `especial { hora_entrada?, hora_salida? } | null`, `permisos: { tipo: 'dias'|'salida_temprana'|'llegada_tarde' }[]`, `entrada?: 'HH:MM'`, `salida?: 'HH:MM'` (horas de Bogotá de las marcaciones válidas).
- `ReglasPuntos`: `{ puntualidad: 10, tardanzaPorMinuto: 1, tardanzaTope: 10, salidaPorMinuto: 1, salidaTope: 10 }` (desde `puntos_reglas`).
- Horario del día: entrada = especial ?? obra; salida = especial ?? (sábado ? `hora_salida_sabado` : `hora_salida`). Opcional = domingo o festivo.
- Con entrada: `minutosTarde = max(0, entrada − horaEntrada)`; `llegada` por cortes; **+puntualidad** si `minutosTarde ≤ corte_puntos` y hay salida; **tardanza** = `min(minutosTarde − corte_tarde, tope)` si `minutosTarde > corte_tarde`, no opcional y sin permiso `llegada_tarde`/`dias`; novedad `tardanza` si hubo tardanza penalizable; llamado `tardanza_grave` si `minutosTarde > corte_grave` (mismas exenciones). Con salida: `minutosTemprano = max(0, horaSalida − salida)`; si > 0, no opcional y sin permiso `salida_temprana`/`dias` → **salida temprana** `min(minutos, tope)` + llamado `salida_temprana`. Sin salida → novedad y llamado `sin_salida` (no en días opcionales).
- Sin entrada: día laboral sin permiso `dias` → novedad y llamado `ausencia`. Opcional → nada.
- Salida: `{ llegada, movimientos: { regla: 'puntualidad_diaria'|'tardanza_minuto'|'salida_temprana_minuto'; cantidad }[], novedades: { tipo; descripcion }[], llamados: { motivo; descripcion }[] }` (los llamados se guardan en F3b).

**Base de datos** (migración `20261215000100_puntos.sql`):
- `proyectos.hora_salida_sabado time not null default '12:00'` (check > entrada).
- `permisos` (modelo §7): `empleado_id, tipo, fecha_inicio, fecha_fin, hora, motivo, remunerado, estado ('pendiente','aprobada','rechazada','cancelada'), origen ('admin','empleado'), resuelta_por, resuelta_en, comentario_admin`.
- `parametros(clave pk, valor jsonb)` con `puntos_arranque` (null) y `firmante_memorando`.
- `puntos_reglas` (seed: `puntualidad_diaria` 10, `tardanza_minuto` −1 tope 10, `salida_temprana_minuto` −1 tope 10, `ajuste_manual`, `vencimiento_anual`, `liquidacion_retiro`), `puntos_escala` (seed 3 tramos), `puntos_movimientos` (`tipo`, `regla_id`, `referencia`, `cantidad`, `motivo`, `prueba`, `anulado_por`, `creado_por`), índice único parcial de movimientos vigentes de jornada.
- `novedades.referencia` no hace falta: las del sistema se identifican por `(empleado_id, fecha, tipo, origen = 'sistema')` (índice único parcial).
- `aplicar_jornadas(p jsonb)`: lote de días `{empleado, fecha, proyecto, prueba, movimientos, novedades}`; por día reversa/crea movimientos que cambiaron (tope 2.400 al acumular, saldo del mismo modo prueba/real), crea novedades del sistema que falten (salvo `ausencia` ya reportada por el encargado) y descarta las abiertas que ya no aplican.
- `ajustar_puntos(empleado, cantidad, motivo, admin)`, `valor_puntos(puntos)`, vista `puntos_saldos` (real y prueba).

**Cierre:** `src/lib/db/cierre.ts` carga, para un rango de fechas, asignaciones, marcaciones válidas, festivos, horarios especiales, permisos aprobados, obras y reglas; arma las `EntradaDia` (`armarDias`, puro y probado) y llama `aplicar_jornadas`. `/api/cron/cierre` (06:00 UTC = 01:00 Bogotá) recalcula de ayer hacia atrás 7 días. Recalcular (empleado, fecha) al revisar una marcación y al registrar/anular un permiso (solo días ya cerrados: `< hoy`).

## Tasks

### Task 1: Motor puro

- [ ] tests (FAIL→PASS) de todos los casos del plan F3 (7:00/16:30 → +10; 7:15 → 0; 7:25 → −5; 7:45 → −10 + llamado; sin salida; salida 16:20 → −10 + llamado; con permiso → 0; especial 15:00 → sin resta; sábado 12:00; domingo a tiempo +10 / tarde 0; festivo sin trabajar → nada; ausente → novedad + llamado; permiso de día → nada; `llegada_tarde` exime tardanza). Commit.
### Task 2: Migración

- [ ] tests PGlite: aplicar dos veces = mismo estado; cambio de resultado reversa y crea; tope 2.400; saldo negativo; prueba separada; novedad del sistema no duplica la del encargado y se descarta al corregirse; ajuste manual con motivo obligatorio; `valor_puntos(2000) = 560000`. Commit.
### Task 3: Cierre

- [ ] `armarDias` puro con tests (sin asignación → nada; marcaciones en revisión no cuentan; varias obras); capa de datos, ruta cron, `vercel.json`, recálculo en revisar marcación. Commit.
### Task 4: Admin

- [ ] Puntos (saldos, valor, pasivo, modo prueba, detalle y ajuste), Permisos (registrar/anular con recálculo), Parámetros (fecha de arranque, valores de reglas), hora de salida del sábado en la obra; etiqueta de llegada de la tablet con el horario del día. Commit.
### Task 5: Guía, docs y Supabase

- [ ] `supabase db push`; guía (Puntos, Permisos) con su tema; docs. Commit.
