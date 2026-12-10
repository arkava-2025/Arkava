# Plataforma interna — F1b (proyectos) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que admin gestione las obras: datos y horario, actividades con valor unitario por obra, equipo asignado con su encargado, y el calendario de festivos de Colombia.

**Architecture:** Sobre F0/F1a. Una migración nueva completa `proyectos` (código automático, cortes con checks) y crea `actividades`, `proyecto_actividades`, `asignaciones` (con exclusion constraints: un empleado en una sola obra por día, un encargado por obra) y `festivos`. Las operaciones de varios pasos son funciones SQL atómicas. Festivos se calculan en TypeScript (Ley Emiliani + Pascua) y se insertan desde admin. Mismo patrón de lógica pura con tests + server actions con `requireAdmin()`.

**Tech Stack:** el de F1a.

**Spec:** `docs/plataforma/modelo-datos.md` §2 y §5 (`festivos`, `actividades`, `proyecto_actividades`), `docs/plataforma/plan-v1.md` F1, `docs/VISION-2027.md` (reglas de asistencia). Decisiones de esta fase (propuestas aprobadas por el usuario el 2026-12-11):
- Código de proyecto automático `ARK-<año>-<NNN>` (año de creación en Bogotá, consecutivo por año).
- Horario por obra: entrada 07:00 y salida 16:30 por defecto, editables; cortes 10/20/30 minutos editables (con `puntos < tarde < grave`).
- Catálogo general de actividades (nombre + unidad `m2`, `ml`, `und`, `global`); cada obra agrega las suyas con cantidad meta y **valor unitario propio** (puede quedar vacío = "por definir").
- Asignaciones con historial (`desde`/`hasta`). Asignar a otra obra cierra la anterior el día previo. Un empleado en una sola obra por día y un solo encargado por obra: lo garantiza la base.
- Festivos calculados (Ley 51 de 1983 / Emiliani + Semana Santa), corregibles a mano.
- Retirar a un empleado cierra su asignación vigente.

## Global Constraints

- Todo lo de F0/F1a sigue vigente (español, `requireAdmin()` en toda página y acción, sin datos reales en el repo, auditoría sin datos sensibles, migraciones aplicadas = no se editan: cambios en migración nueva).
- Extensión `btree_gist` en el esquema `extensions` (`create schema if not exists extensions; create extension if not exists btree_gist with schema extensions;`).
- Fechas de negocio en `America/Bogota` (`hoyBogota()`).
- Montos con `leerMonto` y mínimo $1.000 donde son tarifas; el valor unitario de destajo puede ser menor (ej. $500/ml) pero > 0.

## Review Focus

1. **Asignar a alguien que ya está en otra obra** el mismo día: debe cerrar la anterior el día previo, nunca dejar dos vigentes; si la anterior empieza el mismo día o después, error claro (test Task 1).
2. **Dos encargados en la misma obra** por carrera o doble clic: lo impide la base (test Task 1).
3. **Asignar a un empleado retirado o inactivo**: error (test Task 1).
4. **Festivos de un año cualquiera**: 2026 debe dar exactamente los 18 oficiales (test Task 2).
5. **Cortes de puntualidad incoherentes** (tarde ≤ puntos): rechazados en formulario y en la base (tests Task 1 y 2).

---

## File Structure

```
plataforma/
  supabase/migrations/20261211000100_proyectos.sql
  src/lib/db/migraciones.test.ts                     (ampliar)
  src/lib/proyectos/
    tipos.ts                                          etiquetas y enums
    festivos.ts (+test)                               festivosColombia(anio)
    validar.ts (+test)                                proyecto, horario, actividad, proyecto_actividad, asignación
    equipo.ts (+test)                                 asignacionVigente, equipoEnFecha
  src/lib/db/proyectos.ts                             única capa Supabase de proyectos/actividades/asignaciones/festivos
  src/components/panel/barra-lateral.tsx              + Proyectos, Actividades, Festivos
  src/app/admin/(panel)/proyectos/{page.tsx, nuevo/…, [id]/…}
  src/app/admin/(panel)/actividades/{page.tsx, acciones.ts, …}
  src/app/admin/(panel)/festivos/{page.tsx, acciones.ts, …}
  src/app/admin/(panel)/empleados/[id]/page.tsx       obra actual + historial
```

---

### Task 1: Migración de proyectos

**Files:** Create `plataforma/supabase/migrations/20261211000100_proyectos.sql`; Modify `plataforma/src/lib/db/migraciones.test.ts`.

**Produces:**
- `proyectos`: `codigo` con default vacío reemplazado por trigger `asignar_codigo_proyecto` (`ARK-YYYY-NNN`, consecutivo atómico en tabla `contadores(clave text pk, valor int)`); `check (corte_puntos_min >= 0 and corte_puntos_min < corte_tarde_min and corte_tarde_min < corte_grave_min)`; `check (hora_salida > hora_entrada)`.
- Enum `unidad_medida ('m2','ml','und','global')`; `actividades(nombre text not null, unidad, activa boolean default true)` con `unique (lower(nombre), unidad)`.
- `proyecto_actividades(proyecto_id, actividad_id, descripcion text, cantidad_meta numeric check > 0, valor_unitario numeric(14,2) check > 0, activa boolean default true)`; único `(proyecto_id, actividad_id, coalesce(descripcion, ''))`.
- Enum `rol_asignacion ('trabajador','encargado')`; `asignaciones(empleado_id, proyecto_id, desde date not null, hasta date, rol, asignado_por)` con `check (hasta is null or hasta >= desde)` y dos exclusion constraints: `(empleado_id =, daterange(desde, hasta, '[]') &&)` y `(proyecto_id =, daterange &&) where (rol = 'encargado')`. (`daterange(desde, null, '[]')` = abierto.)
- `festivos(fecha date primary key, nombre text not null, origen text not null check in ('calculado','manual'))`.
- RLS en todas, triggers `actualizado_en` donde aplique.
- `asignar_empleado(p_empleado uuid, p_proyecto uuid, p_desde date, p_rol rol_asignacion, p_admin uuid) returns uuid`: exige empleado `activo` y proyecto no `terminado`; si tiene asignación abierta que empezó antes de `p_desde`, la cierra en `p_desde - 1`; si empieza en `p_desde` o después, error `'El empleado ya tiene una asignación desde esa fecha'`; inserta la nueva.
- `terminar_asignacion(p_asignacion uuid, p_hasta date) returns boolean`: `hasta = p_hasta` (si `p_hasta < desde`, borra la asignación: nunca aplicó); false si no existe.
- `cambiar_estado_empleado` (replace): al retirar, además cierra la asignación vigente (`hasta = least(coalesce(hasta, fecha), fecha)`).

- [ ] **Step 1: Tests que fallan** (`describe('proyectos (F1b)')`):
  - `el código se asigna solo y es consecutivo por año`: dos proyectos → `ARK-<año actual Bogotá>-001`, `-002`.
  - `cortes incoherentes se rechazan`: `corte_tarde_min = 5` con `corte_puntos_min = 10` → error; `hora_salida < hora_entrada` → error.
  - `actividad duplicada (mayúsculas) se rechaza`.
  - `asignar cierra la obra anterior el día previo`: asignar en A desde 2026-12-01, luego en B desde 2026-12-15 → A `hasta = 2026-12-14`, B abierta.
  - `asignar con fecha igual o anterior a la vigente falla`.
  - `no se puede asignar a un retirado`.
  - `dos encargados vigentes en la misma obra se rechazan` (insert directo con rangos solapados → error); uno que termina el 14 y otro desde el 15 → ok.
  - `un empleado no puede tener dos asignaciones solapadas` (insert directo → error).
  - `terminar_asignacion cierra o borra`.
  - `retirar cierra la asignación vigente`.
  - El test general de RLS/permisos ya cubre las tablas nuevas.
- [ ] **Step 2:** `pnpm test src/lib/db` → FAIL.
- [ ] **Step 3:** Escribir la migración.
- [ ] **Step 4:** `pnpm test src/lib/db` → PASS.
- [ ] **Step 5:** Commit `feat(plataforma): obras, actividades, asignaciones y festivos en la base`.

### Task 2: Dominio puro de proyectos

**Files:** Create `src/lib/proyectos/{tipos,festivos,validar,equipo}.ts` y tests.

**Produces:**
- `tipos.ts`: `TipoProyecto`, `EstadoProyecto`, `UnidadMedida`, `RolAsignacion`, listas y `ETIQUETAS_PROYECTO` (`residencial: 'Residencial'`, `comercial: 'Comercial'`, `hospitalidad: 'Hotel / hospitalidad'`, `planeado: 'Planeado'`, `activo: 'Activo'`, `pausado: 'Pausado'`, `terminado: 'Terminado'`, `m2: 'm²'`, `ml: 'ml'`, `und: 'und'`, `global: 'global'`, `trabajador: 'Trabajador'`, `encargado: 'Encargado'`).
- `festivos.ts`: `pascua(anio): string` (algoritmo de Meeus/Butcher) y `festivosColombia(anio): { fecha: string; nombre: string }[]` ordenados. Fijos: 1 ene Año Nuevo, 1 may Día del Trabajo, 20 jul Independencia, 7 ago Batalla de Boyacá, 8 dic Inmaculada Concepción, 25 dic Navidad. Trasladables al lunes siguiente si no caen lunes: 6 ene Reyes Magos, 19 mar San José, 29 jun San Pedro y San Pablo, 15 ago Asunción, 12 oct Día de la Raza, 1 nov Todos los Santos, 11 nov Independencia de Cartagena. Pascua: Jueves Santo (P−3), Viernes Santo (P−2), Ascensión (P+43), Corpus Christi (P+64), Sagrado Corazón (P+71).
- `validar.ts` (mismo `Resultado<T>` de empleados): `validarProyecto(fd)` (nombre obligatorio, tipo, estado, fechas opcionales con fin ≥ inicio), `validarHorarioProyecto(fd)` (horas `HH:MM`, salida > entrada, `0 <= puntos < tarde < grave <= 120`), `validarActividad(fd)` (nombre, unidad), `validarProyectoActividad(fd)` (actividad_id uuid, descripcion opcional, cantidad_meta opcional > 0, valor_unitario opcional con `leerMonto` > 0), `validarAsignacion(fd, hoy)` (empleado_id uuid, desde fecha válida, rol).
- `equipo.ts`: `vigenteEn<T extends {desde; hasta}>(a: T, fecha): boolean`; `equipoEnFecha(asignaciones, fecha)` → vigentes ordenadas encargado primero.

- [ ] **Step 1: Tests que fallan:**
  - `festivos.test.ts`: `pascua(2026)` = `'2026-04-05'`, `pascua(2027)` = `'2027-03-28'`; `festivosColombia(2026).map(f => f.fecha)` = `['2026-01-01','2026-01-12','2026-03-23','2026-04-02','2026-04-03','2026-05-01','2026-05-18','2026-06-08','2026-06-15','2026-06-29','2026-07-20','2026-08-07','2026-08-17','2026-10-12','2026-11-02','2026-11-16','2026-12-08','2026-12-25']`; todos los trasladables de 2027 caen en lunes; 2027 tiene 18.
  - `validar.test.ts`: horario con tarde ≤ puntos → error; salida ≤ entrada → error; proyecto sin nombre → error; fin antes de inicio → error; valor unitario `'1.500'` → 1500; `'abc'` → error; asignación con fecha inválida → error.
  - `equipo.test.ts`: vigente con `hasta` null y en el último día; no vigente antes de `desde`; encargado primero.
- [ ] **Step 2:** `pnpm test` → FAIL. **Step 3:** Implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(plataforma): reglas de dominio de obras y festivos de Colombia`.

### Task 3: Lista y alta de proyectos

**Files:** `src/lib/db/proyectos.ts`, `src/components/panel/barra-lateral.tsx`, `src/app/admin/(panel)/proyectos/page.tsx`, `src/app/admin/(panel)/proyectos/nuevo/{page,acciones,formulario}.tsx`.

- [ ] **Step 1:** `db/proyectos.ts`: `listarProyectos()` (con encargado vigente y número de trabajadores vigentes hoy), `crearProyecto`, `obtenerProyecto(id)` (proyecto, actividades del proyecto con nombre/unidad del catálogo, asignaciones con nombre del empleado), escrituras de Tasks 4–5. Barra lateral: Inicio, Empleados, Proyectos, Actividades, Festivos.
- [ ] **Step 2:** Lista con filtro por estado (por defecto `activo` + `planeado`), columnas Código, Nombre, Cliente, Tipo, Estado, Encargado, Equipo hoy. Alta con datos + horario (defaults 07:00 / 16:30 / 10 / 20 / 30). Al crear, redirige a la ficha.
- [ ] **Step 3:** `pnpm build`, `pnpm lint`. **Step 4:** Commit `feat(plataforma): lista y alta de obras`.

### Task 4: Ficha del proyecto

**Files:** `src/app/admin/(panel)/proyectos/[id]/{page.tsx,acciones.ts,secciones.tsx}`.

- [ ] **Step 1:** Secciones: **Datos** (editar; estado), **Horario** (entrada, salida, cortes con texto explicativo "hasta 7:10 suma, desde 7:20 resta, después de 7:30 llamado de atención" calculado con los valores), **Actividades** (tabla: actividad, unidad, descripción, meta, valor unitario o "Por definir"; agregar desde el catálogo; editar meta/valor; desactivar), **Equipo** (vigentes hoy con rol; asignar empleado activo con fecha desde y rol — el selector muestra en qué obra está cada uno; terminar asignación con fecha; historial).
- [ ] **Step 2:** Acciones con `requireAdmin`, validación, `mensajeErrorBd` extendido para exclusion constraint (`23P01` → `'Ese empleado ya está asignado a otra obra en esas fechas.'` o `'La obra ya tiene encargado en esas fechas.'` según la constraint), auditoría y `revalidatePath`.
- [ ] **Step 3:** `pnpm test`, `pnpm build`, `pnpm lint`. **Step 4:** Commit `feat(plataforma): ficha de obra con horario, actividades y equipo`.

### Task 5: Catálogo de actividades, festivos y obra en la ficha del empleado

- [ ] **Step 1:** `/actividades`: lista, agregar (nombre + unidad), renombrar, activar/desactivar (no se borran).
- [ ] **Step 2:** `/festivos`: selector de año (actual y siguiente), lista; "Generar festivos de <año>" inserta los de `festivosColombia` con `on conflict do nothing` (origen `calculado`); agregar festivo manual; quitar un festivo.
- [ ] **Step 3:** Ficha del empleado: encabezado con obra vigente (enlace) en vez de "sin asignar" y sección "Obras" con historial.
- [ ] **Step 4:** `pnpm test`, `pnpm build`, `pnpm lint`. **Step 5:** Commit `feat(plataforma): catálogo de actividades, festivos y obra del empleado`.

### Task 6: Docs y migración en Supabase

- [ ] **Step 1:** `supabase db push` y comprobar `upToDate`.
- [ ] **Step 2:** Actualizar `modelo-datos.md` (§2, §5, festivos, funciones), `plan-v1.md` (F1b hecha), `admin/README.md`, `VISION-2027.md` (decisiones).
- [ ] **Step 3:** Commit `docs(plataforma): estado de F1b`.
