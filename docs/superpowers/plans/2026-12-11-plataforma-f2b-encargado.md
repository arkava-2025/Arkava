# Plataforma interna — F2b (modo encargado en la tablet) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el encargado de cada obra, desde la tablet y con su PIN, reporte avances (actividad, cantidad, cuadrilla, fotos, sin ver precios) y novedades, y vea lo que reportó hoy.

**Architecture:** Botón "Modo encargado" en la tablet → `/encargado` (portal obra). PIN del encargado vigente de esa obra → cookie de sesión corta `ark_encargado` (JWT HS256, 10 minutos, se renueva con cada acción; ligada al empleado, al dispositivo y a su `sesion_version`). Requiere internet. Las escrituras son server actions que llaman funciones SQL atómicas e idempotentes (`registrar_avance`, `registrar_novedad`, id generado en la tablet). Fotos comprimidas en la tablet (640 px, JPEG 0.6), máx. 3 por reporte, en el bucket privado `obra`. La lógica (permiso de encargado, reparto de porcentajes, validación) en módulos puros con tests.

**Tech Stack:** el de F2a.

**Spec:** `docs/plataforma/acceso.md` (modo encargado), `docs/plataforma/modelo-datos.md` §5 (`avances`, `avance_participantes`, `novedades`), `docs/encargado/README.md`, `docs/VISION-2027.md` (avances reportado vs medido, 2026-12-10). Decisiones de esta fase (propuestas del agente; el usuario pidió continuar con la F2 el 2026-12-11):
- Solo abre el modo el **encargado vigente hoy** de la obra de la tablet; el PIN usa el mismo bloqueo que la marcación y Somos.
- Reparto de la cuadrilla **en partes iguales** (ej. 3 personas = 33,34 / 33,33 / 33,33); admin podrá ajustarlo en F2c. Solo participan personas asignadas a la obra en la fecha del avance.
- Fecha del avance: hoy o hasta **2 días atrás** (por si se reporta al día siguiente).
- Lo reportado **no se edita ni se borra** desde la tablet; el encargado solo ve su lista del día (sin precios).
- Tipos de novedad que reporta el encargado: `incidente_obra`, `equipo`, `material`, `ausencia`, `otro` (las tardanzas y "sin salida" las crea el sistema en F3).

## Global Constraints

- Todo lo de F0–F2a (español, permisos solo `service_role`, migraciones aplicadas no se editan, sin datos reales en el repo).
- El encargado **nunca** recibe valores unitarios ni montos: las consultas del portal obra no seleccionan `valor_unitario`.
- Cookie `ark_encargado`: `httpOnly`, `secure` en producción, `sameSite=lax`, `path=/`, sin `domain`, 10 minutos. Se borra al salir.
- Fotos: máx. 3 por reporte, máx. 300 KB cada una en el servidor, solo JPEG; ruta `obra/<proyecto_id>/<avances|novedades>/<id>/<n>.jpg`.

## Review Focus

1. **Un trabajador (no encargado) intenta abrir el modo** con su PIN correcto: rechazo con mensaje genérico de PIN, y el intento cuenta para su bloqueo (test Task 2).
2. **La sesión de encargado sobrevive a un cambio**: si el encargado deja de serlo (lo reemplazan o termina su asignación) o le cambian el PIN, la cookie deja de servir en la siguiente acción (test Task 2).
3. **Participantes de otra obra o no asignados ese día** enviados a mano: la base los rechaza (test Task 1).
4. **Un avance repetido** por doble toque o reintento: una sola fila (test Task 1).
5. **Fuga de precios**: ninguna respuesta del portal obra trae `valor_unitario` (test Task 3 sobre la capa de datos).

---

### Task 1: Migración de avances y novedades

**Produces:**
- Enums `estado_avance ('reportado','medido','con_diferencia','rechazado','liquidado')`, `tipo_novedad (…8 de modelo-datos)`, `origen_novedad ('dispositivo','admin','sistema')`, `estado_novedad ('abierta','en_revision','resuelta','descartada')`.
- `avances` exactamente como modelo-datos §5 (`diferencia` como columna generada `cantidad_reportada - cantidad_medida`), más `id` generado en la tablet, `creado_en`; check `cantidad_reportada > 0`.
- `avance_participantes(avance_id, empleado_id, porcentaje numeric(5,2) check > 0)`, PK `(avance_id, empleado_id)`.
- `novedades` como modelo-datos §5 (con `id`, `fecha date`, `creado_en`).
- `registrar_avance(p_id uuid, p_proyecto uuid, p_encargado uuid, p_proyecto_actividad uuid, p_fecha date, p_cantidad numeric, p_nota text, p_fotos text[], p_participantes uuid[], p_hoy date) returns boolean` (true = nuevo, false = ya existía): exige que `p_encargado` sea encargado vigente de `p_proyecto` en `p_hoy`; la actividad sea de esa obra y activa; `p_fecha` entre `p_hoy - 2` y `p_hoy`; al menos un participante y todos asignados a esa obra en `p_fecha`; reparte en partes iguales (el residuo de centésimas al primero) para que sumen exactamente 100.
- `registrar_novedad(p_id, p_proyecto, p_encargado, p_tipo, p_empleado uuid null, p_descripcion text, p_fotos text[], p_hoy date) returns boolean`: mismo chequeo de encargado; si trae empleado, debe estar asignado a la obra hoy; `origen = 'dispositivo'`, `estado = 'abierta'`.
- Bucket privado `obra` (solo si existe `storage.buckets`), 300 KB, JPEG.

- [ ] **Step 1: Tests que fallan:** avance válido crea fila + participantes con porcentajes que suman 100 (3 personas → 33.34/33.33/33.33); mismo id dos veces → una fila; no encargado → error; actividad de otra obra → error; participante de otra obra → error; fecha de hace 3 días → error; novedad válida; novedad con empleado no asignado → error; `diferencia` se calcula al poner `cantidad_medida`.
- [ ] **Step 2–4:** FAIL → migración → PASS. **Step 5:** Commit `feat(plataforma): avances y novedades del encargado en la base`.

### Task 2: Sesión del encargado

**Produces:**
- `sesion-token.ts`: `PortalSesion` incluye `'encargado'`; `DURACION_SEGUNDOS.encargado = 600`; la carga lleva además `d` (dispositivo).
- `src/lib/asistencia/encargado.ts`: `resolverModoEncargado(entrada: { pin }, deps: { dispositivo: { id; proyecto_id } | null; encargadoHoy(proyectoId, fecha): Promise<{ id; sesion_version } | null>; buscarPinHash; verificar; reservarIntento; confirmarIntento; ahora })` → `{ ok: true; encargado } | { ok: false; status; error }`. Sin encargado vigente → `'Esta obra no tiene encargado asignado hoy.'`; PIN malo → `'PIN incorrecto.'`; bloqueado → mensaje de bloqueo. `validarSesionEncargado(carga, actual: { encargadoId; sesion_version } | null, dispositivoId)` → boolean.
- `guardias.ts`: `requireEncargado()` → `{ dispositivo, encargado }` o `redirect('/encargado')`; renueva la cookie.

- [ ] **Step 1: Tests que fallan:** PIN de un trabajador (que no es el encargado) → falla como PIN incorrecto y cuenta intento para el encargado; encargado correcto → ok; obra sin encargado hoy → error claro sin pedir PIN; bloqueado → no verifica; `validarSesionEncargado` rechaza otro dispositivo, otro encargado vigente y `sesion_version` distinta.
- [ ] **Step 2–4:** FAIL → implementar → PASS. **Step 5:** Commit `feat(plataforma): sesión corta del encargado en la tablet`.

### Task 3: Pantallas del modo encargado

- [ ] **Step 1:** `db/encargado.ts`: `actividadesDeObra(proyectoId)` (sin `valor_unitario`), `reportesDeHoy(proyectoId, encargadoId, fecha)`, `registrarAvance`, `registrarNovedad`, `subirFotoObra`. Test de la capa: el `select` de actividades no contiene `valor_unitario` (se prueba la constante de columnas).
- [ ] **Step 2:** Lógica pura `validarAvanceForm` / `validarNovedadForm` (+tests): actividad uuid, cantidad > 0 (coma decimal), fecha en rango, participantes ≥ 1, fotos ≤ 3.
- [ ] **Step 3:** `/encargado`: sin sesión → pantalla de PIN (teclado grande; "requiere internet" si está sin red). Con sesión → pestañas **Avance** (actividad con su unidad, cantidad, fecha, cuadrilla con casillas del equipo de hoy —marcadas las que marcaron entrada—, nota, hasta 3 fotos con la cámara trasera), **Novedad** (tipo, persona opcional, descripción, fotos) y **Hoy** (lo reportado hoy, sin precios). Botón "Salir"; sale solo tras 10 minutos sin uso. Botón "Modo encargado" en el encabezado de la tablet.
- [ ] **Step 4:** `pnpm test`, `pnpm build`, `pnpm lint`. **Step 5:** Commit `feat(plataforma): modo encargado para reportar avances y novedades`.

### Task 4: Guía, docs y Supabase

- [ ] **Step 1:** `supabase db push`; bucket `obra` privado.
- [ ] **Step 2:** Guía: sección "Modo encargado" de la tablet pasa a disponible con sus pasos; FAQ "el encargado no puede entrar".
- [ ] **Step 3:** Docs: `modelo-datos.md` (funciones, reparto), `encargado/README.md`, `plan-v1.md`, `VISION-2027.md`.
- [ ] **Step 4:** Commit `docs(plataforma): estado de F2b`.
