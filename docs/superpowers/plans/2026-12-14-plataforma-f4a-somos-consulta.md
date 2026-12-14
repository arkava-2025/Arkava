# Plataforma interna — F4a (Somos Arkava: consultar) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El empleado entra desde su celular (cédula + PIN) y ve sus puntos con su valor en pesos, el historial explicado, sus jornadas y sus llamados de atención; en el primer ingreso cambia el PIN temporal que le entregó admin.

**Spec:** `docs/plataforma/plan-v1.md` (Fase 4), `docs/colaboradores/README.md` §3, `docs/colaboradores/puntos.md` (escala, tope, vencimiento), `docs/plataforma/acceso.md` (Somos: "Primer ingreso: admin entrega un PIN temporal y el empleado lo cambia"). Base: rama `feat/plataforma-f3c` (PR #10).

## Decisiones

- El empleado ve solo **su** información: toda consulta filtra por el `empleado_id` de la sesión.
- **Llamados:** solo emitidos y firmados (nunca los pendientes que admin no ha decidido ni los anulados). Puede abrir el PDF de su memorando.
- **Historial de puntos:** un renglón por jornada con el neto del día (los reversos y lo anulado se compensan y no se muestran) y un renglón por ajuste, vencimiento, liquidación o canje. La suma del historial es el saldo.
- **Modo prueba:** si no hay fecha de arranque o es futura, aviso "los puntos aún no cuentan" y el acumulado de prueba aparte.
- **Cambio de PIN:** 4 dígitos, confirmado, no predecible (mismas reglas que el PIN que genera admin: ni 1234 ni 0000 ni los últimos 4 de la cédula) y distinto del actual. Con PIN temporal el portal solo deja cambiarlo; después se puede cambiar pidiendo el actual (cuenta para el bloqueo por intentos). Cambiarlo cierra las otras sesiones (`sesion_version` + 1) y renueva la de este celular. Es el mismo PIN de la tablet.

## Tasks

### Task 1: Reglas puras

- [ ] tests (RED→GREEN): `progresoTramos(saldo, escala)` (tramo actual, valor del siguiente punto, cuántos faltan para el siguiente tramo, % del tope); `historialEmpleado(movimientos)` (neto por jornada sin reversos, detalle legible, otros movimientos, suma = saldo); `validarNuevoPin(nuevo, confirmacion, documento)`. Commit.

### Task 2: Datos y PIN

- [ ] `src/lib/db/somos.ts` (resumen, movimientos, jornadas del último mes, llamados emitidos/firmados); `resolverCambioPin` con dependencias (tests); acción de cambio; `pin_temporal` en la sesión de Somos y redirección forzada a `/pin`. Commit.

### Task 3: Pantallas

- [ ] Inicio (saldo, valor, barra de tramos, avisos, últimas jornadas, llamados), Puntos (historial), Jornadas, Llamados (con PDF), Mi PIN; navegación inferior para celular. Commit.

### Task 4: Guía y docs

- [ ] Guía (portal Somos disponible), docs (colaboradores, plan-v1). Verificación con los datos de prueba en el navegador. Commit.
