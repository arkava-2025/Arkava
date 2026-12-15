# Plataforma interna — V2a (nómina: periodos y liquidación) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Abrir una catorcena, liquidar a cada empleado con su colilla pre-cargada desde la plataforma (días, dominicales/festivos, auxilio, destajo medido, permisos remunerados, retenido, seguridad social), revisarla y aprobarla con líneas manuales, y comparar el neto con el Excel (paralelo). El cierre, los PDF y los archivos de pago son V2c.

**Spec:** `docs/superpowers/plans/2026-12-14-plataforma-v2-nomina.md` (§2–§5, §7 V2a, §8 propuestas aceptadas el 2026-12-15 como valores editables).

## Decisiones de esta entrega
- Parámetros legales sembrados como **por confirmar** (bandera `confirmado = false`, aviso en pantalla): SMMLV y auxilio 2025 como referencia; recargo dominical/festivo por etapas (80 % desde 2025-07-01, 90 % desde 2026-07-01, 100 % desde 2027-07-01); hora extra diurna 25 %; retenido 5 %; seguridad social por periodo **vacía** (sin descuento hasta que admin la escriba).
- Liquidaciones solo para quien tiene algo que pagar (devengo > 0) o líneas manuales.
- Un día con marcaciones en revisión no se paga (aviso); un día con entrada y sin salida se paga (aviso).
- El día dominical o festivo trabajado se paga completo con la tarifa dominical/festiva (propia o diaria × (1 + recargo)), no como básico.
- Horas extra: solo aviso con la sugerencia (salida > hora de salida + 30 min); admin las agrega como línea manual.
- Destajo solo para quienes cobran por destajo o mixto; quien cobra por día y participa en un avance no cobra dos veces.
- Recalcular reemplaza solo las líneas automáticas de colillas en borrador; las aprobadas y las manuales no se tocan.

## Tasks

### Task 1: Base de datos
- [ ] Migración (parámetros, conceptos, periodos, liquidaciones, líneas, deducciones recurrentes, paralelo; funciones abrir_periodo, guardar_liquidacion, línea manual, aprobar/desaprobar, totales). Tests PGlite. Commit.

### Task 2: Motor de cálculo
- [ ] `src/lib/nomina/calculo.ts` puro con tests (por día, destajo, mixto, cuadrilla, tarifa que cambia, dominical/festivo, auxilio, permiso remunerado, retenido, seguridad social, avisos). Commit.

### Task 3: Datos y recálculo
- [ ] Carga del periodo y recálculo por lotes. Commit.

### Task 4: Pantallas
- [ ] Nómina (periodos), liquidación, colilla (líneas manuales, aprobar), paralelo, parámetros; barra lateral. Commit.

### Task 5: Guía, docs y Supabase
- [ ] Guía, docs, `supabase db push`. Commit.
