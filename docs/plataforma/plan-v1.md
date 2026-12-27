# Plan de ejecución V1

> Borrador 2026-12-07. Cada fase termina en algo usable y desplegado. Las fechas se estiman al arrancar cada fase.

## Principios
- **Fases cortas y desplegadas**: cada una sale a producción (aunque solo la use admin).
- **Piloto antes de escalar**: la asistencia se prueba en una obra antes de llevarla a las cuatro.
- **La nómina en Excel no se toca**: la plataforma corre en paralelo hasta que cuadre.
- **Documentación viva**: cada fase actualiza `docs/`.

## Fase 0 — Cimientos
**Objetivo:** proyecto corriendo en los tres subdominios con acceso funcionando.

- App Next.js + TypeScript + Tailwind en `plataforma/` (mismo repo, proyecto Vercel aparte).
- Proyecto Supabase (São Paulo), migraciones SQL versionadas en `plataforma/supabase/migrations/`.
- `proxy.ts` por host; login de los tres portales ([`acceso.md`](acceso.md)); `noindex`.
- Subdominios `admin.`, `somos.`, `obra.` + redirecciones desde la web.
- Keep-alive diario, backup diario (GitHub Action), auditoría base.

**Listo cuando:** un admin entra a `admin.arkava.com.co`; las otras dos URLs muestran su login.

**Estado (2026-12-11): en producción** en `admin.`, `somos.` y `obra.arkava.com.co` (Vercel `arkava-portales`, cuenta de Arkava). Historia: código hecho en la rama `feat/plataforma-f0` (plan: [`../superpowers/plans/2026-12-09-plataforma-fase-0.md`](../superpowers/plans/2026-12-09-plataforma-fase-0.md)): app, migraciones, enrutamiento por host, login de los tres portales, keep-alive y backup cifrado. Proyecto Supabase `arkava-plataforma` creado (São Paulo, org propia de Arkava). Falta: aplicar migraciones (`supabase db push`), proyecto Vercel, CNAME en Hostinger, redirecciones desde la web y el primer admin.

## Fase 1 — Admin núcleo: empleados y proyectos
**Objetivo:** reemplazar las listas sueltas por datos estructurados.

- CRUD de empleados: datos personales, cuenta de pago, tipo de contrato, **tipo de pago (día / destajo / mixto) y tarifas**, PIN, horarios especiales, retiro.
- CRUD de proyectos con horario (entrada, salida, cortes) y **actividades con valor unitario por proyecto**.
- Asignaciones a obra y designación del **encargado**.
- Consentimiento de datos personales e imagen (registro + PDF firmado).
- Festivos del año.
- **Importación inicial** de los 37 empleados leyendo el Excel de nómina (sin modificarlo).

**Listo cuando:** admin ve la lista completa de empleados, sus obras, cuánto gana cada uno y los proyectos activos.

Se parte en tres entregas:
- **F1a — Empleados** (2026-12-10, rama `feat/plataforma-f1a`, plan [`../superpowers/plans/2026-12-10-plataforma-f1a-empleados.md`](../superpowers/plans/2026-12-10-plataforma-f1a-empleados.md)): lista con búsqueda y filtros, alta, ficha con datos, tipo de pago, tarifas con historial, contrato, cuenta, PIN, horarios especiales y retiro. Migración aplicada en Supabase.
- **F1b — Proyectos** (2026-12-11, rama `feat/plataforma-f1b`, plan [`../superpowers/plans/2026-12-11-plataforma-f1b-proyectos.md`](../superpowers/plans/2026-12-11-plataforma-f1b-proyectos.md)): obras con código automático y horario, catálogo de actividades y valor unitario por obra, equipo con encargado (una obra por día y un encargado por obra garantizados en la base), festivos de Colombia calculados. Migración aplicada.
- **F1c — Carga inicial**: consentimientos e importación desde el Excel. *Importación lista (2026-12-25): Empleados → Importar desde Excel acepta el .xlsx directo o CSV, con plantilla de Excel (cédula, teléfono y cuenta en formato Texto) y columnas Obra y Rol para asignar a cada persona. Consentimientos listos (2026-12-27): modal obligatorio en Somos y registro en `consentimientos`; política de tratamiento completa en Somos → Documentos.*

## Fase 2 — Obra: asistencia y reportes
**Objetivo:** la tablet registra entrada y salida, y el encargado reporta.

**F2a — Marcación** (2026-12-11, rama `feat/plataforma-f2a`, plan [`../superpowers/plans/2026-12-11-plataforma-f2a-marcacion.md`](../superpowers/plans/2026-12-11-plataforma-f2a-marcacion.md)): tarjetas del equipo, PIN + foto, entrada/salida automática, modo sin conexión con cola, app instalable. 

**F2b — Modo encargado** (2026-12-11, rama `feat/plataforma-f2b`, plan [`../superpowers/plans/2026-12-11-plataforma-f2b-encargado.md`](../superpowers/plans/2026-12-11-plataforma-f2b-encargado.md)): PIN del encargado, avances con cuadrilla y fotos, novedades, lista del día. 

**F2c — La obra desde admin** (2026-12-11, rama `feat/plataforma-f2c`, plan [`../superpowers/plans/2026-12-11-plataforma-f2c-admin-obra.md`](../superpowers/plans/2026-12-11-plataforma-f2c-admin-obra.md)): tablets desde el panel, asistencia con fotos y revisión, medición de avances con precisión por encargado, novedades. Con esto la Fase 2 queda completa en código; sigue el **piloto** en una obra real. Desde 2026-12-25 el modo encargado saluda por nombre, acepta fotos de la galería y muestra el historial completo de la obra; admin tiene una galería de evidencia por obra (Obras → Evidencia en fotos).

- PWA de la tablet: emparejamiento, tarjetas del equipo, PIN + foto, entrada y salida.
- Modo sin internet (cola local, revisión posterior).
- Modo encargado con su PIN: novedades y avances (cantidad + participantes, sin precios).
- Admin: marcaciones del día, fotos, revisión, jornadas, validación de avances.

**Listo cuando:** una tablet en una obra real registra asistencia y avances durante un día completo.

### Piloto — 2 semanas en una obra
- Asistencia real en una obra; puntos calculados en **modo prueba** (visibles para admin, no para empleados).
- Se ajustan cortes, flujo de la tablet y reportes antes de escalar.
- Requisitos: tablet, consentimientos firmados, reglamento del programa de puntos listo.

## Fase 3 — Reglas automáticas
**Objetivo:** el sistema cierra cada día solo.

- Cierre nocturno: ausencias, tardanzas, salidas tempranas, sin salida.
- Puntos: acumulación, penalizaciones, tope 2.400, saldo negativo, vencimiento anual.
- Llamados de atención con el **formato de memorando** actual (PDF).
- Alertas configurables.
- Permisos de salida y horarios especiales aplicados al cálculo.

**Listo cuando:** al día siguiente, admin ve puntos, novedades y memorandos pendientes sin digitar nada.

**F3a — Motor y puntos** (2026-12-12, rama `feat/plataforma-f3`, plan [`../superpowers/plans/2026-12-12-plataforma-f3a-motor.md`](../superpowers/plans/2026-12-12-plataforma-f3a-motor.md)): cierre diario de los últimos 7 días, puntos idempotentes con reversos, tope y modo prueba, novedades automáticas, permisos, hora del sábado, pantallas de Puntos y Permisos. 

**F3b — Llamados de atención** (2026-12-13, rama `feat/plataforma-f3b`, plan [`../superpowers/plans/2026-12-13-plataforma-f3b-llamados.md`](../superpowers/plans/2026-12-13-plataforma-f3b-llamados.md)): el cierre y la medición de avances proponen llamados; admin los emite como memorando PDF provisional, los marca firmados (con foto opcional) o los anula, y crea llamados manuales. 

**F3c — Alertas, vencimiento, retiro y limpieza** (2026-12-13, rama `feat/plataforma-f3c`, plan [`../superpowers/plans/2026-12-13-plataforma-f3c-alertas.md`](../superpowers/plans/2026-12-13-plataforma-f3c-alertas.md)): alertas mensuales con umbral editable que se crean, retiran y reabren solas; llamados emitidos marcados si su hecho se corrige; liquidación de puntos al retiro; vencimiento anual en enero por fecha contable; limpieza de fotos de más de 90 días; cierre nocturno por pasos independientes. Con esto la Fase 3 queda completa en código.

**Preparación del piloto** (2026-12-14, rama `feat/plataforma-piloto`, plan [`../superpowers/plans/2026-12-14-plataforma-piloto.md`](../superpowers/plans/2026-12-14-plataforma-piloto.md)): importar empleados desde Excel (CSV) con vista previa por fila, hoja de PIN imprimible, instructivos para el empleado y el encargado, aviso de salud del cierre nocturno en el inicio y tablero semanal de asistencia.

## Ensayo del piloto con datos de prueba (2026-12-13)

`pnpm prueba:sembrar` (en `plataforma/`) carga 2 obras "PRUEBA …" y 30 empleados ficticios (cédulas 999000001–999000030, PIN = últimos 4 de la cédula) con 4 semanas de historia (16 nov – 12 dic 2026) y perfiles: puntuales, tardes leves y graves, sin salida, ausentes, salida temprana, permisos, horario especial, domingos y festivos, sin internet, saldo en el tope y un retiro; corre el cierre día por día. `pnpm prueba:verificar` comprueba 69 resultados esperados con cuentas hechas a mano (recién sembrado). `pnpm prueba:limpiar` borra todo lo de prueba (filas, fotos, PDF, auditoría) y deja la configuración inicial; **correrlo antes de cargar la data real**.

## Fase 4 — Somos Arkava
**Objetivo:** el empleado ve su información y pide cosas.

- Login cédula + PIN, saldo y valor en pesos de sus puntos (escala), barra de tramos, historial.
- Sus jornadas y llamados de atención.
- Catálogo de premios; canje en cortes o al llegar al tope.
- Solicitudes: permisos, préstamos (adelantos), incapacidades con soporte.
- Admin: bandeja de aprobaciones, catálogo de premios con fotos, canjes, pasivo de puntos.

**Listo cuando:** un empleado entra desde su celular, ve sus puntos y solicita un permiso que admin aprueba.

**F4a — Consultar** (2026-12-14, rama `feat/plataforma-f4a`, plan [`../superpowers/plans/2026-12-14-plataforma-f4a-somos-consulta.md`](../superpowers/plans/2026-12-14-plataforma-f4a-somos-consulta.md)): inicio con saldo, valor, barra de tramos y avisos; historial de puntos explicado; jornadas de 45 días; llamados emitidos o firmados con su PDF. Desde 2026-12-20 el PIN no se cambia: siempre son los últimos 4 de la cédula. 

**F4b — Solicitudes** (2026-12-14, rama `feat/plataforma-f4b`, plan [`../superpowers/plans/2026-12-14-plataforma-f4b-solicitudes.md`](../superpowers/plans/2026-12-14-plataforma-f4b-solicitudes.md)): el empleado pide permisos y reporta incapacidades con soporte desde Somos; admin aprueba o rechaza (con comentario) en una bandeja y lo aprobado corrige solo los días cerrados. Adelantos y canjes (F4c) esperan las reglas de Arkava.

## Fase 5 — Salida a todas las obras
- Tablets en las 4 obras, capacitación de encargados y empleados.
- Puntos visibles para todos desde una fecha de arranque oficial (ej. 1 de enero o 1 de febrero de 2027).
- Tablero admin: asistencia por obra, puntualidad, costos de destajo validados. **Hecho (2026-12-20, rama `feat/plataforma-tablero`):** `/tablero` por mes con asistencia, puntualidad, salidas sin marcar, llamados, pasivo de puntos y última nómina; puntualidad día por día; asistencia por obra; destajo medido contra meta × valor; a quién atender y puntuales del mes. Usa las mismas reglas del tablero semanal (`tableroSemana`).

## Después de V1
- **V1.5 — Reconocimiento facial:** piloto en silencio en una obra con voluntarios; si funciona, pasa a método principal.
- **V2 — Nómina:** periodos catorcenales, colillas, préstamos, caspete, retenido 5%, archivo Bancolombia y lista Nequi. 2–3 periodos en paralelo con el Excel antes del corte. Ver [`../admin/nomina.md`](../admin/nomina.md) y el diseño [`../superpowers/plans/2026-12-14-plataforma-v2-nomina.md`](../superpowers/plans/2026-12-14-plataforma-v2-nomina.md) (entregas V2a núcleo, V2b préstamos/caspete/retenidos, V2c cierre y pagos, V2d Somos y puntos).
  - **V2a — Periodos y liquidación** (2026-12-15, rama `feat/plataforma-v2a-nomina`, plan [`../superpowers/plans/2026-12-15-plataforma-v2a-nomina.md`](../superpowers/plans/2026-12-15-plataforma-v2a-nomina.md)): catorcenas, colilla pre-cargada (días por obra y tarifa, dominical/festivo, auxilio, permiso remunerado, destajo por participante con retenido, seguridad social), avisos, líneas manuales, aprobación, paralelo con el Excel y parámetros por vigencia (legales por confirmar con el contador).
  - **V2b — Préstamos, caspete y retenidos** (2026-12-16, rama `feat/plataforma-v2b-nomina`, plan [`../superpowers/plans/2026-12-16-plataforma-v2b-nomina.md`](../superpowers/plans/2026-12-16-plataforma-v2b-nomina.md)): préstamos, adelantos y arriendos con saldo real y cuota opcional; tope de neto ≥ 0 (lo que no alcanza queda de saldo); caspete por periodo; retenidos por obra con devolución; carga de saldos del Excel con confirmación; adelantos desde Somos con reglas configurables (apagados hasta que Arkava los habilite).
  - **V2c — Cierre y salidas** (2026-12-16, rama `feat/plataforma-v2c-nomina`, plan [`../superpowers/plans/2026-12-16-plataforma-v2c-nomina.md`](../superpowers/plans/2026-12-16-plataforma-v2c-nomina.md)): cerrar la catorcena (inmodificable, cuenta de pago del momento, avances liquidados), colillas en PDF, archivos de Bancolombia, Nequi y pagos a mano (formatos provisionales, N7), marcar pagado y costos por obra.
  - **V2d — Somos y puntos** (2026-12-16, rama `feat/plataforma-v2d-nomina`, plan [`../superpowers/plans/2026-12-16-plataforma-v2d-nomina.md`](../superpowers/plans/2026-12-16-plataforma-v2d-nomina.md)): canje de todo el saldo por bono en dinero desde Somos (ventanas y mínimo configurables, apagado hasta confirmar fechas), aprobación en Solicitudes y pago solo en la siguiente nómina; liquidación de puntos al retiro pagada en la nómina siguiente; Somos → Pagos con colillas cerradas en PDF, préstamos por descontar y retenido por obra.

## Lo que se necesita de Arkava (no es código)

| Necesidad | Para qué fase |
|---|---|
| ~~Acceso al DNS de `arkava.com.co`~~ (subdominios activos, 2026-12-27) | Fase 0 |
| Lista de administradores (correo) | Fase 0 |
| Valores de destajo por actividad y proyecto | Fase 1 |
| Autorización de datos e imagen redactada | Fase 1 (firma antes del piloto) |
| Hora de salida y reglas de salida temprana | Fase 2 |
| 1 tablet para el piloto (luego 4) | Fase 2 |
| Reglamento del programa de puntos | Piloto |
| Plantilla del memorando | Fase 3 |
| Catálogo inicial de premios | Fase 4 |
