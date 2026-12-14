# Plataforma interna — Preparación del piloto (Fase 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar listo el arranque real: cargar a todo el equipo de una vez, repartir PIN temporales impresos, instructivos para pegar junto a la tablet, aviso si el cierre nocturno falla y un tablero semanal de asistencia.

**Spec:** `docs/plataforma/plan-v1.md` (Fase 5), `docs/VISION-2027.md` (sin asignación previa a obras), `docs/plataforma/acceso.md` (PIN temporal, primer ingreso).

## Diseño

- **Importar empleados** (`/empleados/importar`): CSV (Excel → "CSV UTF-8"), separador `;` o `,`, encabezados en español. Columnas: `cedula, nombres, apellidos, telefono, correo, cargo, fecha_ingreso, tipo_pago, tarifa_diaria, tipo_contrato, inicio_contrato, fin_contrato, banco, tipo_cuenta, numero_cuenta`. Fechas `AAAA-MM-DD` o `DD/MM/AAAA`; valores con o sin puntos de miles. Cada fila se valida con las mismas reglas del formulario (`validarNuevoEmpleado`), más cédulas repetidas en el archivo o ya existentes. Paso 1: vista previa (no escribe). Paso 2: crea los válidos y genera a cada uno un PIN temporal; la hoja de PIN se muestra una sola vez (los PIN no se guardan en claro).
- **Hoja de PIN** (`/empleados/pines`): elegir empleados (sin PIN o con PIN temporal por defecto) → genera PIN temporales y muestra tarjetas para imprimir y recortar (nombre, cédula, PIN, cómo entrar a Somos y marcar).
- **Instructivos** (`/guia/imprimir/empleado`, `/guia/imprimir/encargado`): una hoja carta con el logo, pasos cortos y grandes.
- **Salud del cierre** (inicio de admin): aviso si `ultimo_cierre` está atrasado (después de las 02:00 no cerró ayer) o si el último `cierre_diario` en auditoría trae errores.
- **Tablero semanal** (`/asistencia/semana`): por empleado vinculado y día (lunes a domingo): hora de entrada con su estado (a tiempo, tarde, muy tarde), sin salida, ausente, permiso, festivo/domingo, en revisión; totales de la semana.

## Tasks

### Task 1: Importar empleados y hoja de PIN
- [ ] `src/lib/empleados/importar.ts` (parseo CSV, mapeo de columnas, normalización, validación por fila) con tests; acciones de vista previa e importación; hoja de PIN imprimible; `/empleados/pines`. Commit.

### Task 2: Instructivos y salud del cierre
- [ ] Páginas imprimibles; `saludDelCierre` puro con tests y aviso en el inicio. Commit.

### Task 3: Tablero semanal
- [ ] `tableroSemana` puro con tests; página `/asistencia/semana`. Commit.

### Task 4: Guía y docs
- [ ] Guía (importar, PIN impresos, instructivos, tablero), plan-v1. Commit.
