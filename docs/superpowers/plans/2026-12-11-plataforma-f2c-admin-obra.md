# Plataforma interna — F2c (la obra vista desde admin) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que admin controle desde el panel todo lo que pasa en las obras: tablets (crear, emparejar, cambiar de obra, desactivar), asistencia del día con fotos y revisión de lo marcado sin internet, medición de avances contra lo reportado y gestión de novedades.

**Architecture:** Sobre F2a/F2b. Una migración agrega funciones atómicas: `revisar_marcacion` (aprueba o rechaza y reordena entrada/salida del día), `medir_avance` (cantidad medida, estado `medido`/`con_diferencia`, copia del valor unitario), `rechazar_avance` y `resolver_novedad`. Las fotos se muestran con URLs firmadas de 5 minutos. La lógica de presentación (jornadas del día, precisión del encargado) en módulos puros con tests. Pantallas nuevas en el panel con `requireAdmin()`.

**Tech Stack:** el de F2b.

**Spec:** `docs/plataforma/modelo-datos.md` §4–5, `docs/VISION-2027.md` (avances reportado vs medido, decidido 2026-12-10), `docs/admin/README.md`, `docs/plataforma/acceso.md` (tablets). Decisiones de esta fase (propuestas del agente; el usuario pidió arrancar la F2c el 2026-12-11):
- Desactivar una tablet borra su token: para volver a usarla hay que emparejarla de nuevo.
- Generar un código nuevo invalida el anterior y el token actual (re-emparejar).
- Rechazar una marcación la saca del orden del día: las demás se reordenan (la más temprana es la entrada).
- Medir: tolerancia **exacta** (decidido); "reportó de más" se marca en rojo. La alerta y el llamado de atención propuesto llegan con F3 (sus tablas son de esa fase).
- El reparto de la cuadrilla no se edita en F2c (sigue en partes iguales); se ajustará con la nómina (V2) si hace falta.

## Global Constraints

- Todo lo de fases anteriores. Toda página y acción con `requireAdmin()`; auditoría sin datos sensibles.
- Fotos solo por URL firmada de 5 minutos, generadas en el servidor; nunca rutas públicas.
- El código de emparejamiento se muestra una sola vez (como el PIN).

## Review Focus

1. **Rechazar la entrada de alguien que ya marcó salida**: la que queda debe pasar a ser la entrada; aprobar de nuevo restaura el orden (test Task 1).
2. **Medir dos veces el mismo avance** o medir uno rechazado: lo primero actualiza; lo segundo, error claro (test Task 1).
3. **Una tablet desactivada sigue con la cookie**: debe dejar de marcar de inmediato (test Task 1 sobre token borrado + guard ya existente).
4. **Precisión del encargado** con avances sin medir o rechazados: no cuentan para el promedio (test Task 2).
5. **Jornada sin salida o solo con marcaciones en revisión**: se muestra, con su estado (test Task 2).

---

### Task 1: Migración de revisión y medición

**Produces:** `revisar_marcacion(p_id uuid, p_estado estado_marcacion, p_admin uuid) returns void` (solo `valida`/`rechazada`; guarda `revisada_por/en`; reordena tipos del empleado ese día entre las no rechazadas; si al aprobar quedarían más de 2 no rechazadas, error); `medir_avance(p_id uuid, p_cantidad numeric, p_nota text, p_admin uuid) returns estado_avance` (no `rechazado`/`liquidado`; copia `valor_unitario` de `proyecto_actividades` si el avance no lo tiene; estado según igualdad exacta); `rechazar_avance(p_id, p_nota, p_admin)`; `resolver_novedad(p_id, p_estado estado_novedad, p_resolucion text, p_admin)` (solo `resuelta`/`descartada`, resolución obligatoria).
- [ ] Tests (FAIL → migración → PASS) para cada Review Focus SQL y: medir igual → `medido`, distinto → `con_diferencia` con `diferencia` correcta, valor unitario copiado; resolver novedad sin texto → error.
- [ ] Commit `feat(plataforma): revisión de marcaciones, medición de avances y novedades en la base`.

### Task 2: Lógica de presentación

**Produces:** `src/lib/asistencia/jornadas.ts`: `armarJornadas(marcaciones: {empleado_id; nombre; tipo; hora; estado}[], cortes) → { empleado_id; nombre; entrada?: {hora; estado}; salida?: {...}; llegada?: EstadoLlegada; horas?: number; sinSalida: boolean; enRevision: boolean }[]` (ignora rechazadas; horas = salida − entrada con 2 decimales). `src/lib/avances/precision.ts`: `precisionEncargado(avances: {estado; cantidad_reportada; cantidad_medida}[]) → { reportados; medidos; coinciden; deMas; deMenos; diferenciaPromedioPct: number | null }` (solo medidos/con_diferencia; promedio de |dif|/reportada).
- [ ] Tests (FAIL → implementar → PASS) incluidos los Review Focus 4 y 5.
- [ ] Commit `feat(plataforma): jornadas del día y precisión del encargado`.

### Task 3: Tablets en el panel

- [ ] `db/dispositivos.ts`: listar (con obra y última actividad = última marcación), crear con código (devuelve el código en claro una vez), nuevo código, cambiar obra, activar/desactivar (desactivar borra token y código).
- [ ] `/tablets`: lista (nombre, obra, estado, último uso), "Nueva tablet" (nombre + obra) → recuadro con el código `XXXX-XXXX` y "vence en 15 minutos", acciones por fila. Auditoría.
- [ ] Guía: sección "Emparejar y desactivar tablets" pasa a disponible. Retirar el script `crear-dispositivo` del README como vía principal (se deja como respaldo).
- [ ] Commit `feat(plataforma): tablets desde el panel`.

### Task 4: Asistencia del día

- [ ] `db/asistencia.ts`: marcaciones de una fecha (y obra opcional) con nombre y obra; URLs firmadas de las fotos (lote, 5 min).
- [ ] `/asistencia?fecha=&obra=`: resumen (marcaron / en revisión / sin salida), jornadas por obra (entrada, salida, horas, estado de llegada) con miniaturas de foto que se amplían; filtro "solo en revisión"; botones Aprobar / Rechazar por marcación (con confirmación para rechazar). Asignados que no marcaron: lista "Sin marcar".
- [ ] Commit `feat(plataforma): asistencia del día con fotos y revisión`.

### Task 5: Avances y novedades

- [ ] `/avances?obra=&estado=`: por medir primero; cada avance con actividad, cantidad reportada y unidad, fecha, encargado, cuadrilla con %, nota, fotos; "Medir" (cantidad medida + nota) y "Rechazar" (nota obligatoria). Etiquetas: Por medir, Medido, Con diferencia (de más en rojo / de menos en ámbar), Rechazado. Bloque "Precisión por encargado".
- [ ] `/novedades?obra=&estado=`: abiertas primero; tipo, obra, persona, descripción, fotos, quién la reportó; "Resolver" / "Descartar" con resolución.
- [ ] Barra lateral: Asistencia, Avances, Novedades, Tablets. Inicio: contadores de pendientes (marcaciones en revisión, avances por medir, novedades abiertas) con enlace.
- [ ] Commit `feat(plataforma): medición de avances y gestión de novedades`.

### Task 6: Guía, docs y Supabase

- [ ] `supabase db push`. Guía: secciones de revisión, avances y novedades disponibles; FAQ. Docs (`admin/README.md`, `modelo-datos.md`, `plan-v1.md`, `VISION-2027.md`). Commit `docs(plataforma): estado de F2c`.
