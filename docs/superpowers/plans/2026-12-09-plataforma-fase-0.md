# Plataforma interna — Fase 0 (cimientos) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App Next.js en `plataforma/` con enrutamiento por subdominio, esquema base en SQL versionado y login funcionando en los tres portales (admin, somos, obra), verificable en local sin Supabase en la nube.

**Architecture:** Una sola app Next.js (App Router). `src/proxy.ts` lee el host, decide el portal y reescribe a `app/admin`, `app/somos` u `app/obra`. Sesión propia (JWT HS256 en cookie por portal para admin/somos; token aleatorio con hash en BD para la tablet). Supabase solo desde el servidor con service role; RLS activado sin políticas. Los bloqueos por intentos fallidos viven en funciones SQL atómicas. El SQL se valida con PGlite (Postgres en WASM) dentro de Vitest, porque en esta máquina no hay Docker ni Postgres.

**Tech Stack:** Next.js 16.4.2, React 19.2, TypeScript, Tailwind CSS v4, `jose`, `bcryptjs`, `@supabase/supabase-js`, Vitest, `@electric-sql/pglite`, pnpm 10.

**Spec:** `docs/plataforma/plan-v1.md` (Fase 0), `docs/plataforma/acceso.md`, `docs/plataforma/modelo-datos.md`, `docs/VISION-2027.md`. Referencia de patrones: `Comfort-Design/admin/src/lib/{auth,session-guard,supabase,env,safe-next}.ts`, `Comfort-Design/admin/src/proxy.ts`, `Comfort-Design/admin/src/app/api/keep-alive/route.ts`.

## Global Constraints

- La web Astro de la raíz no cambia, salvo excluir `plataforma` en el `tsconfig.json` raíz.
- `plataforma/` es un paquete pnpm independiente (su propio `package.json` y `pnpm-lock.yaml`, sin `pnpm-workspace.yaml`).
- Antes de escribir código de Next.js, leer la guía correspondiente en `plataforma/node_modules/next/dist/docs/` (proxy, rewrites, server actions, cookies).
- Nombres de tablas, columnas, funciones de dominio y textos de UI en español. Copy profesional, sin informalidad.
- Zona horaria de negocio: `America/Bogota`.
- Ninguna variable de entorno con prefijo `NEXT_PUBLIC_`. Variables: `AUTH_SECRET` (≥ 32 caracteres), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`.
- Cookies: `ark_admin` (8 h), `ark_somos` (30 días), `ark_obra` (365 días). `httpOnly`, `secure` en producción, `sameSite=lax`, `path=/`, sin atributo `domain`.
- Bloqueos: admin 5 fallos → 15 min. Somos/PIN 5 fallos → 15 min; 10 fallos en el día (Bogotá) → bloqueado hasta que admin restablezca. Por IP (somos y emparejamiento): 20 fallos en una ventana de 15 min → rechazar hasta que la ventana venza.
- Error de login siempre genérico: admin `"Correo o contraseña incorrectos."`, somos `"Cédula o PIN incorrectos."`, bloqueo `"Demasiados intentos. Intenta de nuevo más tarde."`.
- `noindex` en los tres portales: `robots.txt` con `Disallow: /` y header `X-Robots-Tag: noindex, nofollow` en todas las respuestas.
- El repo `arkava-2025/Arkava` es **público**: nada de secretos, datos de empleados ni dumps sin cifrar en el repo ni en artifacts.
- Commits sin ninguna atribución a Claude/Anthropic (regla global del usuario).

## Review Focus

1. **Funciones SQL ejecutables por `anon`.** Supabase expone por RPC toda función de `public` a la llave anónima. Se espera que `anon` y `authenticated` no puedan ejecutar ninguna función ni leer ninguna tabla (test en Task 2).
2. **Cédula escrita con puntos o espacios** (`1.036.123.456`, ` 1036123456 `). Se espera que entre igual que `1036123456` (test en Task 4).
3. **Cédula inexistente.** Se espera el mismo mensaje y un tiempo de respuesta parecido al de un PIN errado (bcrypt contra un hash falso) y que cuente para el límite por IP (test en Task 6).
4. **Acceso cruzado entre portales:** `somos.arkava.com.co/admin/...` o `admin.…/somos/...`. Se espera 404, nunca la página del otro portal (test en Task 3).
5. **Sesión de un empleado desactivado o con PIN cambiado** que aún tiene cookie válida de 30 días. Se espera que `requireEmpleado()` la rechace por `sesion_version` o `estado` (test en Task 6).

---

## File Structure

```
tsconfig.json                                   (raíz) excluir plataforma
.github/workflows/backup-plataforma.yml         backup diario cifrado
plataforma/
  package.json · next.config.ts · vitest.config.ts · vercel.json · .env.example
  public/robots.txt
  scripts/crear-admin.ts                        alta del primer admin
  supabase/migrations/
    20261209000100_identidad.sql                enums + tablas base + RLS
    20261209000200_intentos.sql                 funciones de bloqueo + revokes
  src/test/pglite.ts                            helper: BD nueva con migraciones aplicadas
  src/proxy.ts                                  adaptador fino sobre decidirRuta()
  src/lib/
    portal.ts (+test)                           Portal, portalDesdeHost, decidirRuta
    sesion.ts (+test)                           firmar/verificar JWT, cookies
    credenciales.ts (+test)                     normalizarDocumento, pinValido, hash/verificar
    dispositivo-token.ts (+test)                códigos de emparejamiento y tokens
    safe-next.ts (+test)                        copia de Comfort
    env.ts · supabase.ts                        patrón Comfort
    cliente-ip.ts                               IP desde x-forwarded-for
    guardias.ts                                 requireAdmin / requireEmpleado / requireDispositivo
    db/identidad.ts                             consultas de login (única capa que habla con Supabase en F0)
  src/app/
    layout.tsx · globals.css
    admin/login/{page,acciones,formulario}.tsx  admin/(panel)/{layout,page}.tsx
    somos/login/…                               somos/(app)/{layout,page}.tsx
    obra/emparejar/…                            obra/(tablet)/{layout,page}.tsx
    api/keep-alive/route.ts
```

---

### Task 1: Esqueleto de la app

**Files:**
- Create: `plataforma/` (scaffold), `plataforma/vitest.config.ts`, `plataforma/public/robots.txt`, `plataforma/.env.example`
- Modify: `tsconfig.json` (raíz), `plataforma/next.config.ts`

**Interfaces:**
- Produces: alias `@/*` → `plataforma/src/*`; `pnpm test` (vitest, `src/**/*.test.ts`); `pnpm build`.

- [ ] **Step 1:** `cd /Users/bryanvillamil/Documents/arkava && pnpm create next-app@16.4.2 plataforma --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-pnpm --skip-install` (si la CLI pregunta algo más, aceptar el valor por defecto), luego `cd plataforma && pnpm install`. Borrar el contenido de ejemplo de `src/app/page.tsx` (la raíz `/` nunca se sirve directo; ver Task 3).
- [ ] **Step 2:** Instalar: `pnpm add jose bcryptjs @supabase/supabase-js server-only` y `pnpm add -D vitest @electric-sql/pglite tsx`. Script `"test": "vitest run"`. `vitest.config.ts` como el de Comfort (alias `@`, `include: ['src/**/*.test.ts']`).
- [ ] **Step 3:** `next.config.ts`: `allowedDevOrigins: ['*.localhost']` (dev en `admin.localhost:3000`) y `headers()` que agregue `X-Robots-Tag: noindex, nofollow` a `/(.*)`. `public/robots.txt`: `User-agent: *` / `Disallow: /`. `.env.example` con las 4 variables sin valores.
- [ ] **Step 4:** En `tsconfig.json` raíz agregar `"plataforma"` a `exclude`.
- [ ] **Step 5:** Verificar: `cd plataforma && pnpm build` termina sin errores; `cd .. && pnpm build` (Astro) sigue pasando.
- [ ] **Step 6:** Commit `chore(plataforma): scaffold Next.js app para portales internos`.

### Task 2: Esquema base y funciones de bloqueo (SQL + PGlite)

**Files:**
- Create: `plataforma/supabase/migrations/20261209000100_identidad.sql`, `plataforma/supabase/migrations/20261209000200_intentos.sql`, `plataforma/src/test/pglite.ts`, `plataforma/src/lib/db/migraciones.test.ts`

**Interfaces:**
- Produces (tablas): `usuarios_admin`, `empleados`, `proyectos`, `dispositivos`, `auditoria`, `limites_ip`, con columnas exactas de `modelo-datos.md` §1–2 y §9, más:
  - `empleados.pin_fallos_dia int not null default 0`, `empleados.pin_fallos_fecha date` (para el tope diario de 10).
  - `limites_ip(ip text primary key, ventana_inicio timestamptz not null, fallos int not null default 0)`.
  - Enums: `estado_empleado ('activo','inactivo','retirado')`, `tipo_proyecto ('residencial','comercial','hospitalidad')`, `estado_proyecto ('planeado','activo','pausado','terminado')`.
  - `creado_en`/`actualizado_en` con trigger `tocar_actualizado_en()`.
  - `email` de `usuarios_admin` único en minúsculas (`unique (lower(email))`); `documento` de `empleados` único.
  - `alter table … enable row level security` en todas, sin políticas.
- Produces (funciones, todas `security invoker`, `set search_path = public`):
  - `registrar_intento_admin(p_usuario uuid, p_ok boolean, p_ahora timestamptz default now()) returns timestamptz` → `bloqueado_hasta` resultante. Ok: `intentos_fallidos = 0`, devuelve null. Fallo: +1; al llegar a 5 → `bloqueado_hasta = p_ahora + 15 min`, `intentos_fallidos = 0`.
  - `registrar_intento_pin(p_empleado uuid, p_ok boolean, p_ahora timestamptz default now()) returns timestamptz`. Ok: `pin_intentos_fallidos = 0`. Fallo: si `pin_fallos_fecha` ≠ fecha Bogotá de `p_ahora` → reiniciar `pin_fallos_dia`; +1 a ambos contadores; `pin_fallos_dia >= 10` → `pin_bloqueado_hasta = 'infinity'`; si no, `pin_intentos_fallidos >= 5` → `p_ahora + 15 min` y `pin_intentos_fallidos = 0`.
  - `ip_permitida(p_ip text, p_ahora timestamptz default now()) returns boolean` → false si `fallos >= 20` y `ventana_inicio > p_ahora - 15 min`.
  - `registrar_fallo_ip(p_ip text, p_ahora timestamptz default now()) returns void` → upsert; si la ventana venció, reinicia en 1 con `ventana_inicio = p_ahora`.
  - Al final de la migración: `revoke all on all tables in schema public from anon, authenticated;` y `revoke execute on all functions in schema public from public, anon, authenticated;` `grant execute … to service_role`. También `grant select, insert, update, delete on all tables in schema public to service_role` explícito: el proyecto se crea con "Grant API access to new tables automatically" desactivado, así que nada recibe permisos por defecto. Test: `has_table_privilege('service_role','empleados','select')` → true.
- Produces (helper): `crearBdPrueba(): Promise<PGlite>` en `src/test/pglite.ts`: crea roles `anon`, `authenticated`, `service_role` (nologin) y aplica los `.sql` de `supabase/migrations` en orden alfabético.

- [ ] **Step 1: Tests que fallan** en `migraciones.test.ts`:
  - `aplica todas las migraciones sin error`.
  - `todas las tablas tienen RLS activado`: `select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity` → 0 filas.
  - `anon no puede leer tablas ni ejecutar funciones`: `select has_table_privilege('anon','empleados','select')` → false; `has_function_privilege('anon','registrar_intento_pin(uuid,boolean,timestamptz)','execute')` → false; igual para `authenticated`.
  - `admin: 5 fallos bloquean 15 minutos`: con `t0 = '2027-02-01T12:00:00Z'`, 4 fallos → null; el 5.º → `t0 + 15 min`.
  - `pin: acierto reinicia el contador de 15 minutos`: 4 fallos, 1 acierto, 4 fallos → sigue null.
  - `pin: 10 fallos en el mismo día bloquean indefinidamente`: 10 fallos espaciados 20 min (evitando el bloqueo de 15 min entre series) el mismo día Bogotá → `'infinity'`.
  - `pin: el conteo diario se reinicia a medianoche de Bogotá`: 9 fallos el 2027-02-01 a las 23:00 −05, 1 fallo el 2027-02-02 a las 00:30 −05 → no es `'infinity'`.
  - `ip: 20 fallos en 15 min bloquean y la ventana vence`: 20 × `registrar_fallo_ip` en `t0` → `ip_permitida(ip, t0)` false; `ip_permitida(ip, t0 + 16 min)` true.
  - `documento duplicado se rechaza` y `email admin duplicado en mayúsculas se rechaza`.
- [ ] **Step 2:** `pnpm test src/lib/db` → FAIL (no existen las migraciones).
- [ ] **Step 3:** Escribir las dos migraciones con las firmas de arriba.
- [ ] **Step 4:** `pnpm test src/lib/db` → PASS.
- [ ] **Step 5:** Commit `feat(plataforma): esquema base de identidad y bloqueos de login`.

### Task 3: Enrutamiento por host

**Files:**
- Create: `plataforma/src/lib/portal.ts`, `plataforma/src/lib/portal.test.ts`, `plataforma/src/proxy.ts`

**Interfaces:**
- Produces:
  - `type Portal = 'admin' | 'somos' | 'obra'`
  - `COOKIE_PORTAL: Record<Portal, string>` = `{ admin: 'ark_admin', somos: 'ark_somos', obra: 'ark_obra' }`
  - `RUTA_LOGIN: Record<Portal, string>` = `{ admin: '/login', somos: '/login', obra: '/emparejar' }`
  - `portalDesdeHost(host: string | null): Portal | null` — primer label del host sin puerto, en minúsculas (`admin.localhost:3000` → `admin`, `somos.arkava.com.co` → `somos`); otro → null.
  - `decidirRuta(i: { host: string | null; pathname: string; search: string; tieneCookie: boolean }): { tipo: 'reescribir' | 'redirigir'; destino: string } | { tipo: '404' }`

Reglas de `decidirRuta`: host desconocido → 404. Pathname que empieza por `/admin`, `/somos` u `/obra` → 404 (nunca se accede a la carpeta interna directo). Ruta de login del portal: con cookie → redirigir a `/`; sin cookie → reescribir a `/<portal><ruta>`. Otra ruta sin cookie → redirigir a la ruta de login con `?next=<pathname+search>` (sin `next` si pathname es `/`; obra no lleva `next`). Con cookie → reescribir a `/<portal><pathname>` (`/` → `/<portal>`).

- [ ] **Step 1: Tests que fallan** en `portal.test.ts`, uno por regla, con estos casos exactos: `('admin.localhost:3000','/',false)` → redirigir `/login`; `('somos.arkava.com.co','/puntos?x=1',false)` → redirigir `/login?next=%2Fpuntos%3Fx%3D1`; `('somos.arkava.com.co','/puntos',true)` → reescribir `/somos/puntos`; `('obra.arkava.com.co','/',false)` → redirigir `/emparejar`; `('admin.arkava.com.co','/login',true)` → redirigir `/`; `('somos.arkava.com.co','/admin/empleados',true)` → 404; `('ADMIN.arkava.com.co','/',true)` → reescribir `/admin`; `('arkava.com.co','/',true)` → 404; `(null,'/',true)` → 404.
- [ ] **Step 2:** `pnpm test src/lib/portal` → FAIL.
- [ ] **Step 3:** Implementar `portal.ts`. `proxy.ts` solo traduce: lee `host`, revisa que exista la cookie del portal (chequeo optimista: solo presencia y firma JWT para admin/somos con `jose`; presencia para obra), llama `decidirRuta` y devuelve `NextResponse.rewrite/redirect` o `new NextResponse(null, { status: 404 })`. Matcher igual al de Comfort pero excluyendo `api/` completo: `['/((?!api/|_next/static|_next/image|.*\\..+$).*)']`.
- [ ] **Step 4:** `pnpm test src/lib/portal` → PASS.
- [ ] **Step 5:** Commit `feat(plataforma): enrutar admin, somos y obra por subdominio`.

### Task 4: Sesión, credenciales y utilidades

**Files:**
- Create: `plataforma/src/lib/{sesion,credenciales,dispositivo-token,safe-next}.ts` y sus `.test.ts`, `plataforma/src/lib/{env,supabase,cliente-ip}.ts`

**Interfaces:**
- Produces:
  - `sesion.ts`: `interface CargaSesion { sub: string; portal: 'admin' | 'somos'; v: number }`; `DURACION_SEGUNDOS = { admin: 28800, somos: 2592000 }`; `firmarSesion(c: CargaSesion, secreto: string): Promise<string>`; `verificarSesion(token: string | undefined, portal: 'admin' | 'somos', secreto: string): Promise<CargaSesion | null>` (null si firma inválida, expirado o `portal` distinto); `guardarCookieSesion(c: CargaSesion): Promise<void>` y `borrarCookie(portal: Portal): Promise<void>` (usan `cookies()` y `env.authSecret`).
  - `credenciales.ts`: `normalizarDocumento(s: string): string` (solo dígitos); `pinValido(s: string): boolean` (exactamente 4 dígitos); `hashSecreto(s: string): Promise<string>` (bcrypt, costo 10); `verificarSecreto(s: string, hash: string | null): Promise<boolean>` (si `hash` es null compara contra `HASH_FALSO` y devuelve false, para igualar tiempos).
  - `dispositivo-token.ts`: `generarCodigoEmparejamiento(): string` (8 caracteres de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, con `crypto.getRandomValues`); `generarTokenDispositivo(): string` (32 bytes base64url); `sha256Hex(s: string): string`; `normalizarCodigo(s: string): string` (mayúsculas, sin espacios ni guiones).
  - `safe-next.ts`: copia exacta de Comfort con sus tests.
  - `env.ts`, `supabase.ts`: patrón Comfort (`supabaseAdmin()`), variables de Global Constraints. `cliente-ip.ts`: `clienteIp(): Promise<string>` igual que en `Comfort-Design/admin/src/app/login/actions.ts`.

- [ ] **Step 1: Tests que fallan:**
  - `sesion.test.ts`: firma y verifica ida y vuelta; token de `somos` verificado como `admin` → null; token firmado con otro secreto → null; token expirado (firmado con `exp` en el pasado) → null.
  - `credenciales.test.ts`: `normalizarDocumento(' 1.036.123.456 ')` → `'1036123456'`; `pinValido('0123')` true, `'123'`, `'12345'`, `'12a4'`, `' 1234'` false; `verificarSecreto('1234', await hashSecreto('1234'))` true, con `'1235'` false, con `null` false.
  - `dispositivo-token.test.ts`: código de 8 caracteres del alfabeto (sin `0`, `O`, `1`, `I`); `normalizarCodigo('ab3k-7m2q ')` → `'AB3K7M2Q'`; `sha256Hex('abc')` → `'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'`.
- [ ] **Step 2:** `pnpm test` → FAIL en los tres archivos nuevos.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `pnpm test` → PASS.
- [ ] **Step 5:** Commit `feat(plataforma): sesiones JWT, credenciales y tokens de dispositivo`.

### Task 5: Login de admin

**Files:**
- Create: `plataforma/src/lib/db/identidad.ts`, `plataforma/src/lib/guardias.ts`, `plataforma/src/app/admin/login/{page.tsx,acciones.ts,formulario.tsx}`, `plataforma/src/app/admin/(panel)/{layout.tsx,page.tsx}`, `plataforma/scripts/crear-admin.ts`, `plataforma/src/lib/login-admin.test.ts`

**Interfaces:**
- Consumes: Task 2 (tablas y `registrar_intento_admin`), Task 4.
- Produces:
  - `db/identidad.ts`: `buscarAdminPorEmail(email: string): Promise<AdminFila | null>`; `buscarAdminPorId(id: string): Promise<AdminFila | null>`; `registrarIntentoAdmin(id: string, ok: boolean): Promise<string | null>` (RPC). `AdminFila = { id, email, nombre, password_hash, activo, sesion_version, bloqueado_hasta }`.
  - `login-admin.ts` (lógica pura testeable, sin Next): `resolverLoginAdmin(entrada: { email: string; password: string }, deps: { buscar, verificar, registrarIntento, ahora: Date }): Promise<{ ok: true; admin: AdminFila } | { ok: false; error: string }>`.
  - `guardias.ts`: `requireAdmin(): Promise<AdminFila>` — verifica cookie, relee el admin, exige `activo` y `sesion_version === v`; si no, `redirect('/login')`.

- [ ] **Step 1: Tests que fallan** en `login-admin.test.ts` (deps falsas en memoria): correo inexistente → error genérico y `verificar` igual se llama con `null`; admin inactivo → error genérico; `bloqueado_hasta` en el futuro → mensaje de bloqueo sin llamar `verificar`; contraseña mala → error genérico y `registrarIntento(id, false)`; correcta → ok y `registrarIntento(id, true)`; el email se compara en minúsculas y sin espacios.
- [ ] **Step 2:** `pnpm test src/lib/login-admin` → FAIL.
- [ ] **Step 3:** Implementar `login-admin.ts`, `identidad.ts`, `guardias.ts`. La acción `iniciarSesion` (server action, `useActionState` como en Comfort) llama `resolverLoginAdmin`, guarda cookie y `redirect(safeNext(next))`. `cerrarSesion` borra la cookie. `(panel)/page.tsx` muestra "Hola, {nombre}" y botón de salir, protegida por `requireAdmin()` en el layout. `scripts/crear-admin.ts` (`pnpm tsx scripts/crear-admin.ts <email> "<nombre>"`): pide la contraseña por stdin sin eco, exige ≥ 12 caracteres, inserta con `hashSecreto`.
- [ ] **Step 4:** `pnpm test` → PASS y `pnpm build` → OK.
- [ ] **Step 5:** Commit `feat(plataforma): login de admin con bloqueo por intentos`.

### Task 6: Login de Somos Arkava

**Files:**
- Create: `plataforma/src/lib/login-somos.ts` (+test), `plataforma/src/app/somos/login/{page.tsx,acciones.ts,formulario.tsx}`, `plataforma/src/app/somos/(app)/{layout.tsx,page.tsx}`
- Modify: `plataforma/src/lib/db/identidad.ts`, `plataforma/src/lib/guardias.ts`

**Interfaces:**
- Consumes: Task 2 (`registrar_intento_pin`, `ip_permitida`, `registrar_fallo_ip`), Task 4, Task 5 (patrón).
- Produces:
  - `identidad.ts`: `buscarEmpleadoPorDocumento(doc: string): Promise<EmpleadoFila | null>`, `buscarEmpleadoPorId(id)`, `registrarIntentoPin(id, ok)`, `ipPermitida(ip): Promise<boolean>`, `registrarFalloIp(ip): Promise<void>`. `EmpleadoFila = { id, documento, nombres, apellidos, estado, pin_hash, sesion_version, pin_bloqueado_hasta }`.
  - `resolverLoginSomos(entrada: { documento: string; pin: string; ip: string }, deps): Promise<{ ok: true; empleado: EmpleadoFila } | { ok: false; error: string }>`.
  - `requireEmpleado(): Promise<EmpleadoFila>` — exige `estado = 'activo'` y `sesion_version` igual al del token.

- [ ] **Step 1: Tests que fallan** en `login-somos.test.ts`: IP no permitida → mensaje de bloqueo sin buscar empleado; `pin` con formato inválido → error genérico y `registrarFalloIp`; cédula con puntos encuentra al empleado; cédula inexistente → error genérico, `verificar(pin, null)` llamado y `registrarFalloIp`; empleado `retirado` → error genérico; PIN malo → `registrarIntentoPin(id,false)` y `registrarFalloIp`; bloqueado → mensaje de bloqueo; correcto → ok. Test de `requireEmpleado` con deps falsas: token `v=1` y empleado `sesion_version=2` → rechaza; empleado `inactivo` → rechaza. (Para testearlo, separar `validarSesionEmpleado(carga, empleado): boolean` en `login-somos.ts`.)
- [ ] **Step 2:** `pnpm test src/lib/login-somos` → FAIL.
- [ ] **Step 3:** Implementar. Formulario: campo cédula (`inputMode="numeric"`, `autoComplete="username"`), PIN (`inputMode="numeric"`, `maxLength=4`, `type="password"`, `autoComplete="current-password"`), pensado para celular. Página `(app)/page.tsx`: "Hola, {nombres}" + salir.
- [ ] **Step 4:** `pnpm test` → PASS y `pnpm build` → OK.
- [ ] **Step 5:** Commit `feat(plataforma): login de Somos Arkava con cédula y PIN`.

### Task 7: Emparejamiento de la tablet (obra)

**Files:**
- Create: `plataforma/src/lib/emparejar.ts` (+test), `plataforma/src/app/obra/emparejar/{page.tsx,acciones.ts,formulario.tsx}`, `plataforma/src/app/obra/(tablet)/{layout.tsx,page.tsx}`
- Modify: `plataforma/src/lib/db/identidad.ts`, `plataforma/src/lib/guardias.ts`

**Interfaces:**
- Consumes: Task 2 (`dispositivos`, funciones IP), Task 4 (`dispositivo-token.ts`).
- Produces:
  - `identidad.ts`: `buscarDispositivoPorCodigo(hash: string): Promise<DispositivoFila | null>`, `guardarTokenDispositivo(id: string, tokenHash: string): Promise<void>` (pone `token_hash`, borra `codigo_emparejamiento_hash` y `codigo_expira_en`), `buscarDispositivoPorToken(hash: string)`. `DispositivoFila = { id, nombre, proyecto_id, activo, codigo_expira_en }`.
  - `resolverEmparejamiento(entrada: { codigo: string; ip: string }, deps): Promise<{ ok: true; dispositivo: DispositivoFila; token: string } | { ok: false; error: string }>`.
  - `requireDispositivo(): Promise<DispositivoFila & { proyecto_nombre: string }>` — cookie `ark_obra` → `sha256Hex` → dispositivo `activo`; si no, `redirect('/emparejar')`.
  - Cookie `ark_obra` = token en claro (365 días); en BD solo `sha256Hex(token)`.

- [ ] **Step 1: Tests que fallan** en `emparejar.test.ts`: código con minúsculas y guion se normaliza antes de hashear; código inexistente → `"Código inválido o vencido."` y `registrarFalloIp`; `codigo_expira_en` pasado → mismo error; dispositivo inactivo → mismo error; IP bloqueada → mensaje de bloqueo; correcto → ok, `guardarTokenDispositivo` recibe `sha256Hex(token)` (nunca el token en claro).
- [ ] **Step 2:** `pnpm test src/lib/emparejar` → FAIL.
- [ ] **Step 3:** Implementar. `(tablet)/page.tsx` muestra "Tablet emparejada: {nombre} — {proyecto}" (la marcación llega en F2). La creación del dispositivo y del código desde admin es de F2; para probar en F0, `scripts/crear-dispositivo.ts <proyecto_id> "<nombre>"` imprime el código (expira en 15 min).
- [ ] **Step 4:** `pnpm test` → PASS y `pnpm build` → OK.
- [ ] **Step 5:** Commit `feat(plataforma): emparejamiento de tablets de obra`.

### Task 8: Keep-alive y backup cifrado

**Files:**
- Create: `plataforma/src/app/api/keep-alive/route.ts`, `plataforma/vercel.json`, `.github/workflows/backup-plataforma.yml`

**Interfaces:**
- Consumes: `supabaseAdmin()`.

- [ ] **Step 1:** `route.ts` igual a Comfort, consultando `usuarios_admin` (`select id limit 1`), protegido con `CRON_SECRET`. `vercel.json`: `{ "crons": [{ "path": "/api/keep-alive", "schedule": "0 9 * * *" }] }`.
- [ ] **Step 2:** Workflow diario (`cron: '0 8 * * *'` + `workflow_dispatch`): instala `postgresql-client-17`, `pg_dump "$SUPABASE_DB_URL" --no-owner --no-privileges -Fc`, cifra con `gpg --batch --symmetric --cipher-algo AES256 --passphrase "$BACKUP_PASSPHRASE"`, sube solo el `.gpg` con `actions/upload-artifact`, `retention-days: 30`. Secrets de GitHub: `SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`. Si falta alguno, el job falla con mensaje claro (no sube nada).
- [ ] **Step 3:** Verificar: `pnpm build` OK; `actionlint .github/workflows/backup-plataforma.yml` (o `npx action-validator`) sin errores.
- [ ] **Step 4:** Commit `chore(plataforma): keep-alive diario y backup cifrado de la BD`.

### Task 9: Documentación

**Files:**
- Modify: `docs/plataforma/acceso.md`, `docs/plataforma/modelo-datos.md`, `docs/plataforma/plan-v1.md`, `docs/plataforma/README.md`
- Create: `plataforma/README.md`

- [ ] **Step 1:** `modelo-datos.md`: columnas `pin_fallos_dia`, `pin_fallos_fecha`, tabla `limites_ip`, funciones de bloqueo. `acceso.md`: límite por IP (20 en 15 min), tokens de tablet (`sha256`), rutas `/login` y `/emparejar`. `plan-v1.md`: marcar lo hecho de F0 y lo que queda bloqueado por infraestructura.
- [ ] **Step 2:** `plataforma/README.md`: cómo correr en local (`admin.localhost:3000`, `somos.localhost:3000`, `obra.localhost:3000`), variables, `pnpm test`, scripts `crear-admin` y `crear-dispositivo`, cómo aplicar migraciones (`supabase db push`).
- [ ] **Step 3:** Commit `docs(plataforma): estado de Fase 0`.

---

## Pendiente con infraestructura (no son tareas de código de este plan)

Cuando existan la org de Supabase de Arkava y el acceso a Hostinger:

1. Crear proyecto `arkava-plataforma` en `sa-east-1`, `supabase link` y `supabase db push`.
2. Proyecto Vercel con Root Directory `plataforma`, variables de entorno, dominios `admin.`, `somos.`, `obra.arkava.com.co`.
3. CNAME en Hostinger hacia Vercel para los tres subdominios.
4. En el `vercel.json` de la web: redirecciones `/somos-arkava` → `https://somos.arkava.com.co` y `/encargado` → `https://obra.arkava.com.co` (solo cuando los subdominios respondan).
5. En el proyecto Vercel de la web, ignorar builds cuando solo cambia `plataforma/` (y viceversa).
6. `crear-admin` para el primer administrador y prueba del criterio de F0: admin entra en `admin.arkava.com.co`; `somos.` y `obra.` muestran su pantalla de acceso.
