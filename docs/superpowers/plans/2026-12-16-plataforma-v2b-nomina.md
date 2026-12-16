# Plataforma interna — V2b (nómina: préstamos, arriendos, caspete y retenidos) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que los préstamos, adelantos, arriendos, el caspete y la devolución del retenido entren solos a la colilla, con saldos reales; que el neto nunca quede negativo por un préstamo (lo que no alcanza queda de saldo); cargar los saldos iniciales del Excel con confirmación; y que el empleado pida adelantos desde Somos con reglas que admin configura.

**Spec:** `docs/superpowers/plans/2026-12-14-plataforma-v2-nomina.md` (§3 deducciones, §4 modelo, §5 pantallas, §7 V2b). Preguntas N8 y N10 sin respuesta: todo queda configurable.

## Decisiones de esta entrega
- **Un préstamo = una cuenta con saldo.** `prestamos` (tipo `adelanto`, `prestamo` o `arriendo`) con `monto`, `cuota` opcional y `cobrar_desde`. Saldo = monto − descuentos en colillas (líneas con referencia `prestamo:<id>`) − abonos aparte (pago en efectivo o condonación con motivo). La línea de la colilla **es** el abono: el cierre de V2c no tiene que crear abonos.
- **Cuota (N8 configurable):** vacía = se cobra todo el saldo en la siguiente nómina (regla actual); con valor = cuota fija por catorcena (excepciones y arriendos). Se puede cambiar en cualquier momento.
- **Tope de neto ≥ 0:** primero se restan seguridad social, retenido, caspete, descuentos fijos y líneas manuales; luego los préstamos del más antiguo al más nuevo hasta donde alcance. Lo no descontado queda de saldo y la colilla lo avisa. Si aun así queda negativo (caspete o manuales), se avisa y no se aprueba (regla de V2a).
- **Reserva entre periodos:** al calcular un periodo, el saldo descuenta lo que ya está en colillas de otros periodos (aunque sigan abiertos) para no cobrar dos veces.
- **Caspete por periodo:** admin pega la lista (`cédula;monto;detalle`) o borra cargos mientras el periodo está abierto y la colilla de esa persona sigue en borrador.
- **Retenidos:** saldo por empleado y obra = retenidos en colillas + saldo inicial − devoluciones. La devolución se programa en un periodo abierto y entra como devengo; no cobra seguridad social (no es trabajo).
- **Saldos iniciales del Excel:** admin pega `cédula;tipo;monto;detalle` (tipo `prestamo`, `arriendo` o `retenido`), ve la vista previa y confirma fila por fila.
- **Adelantos desde Somos (N10 configurable):** reglas en `parametros` (`adelantos`): habilitados (por defecto **no**), monto máximo por solicitud (vacío = sin tope) y máximo de adelantos activos con saldo. Admin aprueba o rechaza en Solicitudes; aprobado = préstamo activo que se cobra en la siguiente nómina.
- **Recalcular al editar:** agregar o quitar una línea manual, un cargo de caspete o una devolución recalcula solo la colilla de esa persona, para que el tope de préstamos se ajuste.

## Tasks

### Task 1: Base de datos
- [ ] Migración `20261225000100_prestamos_caspete_retenidos.sql`: `prestamos`, `prestamo_abonos`, `caspete_cargos`, `retenidos_movimientos`, regla `adelantos` en `parametros`, funciones (crear/aprobar/rechazar/cancelar/anular préstamo, abono, cuota, caspete con guardas, devolución, saldo inicial de retenido) y vista de saldos. Tests PGlite. Commit.

### Task 2: Motor
- [ ] `calcularColilla` recibe préstamos con saldo, caspete, devoluciones y líneas manuales; aplica el tope por préstamo con avisos. Tests. Commit.

### Task 3: Datos y recálculo
- [ ] Carga de préstamos, caspete y devoluciones; recálculo de una sola colilla. Capa de datos de préstamos, caspete, retenidos, saldos iniciales y adelantos. Commit.

### Task 4: Pantallas admin
- [ ] Préstamos (lista, crear, detalle con movimientos, cuota, abono, condonar, anular), caspete del periodo, retenidos (saldo y devolución), saldos iniciales con vista previa, reglas de adelantos en Parámetros, adelantos en la bandeja de Solicitudes. Commit.

### Task 5: Somos
- [ ] Pedir adelanto (si está habilitado) y verlo en "Mis solicitudes". Commit.

### Task 6: Guía, docs y Supabase
- [ ] Guía de nómina, `docs/admin/nomina.md`, plan-v1, modelo de datos, preguntas abiertas; `supabase db push`. Commit.
