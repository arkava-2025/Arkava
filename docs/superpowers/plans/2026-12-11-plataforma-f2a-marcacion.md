# Plataforma interna — F2a (marcar asistencia en la tablet) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que la tablet emparejada a una obra registre la entrada y la salida de su equipo con PIN + foto automática, y que siga funcionando sin internet (cola local, sincroniza después, queda en revisión).

**Architecture:** La pantalla de la tablet (`obra.arkava.com.co/`) es un componente de cliente que recibe del servidor el equipo de hoy y lo guarda en `localStorage` para abrir sin conexión. Marcar = tarjeta → PIN → foto (cámara frontal, `getUserMedia`, JPEG ~30 KB) → `POST /api/obra/marcaciones`. El servidor valida el dispositivo (cookie `ark_obra`), la asignación del día, el PIN (`reservar_intento_pin` / `confirmar_intento_pin`, sin límite por IP porque todo el equipo comparte la IP de la tablet), sube la foto a Storage (bucket privado `marcaciones`) y llama `registrar_marcacion` (SQL atómico: decide entrada o salida e inserta con el `id` generado en la tablet, idempotente). Sin conexión: la marcación (sin PIN) se guarda en IndexedDB y se reenvía al volver la red con `offline = true`; queda `en_revision`. Un service worker mínimo cachea el shell para abrir sin red. La lógica de decisión vive en módulos puros con tests.

**Tech Stack:** el de F1 + Supabase Storage. Sin librerías nuevas (IndexedDB y cámara con APIs del navegador).

**Spec:** `docs/plataforma/acceso.md` (tablet), `docs/plataforma/modelo-datos.md` §4 (`marcaciones`), `docs/VISION-2027.md` (reglas de asistencia), `docs/encargado/README.md`. Decisiones de esta fase (propuestas del agente; el usuario pidió arrancar la F2 el 2026-12-11):
- Orden del día por empleado: la primera marcación válida es **entrada**, la segunda **salida**; una tercera se rechaza ("Ya registraste entrada y salida hoy").
- Día = fecha de Bogotá de la hora oficial (servidor en línea; dispositivo si fue offline).
- Solo marca quien está asignado **hoy** a la obra de la tablet.
- Sin conexión **no se pide PIN** (la tablet no puede validarlo y no debe guardarlo): tarjeta → foto → "Guardada, se enviará cuando haya internet".
- Respuesta en pantalla tras marcar: nombre, "Entrada 6:58" / "Salida 4:35" y el estado de llegada según los cortes de la obra ("A tiempo", "A tiempo, sin puntos", "Tarde"), sin mostrar puntos (los calcula F3).
- Sin foto de perfil todavía: tarjetas con iniciales.

## Global Constraints

- Todo lo de F0/F1 (español, sin datos reales en el repo, migraciones aplicadas no se editan, `security invoker`, permisos solo `service_role`).
- La ruta `/api/obra/marcaciones` no pasa por el proxy de portales: valida ella misma la cookie `ark_obra` con `buscarDispositivoPorToken`.
- El PIN nunca se guarda en el navegador (ni localStorage ni IndexedDB) ni en logs.
- Foto: máx. 320 px de ancho, JPEG calidad 0.6, máx. 200 KB en el servidor (rechazo si pasa). Ruta `marcaciones/<YYYY-MM-DD>/<proyecto_id>/<marcacion_id>.jpg`.
- La migración debe correr en PGlite (sin esquema `storage`): el bucket se crea solo si existe `storage.buckets`.
- Tablet: botones de al menos 64 px, texto grande, funciona en horizontal y vertical.

## Review Focus

1. **La misma marcación enviada dos veces** (reintento tras corte de red). Se espera una sola fila (id generado en la tablet, `on conflict do nothing`) y la misma respuesta (test Task 1 y 2).
2. **PIN errado repetido en la tablet**: comparte el bloqueo del empleado con Somos (5 → 15 min); el mensaje no revela nada más (test Task 2).
3. **Empleado no asignado hoy a esta obra** (o asignado a otra) intenta marcar: rechazo claro (test Task 2).
4. **Reloj de la tablet desfasado** en una marcación offline: la hora oficial queda la del dispositivo pero `en_revision`; una hora del dispositivo con más de 10 min de diferencia en línea no se usa (manda el servidor) (test Task 2).
5. **Cola offline con la tablet reiniciada**: las marcaciones pendientes sobreviven (IndexedDB) y se envían en orden; una que el servidor rechaza definitivamente (4xx) sale de la cola con aviso, una con error de red se reintenta (test Task 3).

---

## File Structure

```
plataforma/
  supabase/migrations/20261212000100_marcaciones.sql
  src/lib/db/migraciones.test.ts                     (ampliar)
  src/lib/asistencia/
    llegada.ts (+test)             clasificarLlegada(horaLocal, cortes) y horaBogota(iso)
    marcar.ts (+test)              procesarMarcacion(entrada, deps) — lógica de la ruta
    cola.ts (+test)                sincronizarCola(almacen, enviar) — lógica de la cola offline
  src/lib/db/marcaciones.ts        equipoDeHoy, registrarMarcacion, subirFoto, marcacionesDeHoy
  src/app/api/obra/marcaciones/route.ts
  src/app/obra/(tablet)/page.tsx                     servidor: equipo de hoy → <Tablet/>
  src/app/obra/(tablet)/tablet.tsx                   cliente: tarjetas, PIN, cámara, confirmación, cola
  src/app/obra/(tablet)/camara.ts                    abrir cámara y tomar foto (navegador)
  src/app/obra/(tablet)/almacen-idb.ts               cola en IndexedDB (navegador)
  public/sw-obra.js · src/app/obra/manifest.webmanifest/route.ts · iconos
```

---

### Task 1: Migración de marcaciones

**Produces:**
- Enums `tipo_marcacion ('entrada','salida')`, `metodo_marcacion ('pin','facial')`, `estado_marcacion ('valida','en_revision','rechazada')`.
- Tabla `marcaciones` exactamente como `modelo-datos.md` §4, más `fecha date not null` (día de Bogotá de la hora oficial) e índice `(empleado_id, fecha)`. RLS.
- `registrar_marcacion(p_id uuid, p_empleado uuid, p_proyecto uuid, p_dispositivo uuid, p_hora_dispositivo timestamptz, p_offline boolean, p_foto_path text, p_ahora timestamptz default now()) returns table (id uuid, tipo tipo_marcacion, hora timestamptz, estado estado_marcacion, nueva boolean)`:
  - Si ya existe `p_id` → la devuelve con `nueva = false` (idempotente).
  - Hora oficial: offline → `p_hora_dispositivo`; en línea → `p_ahora`.
  - `fecha` = día de Bogotá de la hora oficial.
  - Bloquea el empleado (`for update`), cuenta sus marcaciones no rechazadas de esa fecha: 0 → `entrada`, 1 → `salida`, 2+ → `raise exception 'Ya registraste entrada y salida hoy'`.
  - `estado`: offline → `en_revision`; en línea → `valida`.
- Bucket privado `marcaciones` (solo si existe `storage.buckets`).

- [ ] **Step 1: Tests que fallan:** primera = entrada, segunda = salida, tercera = error; mismo `p_id` dos veces → una fila y `nueva` false la segunda; offline → `en_revision` y hora = la del dispositivo; `fecha` de una marcación a las 23:30 de Bogotá es ese día (no el siguiente en UTC); una marcación `rechazada` no cuenta para el orden.
- [ ] **Step 2:** FAIL. **Step 3:** migración. **Step 4:** PASS. **Step 5:** Commit `feat(plataforma): tabla de marcaciones y registro atómico`.

### Task 2: Lógica de marcar (servidor)

**Produces:**
- `llegada.ts`: `horaBogota(iso: string): string` ('HH:MM'); `clasificarLlegada(hora: 'HH:MM', p: { hora_entrada; corte_puntos_min; corte_tarde_min; corte_grave_min }): 'a_tiempo_con_puntos' | 'a_tiempo' | 'tarde' | 'tarde_grave'` (≤ puntos, ≤ tarde, ≤ grave, después); `ETIQUETA_LLEGADA` (`'A tiempo'`, `'A tiempo, sin puntos'`, `'Tarde'`, `'Tarde: habrá llamado de atención'`).
- `marcar.ts`: `procesarMarcacion(entrada: { id; empleadoId; pin?: string; foto: Uint8Array; horaDispositivo: string; offline: boolean }, deps: { dispositivo: { id; proyecto_id } | null; asignadoHoy(empleadoId, proyectoId, fecha): Promise<boolean>; buscarPinHash(empleadoId): Promise<string | null>; verificar; reservarIntento; confirmarIntento; subirFoto(ruta, bytes): Promise<void>; registrar(...): Promise<Registro>; proyecto: { hora_entrada; cortes } ; ahora: Date }): Promise<{ status: number; cuerpo: object }>`.
  - Sin dispositivo → 401. Foto vacía o > 200 KB → 400. `id` no uuid → 400.
  - En línea: exige PIN de 4 dígitos; reserva intento (si no cabe → 423 `'PIN bloqueado por intentos. Pide ayuda al encargado.'`); verifica; si falla → 403 `'PIN incorrecto.'`; si acierta, confirma.
  - Offline: no exige PIN; `horaDispositivo` debe ser de los últimos 7 días.
  - No asignado hoy a la obra de la tablet → 403 `'No estás asignado a esta obra hoy.'`.
  - Sube la foto y registra; error de negocio de SQL (P0001) → 409 con su mensaje.
  - 200 → `{ tipo, hora: 'HH:MM', llegada?: etiqueta (solo entrada), estado, nueva }`.
- `route.ts`: lee JSON `{ id, empleadoId, pin?, foto (base64), horaDispositivo, offline }`, arma deps reales y devuelve la respuesta.

- [ ] **Step 1: Tests que fallan:** `clasificarLlegada` en 07:10 / 07:11 / 07:20 / 07:21 / 07:30 / 07:31 con cortes 10/20/30 y con entrada 06:30; `horaBogota('2027-02-01T12:05:00Z')` = `'07:05'`; `procesarMarcacion`: sin dispositivo 401; PIN malo 403 y no registra; bloqueado 423 sin llamar `verificar`; no asignado 403; ok en línea → 200 con `llegada`; offline sin PIN → registra con `offline: true`; foto de 300 KB → 400; reintento con la misma respuesta (`nueva: false`) → 200.
- [ ] **Step 2–4:** FAIL → implementar (`llegada.ts`, `marcar.ts`, `db/marcaciones.ts`, `route.ts`) → PASS.
- [ ] **Step 5:** Commit `feat(plataforma): validación y registro de marcaciones en el servidor`.

### Task 3: Cola sin conexión

**Produces:** `cola.ts`: `interface Pendiente { id; empleadoId; nombre; foto: string /*base64*/; horaDispositivo: string }`; `interface Almacen { listar(): Promise<Pendiente[]>; quitar(id): Promise<void> }`; `sincronizarCola(almacen, enviar: (p) => Promise<'ok' | 'rechazada' | 'sin_red'>): Promise<{ enviadas: number; rechazadas: Pendiente[]; pendientes: number }>` — en orden de `horaDispositivo`; `ok` y `rechazada` salen de la cola; `sin_red` detiene el recorrido (las demás quedan).

- [ ] **Step 1: Tests que fallan** con un almacén en memoria: envía en orden; deja de enviar al primer `sin_red`; quita las rechazadas y las devuelve; cola vacía → 0.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Commit `feat(plataforma): cola de marcaciones sin conexión`.

### Task 4: Pantalla de la tablet

- [ ] **Step 1:** `page.tsx` (servidor): `requireDispositivo`, obra, equipo asignado hoy (id, nombre, iniciales, rol), marcaciones de hoy por empleado (para mostrar "entró 6:58"). Pasa todo a `<Tablet/>`.
- [ ] **Step 2:** `tablet.tsx` (cliente):
  - Encabezado: obra, reloj grande (hora de Bogotá), indicador "En línea / Sin conexión · N pendientes".
  - Rejilla de tarjetas (iniciales grandes, nombre, estado del día: "Sin marcar" / "Entró 6:58" / "Salió 4:35"). Búsqueda por nombre si hay más de 12.
  - Tocar tarjeta → teclado numérico grande de 4 dígitos (en línea) → al 4.º dígito: foto (vista previa de la cámara visible durante el PIN) → envío → pantalla de confirmación 4 s ("Entrada 6:58 · A tiempo") o de error.
  - Sin conexión: tarjeta → foto → "Guardada sin conexión; queda en revisión".
  - Guarda el equipo en `localStorage` para abrir sin red; al volver la red (`online`) y cada 60 s, `sincronizarCola`.
  - Si la cámara no está disponible: aviso y no se puede marcar (la foto es obligatoria).
- [ ] **Step 3:** `camara.ts` (abrir `facingMode: 'user'`, tomar foto 320 px JPEG 0.6 → base64) y `almacen-idb.ts` (IndexedDB `arkava-obra`, store `pendientes`).
- [ ] **Step 4:** PWA: `manifest.webmanifest` (nombre "Arkava Obra", `display: 'standalone'`, `start_url: '/'`, colores de marca, iconos 192/512 generados), `public/sw-obra.js` (cachea `/_next/static/*` y la última respuesta de `/`; red primero para navegación), registrado solo en el portal obra.
- [ ] **Step 5:** `pnpm test`, `pnpm build`, `pnpm lint`. Prueba manual en local con `pnpm crear-dispositivo` + un empleado de prueba asignado: marcar en línea, PIN malo, marcar sin red (DevTools → Offline) y ver que se sincroniza.
- [ ] **Step 6:** Commit `feat(plataforma): pantalla de marcación de la tablet con modo sin conexión`.

### Task 5: Docs y Supabase

- [ ] **Step 1:** `supabase db push`; comprobar que el bucket `marcaciones` existe y es privado.
- [ ] **Step 2:** Actualizar `modelo-datos.md` (`fecha`, función, orden entrada/salida), `encargado/README.md` (flujo de marcación), `plan-v1.md` (F2a), `VISION-2027.md` (decisiones).
- [ ] **Step 3:** Commit `docs(plataforma): estado de F2a`.

### Task 6: Guía de los portales en admin (pedido del usuario, 2026-12-11)

**Goal:** Que un administrador aprenda a usar cada portal sin ayuda: página `/guia` en el panel, enlazada en la barra lateral.

- [ ] **Step 1:** Contenido en `src/lib/guia/contenido.ts` (datos, no JSX): por portal (`admin`, `somos`, `obra`) → título, para quién es, URL, y secciones con pasos numerados. Cada sección lleva `estado: 'disponible' | 'proximamente'` y la fase en que llega. Cubre:
  - **Admin**: entrar; empleados (alta, tarifa, cuenta, generar y entregar PIN, horarios especiales, retiro/reactivación); obras (crear, horario y cortes, actividades y valor unitario, asignar equipo y encargado, programadas, terminar obra); catálogo de actividades; festivos; emparejar una tablet (hoy con script, F2c en el panel).
  - **Obra (tablet)**: emparejar; marcar entrada y salida (tarjeta → PIN → foto); qué significa cada mensaje ("A tiempo", "Tarde"…); sin internet; PIN bloqueado; modo encargado (próximamente, F2b).
  - **Somos Arkava**: entrar con cédula y PIN; qué verá el empleado (puntos, canjes, solicitudes: próximamente, F4).
  - **Preguntas frecuentes**: "un empleado olvidó su PIN", "la tablet dice no asignado", "se equivocó de obra al asignar", "¿cómo se cuentan los puntos?" (reglas vigentes de VISION-2027).
- [ ] **Step 2:** Test `contenido.test.ts`: los tres portales existen; toda sección tiene al menos un paso; ninguna sección `disponible` menciona una ruta del panel que no exista (lista de rutas conocidas).
- [ ] **Step 3:** Página `/guia` con índice por portal, pestañas o anclas, etiquetas "Disponible" / "Próximamente (F2b)", y enlaces directos a las pantallas mencionadas. Enlace "Guía" en la barra lateral.
- [ ] **Step 4:** `pnpm test`, `pnpm build`, `pnpm lint`. Commit `feat(plataforma): guía de uso de los portales en admin`.
