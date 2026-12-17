# Plataforma interna — V2d (nómina: Somos y puntos) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el empleado vea en Somos sus colillas cerradas (PDF) y sus saldos de préstamos y retenido; que pueda canjear sus puntos por un bono en dinero que se paga en la nómina siguiente; y que la liquidación de puntos al retiro se pague sola en la última nómina.

**Spec:** `docs/superpowers/plans/2026-12-14-plataforma-v2-nomina.md` (§3 bono por canje y liquidación al retiro, §5 Somos, §7 V2d) y `docs/colaboradores/puntos.md` (§2 escala, §3 cortes, §5 cómo se canjea). Sin catálogo de premios ni fechas exactas de las ventanas: reglas configurables y apagadas de entrada.

## Decisiones de esta entrega
- **Canje = bono en dinero por todo el saldo** (decidido: "al canjear, el saldo vuelve a cero"). Valor con la escala por tramos al momento de pedirlo. El catálogo de premios queda para cuando Arkava lo defina.
- **Reglas en `parametros.canjes`**, apagadas: `habilitados`, `ventanas` (lista de rangos `MM-DD`, propuesta: 18–31 de marzo, 17–30 de junio, 1–14 de diciembre), `libre_en_tope` (con el saldo en 2.400 se canjea en cualquier momento, decidido) y `minimo` (puntos mínimos; vacío = sin mínimo). Se editan en admin.
- **Pedir reserva los puntos**: un movimiento `canje` por todo el saldo. Rechazar o cancelar crea un `reverso` que los devuelve. Aprobado es definitivo.
- **Se paga en la nómina siguiente**: un canje aprobado entra como devengo `bono_puntos` (referencia `canje:<id>`) en la primera colilla en borrador que se calcule y no esté ya en otro periodo. Queda "pagado" cuando esa colilla se cierra.
- **Liquidación al retiro**: el movimiento `liquidacion_retiro` con valor entra como devengo `liquidacion_puntos` (referencia `puntos:<id>`) en la siguiente nómina, aunque la persona ya no trabaje en el periodo.
- Bono y liquidación **no son trabajo**: no activan la seguridad social ni los descuentos fijos. Sí cuentan para descontar préstamos (el neto nunca queda negativo).
- **Somos · Pagos**: colillas cerradas o pagadas de la persona (PDF, solo las suyas), préstamos y adelantos con saldo, retenido por obra.

## Tasks

### Task 1: Base de datos
- [ ] Migración: concepto `liquidacion_puntos`, `parametros.canjes`, tabla `canjes`, `solicitar_canje`, `resolver_canje`, `cancelar_canje`. Tests PGlite. Commit.

### Task 2: Motor y recálculo
- [ ] `calcularColilla` con pagos de puntos; `cargar` trae canjes aprobados y liquidaciones pendientes (y a quien ya se retiró). Tests. Commit.

### Task 3: Pantallas
- [ ] Admin: canjes en la bandeja de solicitudes, reglas de canje en Puntos. Somos: canje en Mis puntos, página Pagos (colillas PDF, saldos). Commit.

### Task 4: Guía y docs
- [ ] Guía, docs de nómina y puntos, preguntas abiertas. Migración lista para `supabase db push`. Commit.
