# Plataforma interna — V2c (nómina: cierre y salidas) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cerrar una catorcena (inmodificable), sacar las colillas en PDF, los archivos para pagar (Bancolombia, Nequi y los demás), marcarla pagada y ver el costo de mano de obra por obra.

**Spec:** `docs/superpowers/plans/2026-12-14-plataforma-v2-nomina.md` (§2 estados, §5 pantallas Pagos y Costos por obra, §6 seguridad, §7 V2c). Preguntas N7 (formatos de pago) y N9 (formato de colilla) sin respuesta: formatos provisionales y fáciles de cambiar.

## Decisiones de esta entrega
- **Cerrar** exige todas las colillas aprobadas y ninguna con neto negativo. Pasa las colillas a `cerrada`, guarda la cuenta de pago de cada persona tal como estaba al cerrar (banco, tipo y número) y marca `liquidado` los avances pagados en el periodo (ya no se vuelven a medir ni a pagar). No hay reapertura: un error se corrige con una línea en el siguiente periodo.
- Los préstamos, retenidos y caspete no necesitan movimientos al cerrar: sus saldos ya salen de las líneas de la colilla (decisión de V2b).
- **Colillas PDF** generadas al pedirlas, desde datos cerrados que no cambian (no se guardan en el bucket). Formato provisional con la estructura de hoy (Aca-vamos S.A.S., obra · detalle · und · cantidad · V/U · total, deducciones, a pagar, firma del trabajador). Una por persona o todas en un PDF para imprimir.
- **Archivos de pago** generados al descargarlos, sin guardarse ni registrarse en logs (llevan números de cuenta): CSV provisional para Bancolombia, lista para Nequi y lista de "sin cuenta u otro banco" (efectivo o transferencia manual). Solo con el periodo cerrado o pagado. La descarga queda en la auditoría (sin números).
- **Marcar pagado**: periodo cerrado → pagado, con fecha.
- **Costos por obra**: mano de obra por obra (días y destajo) de los últimos 6 periodos; lo que no tiene obra (auxilio, permisos, líneas manuales) aparte.

## Tasks

### Task 1: Base de datos
- [ ] Migración: cuenta de pago en la colilla, `cerrar_periodo`, `marcar_pagado`. Tests PGlite. Commit.

### Task 2: Colilla PDF y archivos de pago
- [ ] `src/lib/nomina/colilla-pdf.ts` y `src/lib/nomina/pagos.ts` puros, con tests. Commit.

### Task 3: Datos, rutas y pantallas
- [ ] Cerrar y marcar pagado en el periodo, descargas (colilla, todas, Bancolombia, Nequi, otros), costos por obra. Commit.

### Task 4: Guía, docs y Supabase
- [ ] Guía, `docs/admin/nomina.md`, plan-v1, modelo de datos, preguntas abiertas. Migración lista para `supabase db push`. Commit.
