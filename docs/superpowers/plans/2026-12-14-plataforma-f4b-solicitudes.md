# Plataforma interna — F4b (solicitudes del empleado) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Desde Somos Arkava el empleado pide permisos y reporta incapacidades con soporte; administración las aprueba o rechaza en una bandeja, y lo aprobado corrige solo los días (puntos, ausencias, llamados).

**Spec:** `docs/plataforma/modelo-datos.md` §7 (permisos, incapacidades), `docs/colaboradores/README.md` §3, `docs/plataforma/plan-v1.md` (Fase 4). Adelantos (préstamos) quedan fuera hasta que Arkava defina monto máximo y frecuencia.

## Diseño

- **Permisos** (tabla existente): el empleado crea `pendiente` con `origen = 'empleado'` (día(s), salida temprana con hora, llegada tarde con hora; motivo). Fechas: desde 7 días atrás (justificar) hasta 90 días adelante; rango de días máximo 30.
- **Incapacidades** (tabla nueva, modelo §7): `tipo` (`enfermedad_general`, `accidente_laboral`, `licencia`), `fecha_inicio`, `fecha_fin` (máx. 180 días), `entidad` (EPS/ARL), `soporte_path` (foto o PDF en el bucket privado `documentos`, `incapacidades/<id>/…`), `observacion`, estado común (`pendiente`, `aprobada`, `rechazada`, `cancelada`), `resuelta_por/en`, `comentario_admin`.
- `resolver_permiso` y `resolver_incapacidad` (SQL): solo una pendiente; rechazar exige comentario. `cancelar_solicitud` del empleado: solo las suyas pendientes.
- **Efecto:** una incapacidad aprobada cuenta como permiso de día completo en el cierre, en la asistencia del día y en el tablero semanal. Al aprobar (permiso o incapacidad) se recalculan los días ya cerrados.
- **Somos:** pestaña "Solicitudes": pedir permiso, reportar incapacidad con foto del soporte, ver estado y comentario, cancelar las pendientes.
- **Admin:** bandeja "Solicitudes" (pendientes / resueltas) con soporte, aprobar o rechazar con comentario; tarjeta en el inicio.

## Tasks

### Task 1: Base de datos
- [ ] Migración `incapacidades`, funciones de resolver y cancelar; tests PGlite. Commit.

### Task 2: Reglas y cierre
- [ ] Validación de solicitudes (permiso del empleado, incapacidad, soporte) con tests; incapacidades aprobadas en cierre, asistencia y tablero. Commit.

### Task 3: Somos
- [ ] Página Solicitudes (formularios, lista, cancelar), navegación. Commit.

### Task 4: Admin, guía y docs
- [ ] Bandeja, inicio, barra lateral; guía y docs; `supabase db push`. Commit.
