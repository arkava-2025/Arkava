# Plataforma interna — F1a (empleados en admin) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que admin gestione en `admin.arkava.com.co/empleados` la ficha completa de cada empleado: datos, tipo de pago, contrato, tarifas con historial, cuenta de pago, PIN, horarios especiales y retiro.

**Architecture:** Sobre la app de F0 (`plataforma/`). Una migración nueva agrega las tablas de empleado y dos funciones SQL atómicas (`crear_empleado`, `restablecer_pin`). La lógica de validación y cálculo vive en módulos puros con tests; las server actions solo los conectan con Supabase (`src/lib/db/empleados.ts`) y llaman `requireAdmin()` primero. Panel admin con barra lateral.

**Tech Stack:** el de F0 (Next.js 16.4.6, Tailwind v4, Supabase solo servidor, Vitest + PGlite).

**Spec:** `docs/plataforma/modelo-datos.md` §1, `docs/admin/nomina.md` §4–5, `docs/plataforma/plan-v1.md` Fase 1, `docs/plataforma/acceso.md`. Decisiones de esta fase (el usuario delegó las propuestas, 2026-12-10):
- Tipos de contrato: solo `obra_labor` y `prestacion_servicios` (definición de admin en nomina.md §5).
- La plata vive en `tarifas` (con vigencia e historial), no en `contratos`. El contrato guarda tipo y fechas.
- Tarifas: `diaria` obligatoria para `dia`/`mixto`; `hora_extra`, `dominical`, `festivo` y `auxilio_transporte_dia` opcionales: vacías = la nómina (V2) aplica el porcentaje legal.
- PIN: admin lo **genera** (aleatorio, se muestra una sola vez); queda `pin_temporal` para que el empleado lo cambie en Somos (F4). Restablecer desbloquea y cierra sesiones.

## Global Constraints

- Todo lo de F0 sigue vigente (español, sin `NEXT_PUBLIC_`, sin atribución a Claude en commits, repo público: sin datos reales en el repo).
- Toda página y server action de `/admin` llama `requireAdmin()` antes de leer o escribir.
- La cédula se guarda solo con dígitos (`check (documento ~ '^[0-9]+$')`); los formularios la normalizan con `normalizarDocumento`.
- Montos en COP, `numeric(14,2)`, positivos. Entrada con formato colombiano ("62.000") vía `parseMoney` (copia de Comfort).
- Fechas de negocio en `America/Bogota`. "Hoy" = `hoyBogota()`.
- Auditoría: cada cambio de tarifa, cuenta, contrato, PIN, retiro y reactivación inserta en `auditoria` (`actor_id` = admin, `accion`, `tabla`, `registro_id`, `datos`). **Nunca** se guarda el PIN ni el número de cuenta completo en `datos` (cuenta: últimos 4 dígitos).
- El PIN generado no se guarda en claro en ningún lado ni se registra en logs; solo se devuelve una vez a la acción que lo muestra.
- "Eliminar" no existe: retirar = `estado = 'retirado'` + `fecha_retiro` + `motivo_retiro`.

## Review Focus

1. **Dos contratos o dos cuentas vigentes** por doble clic o carrera. Se espera que la base lo impida (índice único parcial / `unique`), no solo la UI (test en Task 1).
2. **Tarifa con vigencia futura o pasada.** La tarifa "vigente" es la de mayor `vigente_desde <= hoy`; una futura no aplica hasta su fecha (test en Task 2).
3. **PIN predecible**: últimos 4 de la cédula, `0000`, `1234`, `1111`. Se espera que `generarPin` nunca los produzca (test en Task 2).
4. **Retirar a un empleado con sesión abierta en Somos.** Se espera que la sesión muera (`sesion_version` sube) (test en Task 1).
5. **Cédula duplicada al crear** (incluida con puntos). Se espera un mensaje claro en el formulario, no un error 500 (test en Task 2 sobre el mapeo de errores).

---

## File Structure

```
plataforma/
  supabase/migrations/20261210000100_empleados.sql
  src/lib/db/migraciones.test.ts                (ampliar)
  src/lib/dinero.ts (+test)                     parseMoney / formatoCOP (de Comfort)
  src/lib/fechas.ts (+test)                     hoyBogota, formatoFecha
  src/lib/empleados/
    tipos.ts                                    tipos de dominio y etiquetas en español
    validar.ts (+test)                          FormData → datos tipados o errores por campo
    pin.ts (+test)                              generarPin
    tarifas.ts (+test)                          tarifaVigente
    filtrar.ts (+test)                          búsqueda y filtros de la lista
  src/lib/db/empleados.ts                       única capa Supabase de empleados
  src/lib/db/auditoria.ts                       auditar()
  src/components/panel/                         BarraLateral, Encabezado, Seccion, Campo*, Boton*, Etiqueta
  src/app/admin/(panel)/layout.tsx              shell con barra lateral
  src/app/admin/(panel)/empleados/page.tsx      lista
  src/app/admin/(panel)/empleados/nuevo/…       alta
  src/app/admin/(panel)/empleados/[id]/…        ficha + acciones por sección
```

---

### Task 1: Migración de empleados

**Files:** Create `plataforma/supabase/migrations/20261210000100_empleados.sql`; Modify `plataforma/src/lib/db/migraciones.test.ts`.

**Interfaces — Produces:**
- Enums `tipo_pago ('dia','destajo','mixto')`, `tipo_contrato ('obra_labor','prestacion_servicios')`, `banco ('bancolombia','nequi','otro')`, `tipo_cuenta ('ahorros','corriente','deposito')`.
- `empleados`: + `tipo_pago tipo_pago not null default 'dia'`, `pin_temporal boolean not null default false`, `motivo_retiro text`, `check (documento ~ '^[0-9]+$')`.
- `contratos(empleado_id, tipo, fecha_inicio date not null, fecha_fin date, vigente boolean not null default true)`; `unique (empleado_id) where vigente`.
- `tarifas(empleado_id, vigente_desde date not null, diaria, hora_extra, dominical, festivo, auxilio_transporte_dia numeric(14,2) null, creado_por uuid → usuarios_admin)`; `unique (empleado_id, vigente_desde)`; checks `> 0` cuando no son null.
- `cuentas_pago(empleado_id unique, banco, tipo_cuenta, numero text not null)`.
- `horarios_especiales(empleado_id, dias_semana smallint[] not null` (ISO 1=lunes…7=domingo, check `<@ '{1,2,3,4,5,6,7}'` y no vacío)`, hora_entrada time, hora_salida time, motivo text not null, desde date not null, hasta date, aprobado_por uuid → usuarios_admin)`; check `hora_entrada is not null or hora_salida is not null`; check `hasta is null or hasta >= desde`.
- Todas con `id`, `creado_en`, `actualizado_en` + trigger, RLS activado.
- `crear_empleado(p jsonb, p_admin uuid) returns uuid` — inserta empleado + contrato + tarifa (si trae) + cuenta (si trae) en una transacción. Claves de `p`: `documento, nombres, apellidos, telefono, email, cargo, fecha_ingreso, tipo_pago, contrato {tipo, fecha_inicio, fecha_fin}, tarifa {vigente_desde, diaria, hora_extra, dominical, festivo, auxilio_transporte_dia} | null, cuenta {banco, tipo_cuenta, numero} | null`.
- `restablecer_pin(p_empleado uuid, p_pin_hash text) returns void` — `pin_hash`, `pin_temporal = true`, contadores a 0, `pin_fallos_fecha = null`, `pin_bloqueado_hasta = null`, `sesion_version + 1`.
- `cambiar_estado_empleado(p_empleado uuid, p_estado estado_empleado, p_fecha date, p_motivo text) returns void` — `retirado`: exige `p_fecha`, guarda `fecha_retiro`/`motivo_retiro`, marca el contrato vigente `vigente = false, fecha_fin = coalesce(fecha_fin, p_fecha)`; cualquier cambio sube `sesion_version`. `activo`: limpia `fecha_retiro`/`motivo_retiro`.

- [ ] **Step 1: Tests que fallan** (en `migraciones.test.ts`):
  - El test de RLS y el de `anon` cubren **todas** las tablas de `public` (recorrer `pg_tables`), no solo `empleados`.
  - `documento con puntos se rechaza`: insert `'1.036'` → error.
  - `un solo contrato vigente por empleado`: segundo `vigente = true` → error; con el primero `vigente = false` → ok.
  - `una sola cuenta por empleado`.
  - `crear_empleado crea todo junto`: devuelve id; hay 1 contrato vigente, 1 tarifa, 1 cuenta.
  - `crear_empleado no deja nada si falla`: cuenta con `banco` inválido → error y `count(*) from empleados` = 0.
  - `restablecer_pin desbloquea y cierra sesiones`: empleado con `pin_bloqueado_hasta = 'infinity'`, `pin_fallos_dia = 10`, `sesion_version = 3` → tras la función: null, 0, 4, `pin_temporal` true.
  - `retirar cierra el contrato y la sesión`: contrato vigente → `vigente` false, `fecha_fin` = fecha de retiro; `sesion_version` sube; `estado` = `retirado`.
  - `retirar exige fecha`: `p_fecha` null con `retirado` → error.
  - `horario especial sin horas se rechaza` y `días fuera de 1..7 se rechazan`.
- [ ] **Step 2:** `pnpm test src/lib/db` → FAIL.
- [ ] **Step 3:** Escribir la migración.
- [ ] **Step 4:** `pnpm test src/lib/db` → PASS.
- [ ] **Step 5:** Commit `feat(plataforma): tablas de contrato, tarifas, cuenta y horarios de empleados`.

### Task 2: Dominio puro de empleados

**Files:** Create `src/lib/dinero.ts`, `src/lib/fechas.ts`, `src/lib/empleados/{tipos,validar,pin,tarifas,filtrar}.ts` y sus tests.

**Interfaces — Produces:**
- `dinero.ts`: `parseMoney(s)`, `parsePositiveMoney(s)` (copia de Comfort con sus casos), `formatoCOP(n: number | null): string` (`'—'` si null).
- `fechas.ts`: `hoyBogota(ahora?: Date): string` (`'YYYY-MM-DD'`), `formatoFecha(iso: string | null): string` (`'10 dic 2026'`, `'—'` si null).
- `tipos.ts`: `TipoPago`, `TipoContrato`, `Banco`, `TipoCuenta`, `EstadoEmpleado`, y `ETIQUETAS` (`dia: 'Por día'`, `destajo: 'Destajo'`, `mixto: 'Mixto'`, `obra_labor: 'Obra o labor'`, `prestacion_servicios: 'Prestación de servicios'`, `bancolombia: 'Bancolombia'`, `nequi: 'Nequi'`, `otro: 'Otro banco'`, `ahorros: 'Ahorros'`, `corriente: 'Corriente'`, `deposito: 'Depósito'`, `activo: 'Activo'`, `inactivo: 'Inactivo'`, `retirado: 'Retirado'`). `DIAS_SEMANA = [[1,'Lun'],…,[7,'Dom']]`.
- `validar.ts`: `type Resultado<T> = { ok: true; datos: T } | { ok: false; errores: Record<string, string> }`. Funciones: `validarDatosPersonales(fd)`, `validarNuevoEmpleado(fd)` (datos + tipo_pago + contrato + tarifa + cuenta), `validarTarifa(fd, tipoPago)`, `validarCuenta(fd)`, `validarContrato(fd)`, `validarHorario(fd)`, `validarRetiro(fd)`. Más `mensajeErrorBd(e: { code?: string; message: string }): string` (`23505` con `documento` → `'Ya existe un empleado con esa cédula.'`; otro `23505` → `'Ese registro ya existe.'`; resto → `'No se pudo guardar. Intenta de nuevo.'`).
- `pin.ts`: `generarPin(documento: string, aleatorio?: () => number): string`.
- `tarifas.ts`: `tarifaVigente<T extends { vigente_desde: string }>(tarifas: T[], hoy: string): T | null`.
- `filtrar.ts`: `filtrarEmpleados<T extends { nombres; apellidos; documento; estado; tipo_pago }>(lista: T[], f: { q?: string; estado?: EstadoEmpleado | 'todos'; tipoPago?: TipoPago | 'todos' }): T[]` — `q` sin tildes ni mayúsculas, busca en nombre completo y cédula normalizada; `estado` por defecto `activo`; orden por apellidos.

Reglas de `validar.ts`: obligatorios `documento` (≥ 5 dígitos tras normalizar), `nombres`, `apellidos`, `tipo_pago`, `contrato.tipo`, `contrato.fecha_inicio`. `email` opcional con formato. Tarifa `diaria` obligatoria si `tipo_pago` es `dia` o `mixto`; los demás montos opcionales; todo monto > 0. Cuenta opcional en el alta pero, si viene `numero`, exige `banco` y `tipo_cuenta`; `numero` solo dígitos (10 para Nequi). Horario: al menos un día y una hora; `hasta >= desde`. Retiro: `fecha` obligatoria y no futura; `motivo` obligatorio.

- [ ] **Step 1: Tests que fallan:**
  - `dinero.test.ts`: `'62.000'` → 62000; `'1.250.000,50'` → 1250000.5; `''` → 0; `formatoCOP(62000)` contiene `62.000`; `formatoCOP(null)` → `'—'`.
  - `fechas.test.ts`: `hoyBogota(new Date('2026-12-11T03:00:00Z'))` → `'2026-12-10'`.
  - `pin.test.ts`: 2.000 generaciones con `documento '1036121234'` → todas `/^\d{4}$/`, ninguna `'1234'` (últimos 4 y secuencia), `'0000'`, `'1111'`…`'9999'`, `'4321'`, `'0123'`, `'9876'`.
  - `tarifas.test.ts`: `[{2026-01-01},{2026-11-01},{2027-01-01}]` con hoy `2026-12-10` → la de `2026-11-01`; todas futuras → null; lista vacía → null.
  - `filtrar.test.ts`: `'jose'` encuentra `'José'`; `'1.036.12'` encuentra cédula `103612…`; por defecto oculta retirados; `estado: 'todos'` los muestra; orden por apellidos.
  - `validar.test.ts`: cédula `'1.036.123.456'` → `'1036123456'`; cédula `'12'` → error `documento`; `tipo_pago: 'dia'` sin `diaria` → error `tarifa.diaria`; `destajo` sin `diaria` → ok; `diaria: '-5'` → error; Nequi con `numero` de 9 dígitos → error; retiro con fecha de mañana → error; horario sin días → error; `mensajeErrorBd({code:'23505', message:'…documento…'})` → mensaje de cédula duplicada.
- [ ] **Step 2:** `pnpm test` → FAIL en los archivos nuevos.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `pnpm test` → PASS.
- [ ] **Step 5:** Commit `feat(plataforma): reglas de dominio de empleados`.

### Task 3: Panel admin y lista de empleados

**Files:** Create `src/components/panel/*`, `src/lib/db/empleados.ts`, `src/lib/db/auditoria.ts`, `src/app/admin/(panel)/empleados/page.tsx`; Modify `src/app/admin/(panel)/layout.tsx`, `src/app/admin/(panel)/page.tsx`.

**Interfaces — Produces:**
- `db/empleados.ts`: `listarEmpleados(): Promise<EmpleadoResumen[]>` (empleado + tarifa vigente diaria + contrato vigente tipo), `obtenerFicha(id): Promise<FichaEmpleado | null>` (empleado, contratos, tarifas, cuenta, horarios), y las escrituras que usan Tasks 4–5 (`crearEmpleado`, `actualizarDatos`, `agregarTarifa`, `guardarCuenta`, `nuevoContrato`, `restablecerPin`, `agregarHorario`, `terminarHorario`, `cambiarEstado`). Todas lanzan el error de Supabase con `code` para `mensajeErrorBd`.
- `db/auditoria.ts`: `auditar(e: { actorId: string; accion: string; tabla: string; registroId: string; datos?: Record<string, unknown> }): Promise<void>`.
- Shell: barra lateral fija en escritorio (Inicio, Empleados; marca "Arkava · Admin"; nombre del admin y Salir abajo), menú desplegable en móvil. Inicio muestra conteos: activos, por tipo de pago.
- Lista `/empleados`: búsqueda (`?q=`), filtros estado y tipo de pago (`?estado=&tipo=`, GET sin JS), tabla con Nombre, Cédula, Cargo, Tipo de pago, Tarifa diaria vigente, Contrato, Estado; fila enlaza a la ficha; botón "Nuevo empleado". Vacío: "Aún no hay empleados. Crea el primero o impórtalos desde el Excel (F1c)."

- [ ] **Step 1:** Implementar shell, capa de datos y lista usando `filtrarEmpleados` y `tarifaVigente` (lógica ya probada en Task 2).
- [ ] **Step 2:** `pnpm build` y `pnpm lint` → OK. Prueba manual en `admin.localhost:3000/empleados`: lista vacía y con filtros.
- [ ] **Step 3:** Commit `feat(plataforma): panel admin con lista de empleados`.

### Task 4: Alta de empleado

**Files:** Create `src/app/admin/(panel)/empleados/nuevo/{page.tsx,acciones.ts,formulario.tsx}`.

- [ ] **Step 1:** Formulario en secciones (Datos personales · Pago y contrato · Tarifa · Cuenta de pago). Los campos de tarifa se muestran según `tipo_pago` (destajo oculta la diaria pero deja los opcionales). Errores por campo debajo de cada input; se conservan los valores al fallar.
- [ ] **Step 2:** Acción: `requireAdmin` → `validarNuevoEmpleado` → `crearEmpleado` (RPC `crear_empleado`) → `auditar('crear_empleado')` → redirect a la ficha. Errores de BD con `mensajeErrorBd`.
- [ ] **Step 3:** `pnpm build` OK; prueba manual: crear uno por día, uno por destajo y uno con cédula repetida (mensaje claro).
- [ ] **Step 4:** Commit `feat(plataforma): alta de empleados`.

### Task 5: Ficha del empleado

**Files:** Create `src/app/admin/(panel)/empleados/[id]/{page.tsx,acciones.ts}` y componentes de sección en la misma carpeta.

- [ ] **Step 1:** Ficha con encabezado (nombre, cédula, estado, tipo de pago, obra "sin asignar" hasta F1b) y secciones, cada una con su formulario y acción:
  - **Datos personales**: editar.
  - **Pago**: cambiar tipo de pago; tarifa vigente destacada; historial de tarifas; "Nueva tarifa" con `vigente_desde` (hoy por defecto). Las tarifas no se editan: se agrega una nueva.
  - **Contrato**: vigente + historial; "Nuevo contrato" cierra el vigente (`fecha_fin` = día anterior al nuevo inicio).
  - **Cuenta de pago**: ver (número enmascarado `•••• 1234` con botón "Mostrar") y editar.
  - **PIN**: estado (sin PIN / temporal / definido / bloqueado). "Generar PIN" / "Restablecer PIN" → confirmación → muestra el PIN **una vez** en un recuadro con "Ya lo entregué" para ocultarlo.
  - **Horarios especiales**: lista vigentes y pasados; agregar; "Terminar" (pone `hasta` = hoy).
  - **Retiro**: "Retirar empleado" (fecha + motivo, confirmación) o "Reactivar" si está retirado.
- [ ] **Step 2:** Cada acción: `requireAdmin` → validar → escribir → `auditar` (sin PIN ni número completo) → `revalidatePath` de la ficha.
- [ ] **Step 3:** `pnpm test`, `pnpm build`, `pnpm lint` OK. Prueba manual de cada sección; tras "Restablecer PIN", entrar a `somos.localhost:3000` con la cédula y el PIN mostrado.
- [ ] **Step 4:** Commit `feat(plataforma): ficha de empleado con pago, contrato, cuenta, PIN, horarios y retiro`.

### Task 6: Docs

- [ ] **Step 1:** `modelo-datos.md`: tipos de contrato reducidos, `tipo_pago`, `tarifas`, `cuentas_pago`, `pin_temporal`, `motivo_retiro`, funciones nuevas; quitar `salario` de `contratos`. `plan-v1.md`: estado F1a. `admin/README.md`: pantallas de empleados. `VISION-2027.md`: decisiones de esta fase.
- [ ] **Step 2:** Commit `docs(plataforma): estado de F1a`.
