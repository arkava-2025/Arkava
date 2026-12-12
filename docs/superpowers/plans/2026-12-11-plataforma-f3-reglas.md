# Plataforma interna — F3 (reglas automáticas) Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Cada entrega (F3a, F3b, F3c) se ejecuta con su propio ledger y su revisión final.

**Goal:** Que el sistema cierre cada día solo: jornadas, puntos (con tope, saldo negativo y vencimiento), novedades automáticas, llamados de atención con su PDF y alertas, y que al día siguiente admin vea todo sin digitar nada.

**Architecture:** Un **motor de jornada** puro en TypeScript (`src/lib/reglas/`) decide, para un empleado y un día, qué pasó (llegada, salida, horas, ausencia, día opcional) y qué consecuencias tiene (movimientos de puntos, novedades, llamados propuestos), aplicando horario de la obra (entre semana o sábado), horarios especiales, permisos, domingos y festivos. Una **ruta de cron diaria** (`/api/cron/cierre`, protegida con `CRON_SECRET`) recalcula los **últimos 7 días** (las marcaciones sin internet pueden llegar hasta 7 días después) y aplica la diferencia de forma idempotente: los movimientos de puntos nunca se editan; si un día cambia (por una marcación que llegó tarde o una revisión de admin), el movimiento anterior se **reversa** y se crea el nuevo. Las acciones de admin que cambian un día (revisar marcación, registrar permiso) recalculan ese día de inmediato. Pantallas nuevas en admin para puntos, llamados, alertas y permisos.

**Tech Stack:** el de F2 + `pdf-lib` (PDF del memorando, JS puro).

**Spec:** `docs/VISION-2027.md` (reglas de asistencia y puntos, decisiones del 2026-12-07 y 2026-12-11), `docs/colaboradores/puntos.md` (escala, tope, cortes, vencimiento), `docs/plataforma/modelo-datos.md` §4–8 y §12, `docs/plataforma/plan-v1.md` Fase 3.

## Decisiones

**Del usuario (2026-12-11):** salida temprana sin permiso −1/min con **tope −10** y llamado propuesto; después de 7:30 **tope −10** y llamado; **hora de salida del sábado propia por obra**; memorando con **PDF provisional** hasta recibir la plantilla.

**Vigentes de antes:** +10 si entra hasta el corte de puntos **y** marca salida; 0 entre el corte de puntos y el de tardanza; −1/min desde el corte de tardanza; sin salida = pierde los +10 + llamado; domingos y festivos suman si trabaja a tiempo y nunca restan; saldo puede ser negativo; tope 2.400 (lo que no cabe no se suma); vence el 31 de diciembre; escala 150/300/500.

**Propuestas del agente (a confirmar en la revisión del plan):**
1. **Modo prueba:** los puntos se calculan desde que haya marcaciones, pero los anteriores a la **fecha de arranque oficial** (parámetro, pregunta abierta #13) quedan marcados como prueba: admin los ve, el saldo del empleado no los cuenta.
2. **Ausencia:** asignado a una obra, día laboral (lunes a sábado no festivo), sin marcación válida y sin permiso de día → novedad `ausencia` creada por el sistema (si el encargado ya la reportó, se enlaza en vez de duplicar) y **llamado propuesto** que admin anula si estaba justificada (pregunta abierta #12). No resta puntos.
3. **Un día con una sola marcación** cuenta como entrada sin salida (pierde los +10 y llamado "sin salida").
4. **Horario especial vigente** reemplaza la hora de entrada y/o salida del día para los cortes; la etiqueta de llegada en la tablet y en admin lo respeta.
5. **Permisos (F3, solo admin):** tabla `permisos` del modelo (§7) — tipo `dias`, `salida_temprana`, `llegada_tarde`, fechas, hora, motivo, remunerado — registrados por admin ya aprobados. En F4 el empleado los solicitará sobre la misma tabla.
6. **Tope 2.400:** al crear una acumulación se suma solo lo que cabe según el saldo en ese momento; reversos posteriores no reacomodan acumulaciones viejas (se documenta).
7. **Avance inflado:** medir un avance con diferencia positiva propone un llamado `avance_inflado` y cuenta para la alerta de avances con diferencia.
8. **Cierre:** todos los días a las 01:00 de Bogotá (06:00 UTC) recalcula los últimos 7 días. Vencimiento: el cierre del 1 de enero aplica el vencimiento del 31 de diciembre.
9. **Retiro:** al retirar a un empleado se registra `liquidacion_retiro` por su saldo y su valor en pesos con la escala (lo paga la nómina, V2).
10. **Limpieza de fotos:** el cierre borra las fotos de marcaciones con más de 90 días (la marcación queda).

## Entregas

### F3a — Motor de jornada y puntos

**Base de datos (migración nueva):**
- `proyectos.hora_salida_sabado time not null default '12:00'`.
- `permisos` (modelo §7) con `estado` y `origen ('admin','empleado')`.
- `parametros` (clave/valor tipado): `puntos_arranque` (date), `firmante_memorando` (text).
- `puntos_escala` (seed 1–800 $150, 801–1.600 $300, 1.601–2.400 $500), `puntos_reglas` (seed con los códigos del modelo §6), `puntos_movimientos` con `anulado_por uuid` (el reverso que lo anula) y `prueba boolean`; índice único parcial `(empleado_id, regla_id, referencia) where anulado_por is null and tipo in ('acumulacion','penalizacion')`; vista `puntos_saldos` (solo no prueba y no anulados).
- `aplicar_jornada(p_empleado, p_fecha, p_movimientos jsonb, p_novedades jsonb, p_llamados jsonb, p_prueba boolean)`: atómica e idempotente — compara con lo vigente y reversa/crea solo lo que cambió; respeta el tope 2.400 al acumular.
- `valor_puntos(p_puntos int) returns numeric` con la escala.

**Motor puro (`src/lib/reglas/`), con tests exhaustivos:**
- `contextoDia(fecha, festivos)` → laboral / domingo / festivo.
- `horarioDelDia(obra, fecha, horariosEspeciales, permisos)` → entrada, salida (sábado o entre semana), cortes, exenciones.
- `evaluarJornada(marcacionesValidas, horario, contexto)` → `{ llegada, minutosTarde, minutosSalidaTemprana, sinSalida, ausente, diaOpcional }`.
- `consecuencias(evaluacion)` → movimientos (`puntualidad_diaria` +10, `tardanza_minuto` −1..−10, `salida_temprana_minuto` −1..−10), novedades (`ausencia`, `tardanza`, `sin_salida`) y llamados (`tardanza_grave`, `sin_salida`, `salida_temprana`, `ausencia`).
- Casos de test mínimos: 7:00/16:30 → +10; 7:15 → 0; 7:25 → −5; 7:45 → −10 + llamado; sin salida → 0 (o la tardanza) + llamado; salida 16:20 sin permiso → −10 + llamado; con permiso → 0; horario especial de salida 15:00 → sin resta; sábado con salida 12:00; domingo a tiempo → +10 y tarde → 0 (nunca resta); festivo sin trabajar → nada; ausente en día laboral → novedad + llamado; con permiso de día → nada.

**Cierre y recálculo:**
- `/api/cron/cierre` (cron diario en `vercel.json`): recalcula los últimos 7 días para todos los asignados; registra un resumen en `auditoria`.
- Recalcular al revisar una marcación (F2c) y al registrar o anular un permiso.
- La etiqueta de llegada de la tablet y de admin usa `horarioDelDia` (corrige el pendiente de F2a: horarios especiales, domingos y festivos).

**Admin:**
- **Puntos**: saldos por empleado con su valor en pesos (escala) y el **pasivo total**; detalle de movimientos (con prueba/anulado visibles); ajuste manual con motivo obligatorio; parámetros (fecha de arranque, valores de las reglas).
- **Permisos**: registrar (empleado, tipo, fechas/hora, motivo) y anular; la ficha del empleado los muestra.
- Ficha de obra: hora de salida del sábado.

**Listo cuando:** con marcaciones reales, al día siguiente cada empleado tiene sus movimientos y novedades correctos, y una marcación revisada o un permiso registrado corrige el día solo.

### F3b — Llamados de atención

- `llamados_atencion` (modelo §5) con `referencia` (`jornada:<fecha>` o `avance:<id>`) para no duplicar; los crea `aplicar_jornada` como `pendiente` y `medir_avance` (nueva versión) cuando la diferencia es positiva.
- Admin → **Llamados**: pendientes, emitidos, firmados, anulados; **Emitir** genera el PDF provisional (`pdf-lib`: encabezado Arkava, razón social Aca-vamos S.A.S., empleado y cédula, fecha y hecho, descripción, firma del `firmante_memorando`, espacio de firma del empleado) en el bucket privado `documentos`; **Marcar firmado** (con foto o escaneo opcional); **Anular** con motivo.
- Ficha del empleado: llamados (cantidad y lista).

**Listo cuando:** un llamado propuesto por el cierre se emite como PDF y se marca firmado.

### F3c — Alertas, vencimiento, retiro y limpieza

- `alertas_reglas` (seed: 5 tardanzas en el mes, 3 ausencias en el mes, 3 sin salida en el mes, 2 avances con diferencia en el mes) y `alertas` (únicas por regla, empleado y periodo); el cierre las evalúa.
- Admin → **Alertas**: nuevas / vistas / atendidas, reglas editables. El inicio muestra alertas nuevas y llamados pendientes.
- Vencimiento anual en el cierre del 1 de enero; aviso en el panel en noviembre y diciembre.
- Liquidación al retiro (movimiento + valor con la escala) en `cambiar_estado_empleado` (nueva versión).
- Limpieza de fotos de marcaciones de más de 90 días.
- Guía de admin: secciones de puntos, permisos, llamados y alertas.

**Listo cuando:** las alertas aparecen solas, el saldo vence a fin de año y un retiro deja liquidados sus puntos.

## Review Focus (para las tres entregas)

1. **Recalcular un día dos veces** (cron + revisión de admin): mismo resultado, sin duplicar movimientos, novedades ni llamados.
2. **Una marcación sin internet que llega 3 días después**: el día se corrige (el +10 aparece, la ausencia se descarta y su llamado pendiente se anula).
3. **Tope 2.400 y saldo negativo** en el mismo periodo (penalizaciones con saldo en el tope).
4. **Horario especial, permiso y sábado** el mismo día.
5. **Cambio de hora del cierre por zona horaria**: el cron de las 06:00 UTC cierra el día correcto de Bogotá.

## Lo que se necesita de Arkava

| Qué | Para |
|---|---|
| Hora de salida real entre semana y sábado de cada obra | F3a (editable en el panel) |
| Fecha de arranque oficial de los puntos | F3a (antes de eso, modo prueba) |
| ¿Las ausencias generan llamado? | F3a (por defecto sí, como pendiente) |
| Plantilla del memorando y quién lo firma | F3b (hay provisional) |
