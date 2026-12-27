# Modelo de datos (Supabase / Postgres)

> Borrador v1 — 2026-12-07. Nombres de tablas y columnas en español, `snake_case`. Todas las tablas llevan `id uuid`, `creado_en` y `actualizado_en` salvo que se indique otra cosa.

## Mapa general

```mermaid
erDiagram
  empleados ||--o| contratos : "tiene vigente"
  empleados ||--o{ asignaciones : ""
  empleados ||--o{ horarios_especiales : ""
  empleados ||--o{ llamados_atencion : ""
  proyectos ||--o{ asignaciones : ""
  proyectos ||--o{ dispositivos : ""
  empleados ||--o| biometria : ""
  empleados ||--o{ consentimientos : ""
  empleados ||--o{ marcaciones : ""
  dispositivos ||--o{ marcaciones : ""
  proyectos ||--o{ marcaciones : ""
  proyectos ||--o{ novedades : ""
  proyectos ||--o{ proyecto_actividades : ""
  actividades ||--o{ proyecto_actividades : ""
  proyecto_actividades ||--o{ avances : ""
  empleados ||--o{ puntos_movimientos : ""
  puntos_reglas ||--o{ puntos_movimientos : ""
  premios ||--o{ canjes : ""
  empleados ||--o{ canjes : ""
  empleados ||--o{ permisos : ""
  empleados ||--o{ prestamos : ""
  empleados ||--o{ incapacidades : ""
  alertas_reglas ||--o{ alertas : ""
```

## 1. Personas y acceso

### `usuarios_admin`
Administradores del portal admin. Acceso detallado en [`acceso.md`](acceso.md).

| Columna | Tipo | Notas |
|---|---|---|
| `email`, `nombre` | text | |
| `password_hash` | text | argon2id / bcrypt |
| `empleado_id` | uuid, opcional | Si el admin también es empleado |
| `activo` | boolean | |
| `sesion_version` | int | Incrementar = cerrar todas sus sesiones |
| `intentos_fallidos`, `bloqueado_hasta` | int, timestamptz | |

Un solo rol admin: todos los administradores ven todo. No se usa Supabase Auth.

### `empleados`
| Columna | Tipo | Notas |
|---|---|---|
| `documento` | text, único | Cédula, solo dígitos (check) |
| `nombres`, `apellidos` | text | |
| `telefono`, `email` | text | |
| `cargo` | text | Oficial, ayudante, pintor, encargado... |
| `foto_perfil_path` | text | Foto visible en el portal (no la biométrica) |
| `fecha_ingreso`, `fecha_retiro` | date | |
| `estado` | enum `activo`, `inactivo`, `retirado` | Retirar ≠ borrar: el historial se conserva |
| `tipo_pago` | enum `dia`, `destajo`, `mixto` | |
| `motivo_retiro` | text | Junto con `fecha_retiro` |
| `pin_temporal` | boolean | Columna histórica. El PIN ya no se genera ni se cambia: siempre son los últimos 4 de la cédula |
| `pin_hash` | text | Columna histórica. El acceso ya no usa este hash: se verifica contra los últimos 4 de `documento` |
| `pin_intentos_fallidos`, `pin_bloqueado_hasta` | int, timestamptz | 5 fallos → 15 min. `infinity` = bloqueado hasta que admin desbloquee |
| `pin_fallos_dia`, `pin_fallos_fecha` | int, date | Tope diario: 10 fallos en el día (hora de Bogotá) → `pin_bloqueado_hasta = infinity` |
| `sesion_version` | int | Revoca sus sesiones de `somos` |

### `horarios_especiales`
Permisos permanentes en el perfil del empleado (ej. sale antes por estudio): `empleado_id`, `dias_semana`, `hora_entrada`, `hora_salida`, `motivo`, `desde`, `hasta`, `aprobado_por`. Mientras esté vigente, no se resta por salir o entrar en ese horario.

"Eliminar" un empleado desde admin = pasarlo a `retirado` y purgar su biometría (si la tiene). El borrado físico solo aplica a registros creados por error.

### `contratos`
Tipo y fechas de la vinculación. La plata **no** vive aquí sino en `tarifas` (decidido 2026-12-10).

| Columna | Tipo | Notas |
|---|---|---|
| `empleado_id` | uuid → `empleados` | |
| `tipo` | enum `obra_labor`, `prestacion_servicios` | Los dos tipos que usa Arkava ([nomina.md §5](../admin/nomina.md)) |
| `fecha_inicio`, `fecha_fin` | date | |
| `vigente` | boolean | Un solo contrato vigente por empleado (índice único parcial) |

`reemplazar_contrato(empleado, contrato)`: cierra el vigente el día anterior al nuevo inicio y abre el nuevo, en una transacción.

### `tarifas`
Historial por vigencia: una tarifa no se edita, se agrega otra. La vigente es la de mayor `vigente_desde <= hoy`.

| Columna | Tipo | Notas |
|---|---|---|
| `empleado_id`, `vigente_desde` | uuid, date | Únicos juntos |
| `diaria` | numeric | Obligatoria para pago por día o mixto |
| `hora_extra`, `dominical`, `festivo` | numeric, opcionales | Vacías = la nómina (V2) aplica el porcentaje legal |
| `auxilio_transporte_dia` | numeric, opcional | |
| `creado_por` | uuid → `usuarios_admin` | |

### `cuentas_pago`
Una por empleado, siempre a su nombre: `banco` (`bancolombia`, `nequi`, `otro`), `tipo_cuenta` (`ahorros`, `corriente`, `deposito`), `numero` (solo dígitos; Nequi = celular de 10).

### Funciones de empleados
| Función | Qué hace |
|---|---|
| `crear_empleado(datos, admin)` | Empleado + contrato + tarifa + cuenta en una transacción |
| `restablecer_pin(empleado, hash)` | Función histórica. La app ya no la llama: el PIN no se genera ni se cambia |
| `cambiar_estado_empleado(empleado, estado, fecha, motivo)` | Retiro (exige fecha; cierra el contrato) o reactivación; sube `sesion_version` |

## 2. Proyectos y obra

### `proyectos`
| Columna | Tipo | Notas |
|---|---|---|
| `codigo` | text, único | `ARK-2027-001`, asignado por trigger (consecutivo por año en `contadores`) |
| `nombre`, `cliente`, `direccion` | text | |
| `lat`, `lng` | numeric | Opcional |
| `tipo` | enum `residencial`, `comercial`, `hospitalidad` | |
| `estado` | enum `planeado`, `activo`, `pausado`, `terminado` | |
| `fecha_inicio`, `fecha_fin_estimada`, `fecha_fin_real` | date | |
| `hora_entrada` | time, default `07:00` | Por proyecto, por si alguna obra tiene otro horario |
| `corte_puntos_min` | int, default `10` | Hasta 7:10 suma puntos |
| `corte_tarde_min` | int, default `20` | Desde 7:20 resta por minuto |
| `corte_grave_min` | int, default `30` | Después de 7:30: llamado de atención |
| `hora_salida` | time, default `16:30` | Por confirmar (y si el sábado es distinto). Checks: salida > entrada; `puntos < tarde < grave <= 120` |

### `asignaciones`
Solo admin asigna. Guarda historial.

| Columna | Tipo | Notas |
|---|---|---|
| `empleado_id`, `proyecto_id` | uuid | |
| `desde` | date | |
| `hasta` | date, null = vigente | |
| `rol` | enum `trabajador`, `encargado` | Un encargado por obra; porta la tablet y reporta con su PIN |
| `asignado_por` | uuid → `usuarios_admin` | |

Restricciones (exclusion constraints con `btree_gist`): un empleado en **una sola obra por día** y **un solo encargado por obra** en cada día.

`asignar_empleado(empleado, obra, desde, rol, admin)`: solo empleados activos y obras no terminadas; cierra la asignación vigente el día anterior y abre la nueva. `terminar_asignacion(asignacion, hasta)`: si `hasta` es anterior al inicio, la borra (nunca aplicó). Retirar a un empleado cierra su asignación.

### `dispositivos`
| Columna | Tipo | Notas |
|---|---|---|
| `nombre` | text | "Tablet 03" |
| `proyecto_id` | uuid → `proyectos` | Se reasigna cuando la obra termina |
| `activo` | boolean | Desactivar = el dispositivo deja de poder marcar |
| `ultima_sincronizacion` | timestamptz | Para detectar dispositivos sin conexión |
| `token_hash` | text | Cookie de dispositivo (1 año), ver [`acceso.md`](acceso.md) |
| `codigo_emparejamiento_hash`, `codigo_expira_en` | | Código de un solo uso para emparejar |

## 3. Consentimiento y biometría

> En V1 solo se usa `consentimientos` con tipo `datos_personales` (incluye uso de imagen para asistencia). La tabla `biometria` se crea vacía y se usa desde el piloto facial / V1.5.

### `consentimientos`
Una fila por empleado, tipo y versión (`unique`). Creada en `20261231000100_consentimientos.sql`.

| Columna | Tipo | Notas |
|---|---|---|
| `empleado_id` | uuid | |
| `tipo` | enum `datos_personales`, `biometria` | |
| `version_politica` | text | Versión del texto aceptado |
| `aceptado_en` | timestamptz | |
| `ip`, `agente` | text | Prueba de la aceptación en Somos (IP y navegador) |
| `documento_path` | text | Opcional: PDF firmado en bucket privado |
| `revocado_en` | timestamptz | Si revoca biometría → solo PIN |

### `biometria`
Una fila por empleado. Sin consentimiento de biometría vigente no se puede crear.

| Columna | Tipo | Notas |
|---|---|---|
| `empleado_id` | uuid, único | |
| `huella` | `vector(1024)` (pgvector) | Vector del rostro; el tamaño depende del modelo |
| `modelo_version` | text | Si cambia el modelo hay que re-enrolar |
| `fotos_paths` | text[] | Bucket privado `biometria/` |
| `enrolado_por` | uuid → `usuarios_admin` | |

## 4. Asistencia

### `marcaciones`
Hechos crudos que llegan del dispositivo. El `id` lo genera el dispositivo: si una sincronización se repite no se duplica nada.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid PK | Generado en el dispositivo |
| `empleado_id`, `proyecto_id`, `dispositivo_id` | uuid | |
| `tipo` | enum `entrada`, `salida` | |
| `metodo` | enum `pin`, `facial` | V1 = `pin`; `facial` desde V1.5 |
| `hora_dispositivo` | timestamptz | Hora del reloj del dispositivo |
| `recibida_en` | timestamptz, default `now()` | Hora del servidor |
| `hora` | timestamptz | Hora oficial: `recibida_en` en línea, `hora_dispositivo` sin conexión |
| `fecha` | date | Día de la jornada en Bogotá (de la hora oficial) |
| `offline` | boolean | Se marcó sin conexión |
| `similitud` | numeric, opcional | Puntaje del reconocimiento (solo V1.5 / piloto) |
| `foto_path` | text | Foto automática de la marcación. Bucket `marcaciones/`, se borra a los 90 días |
| `estado` | enum `valida`, `en_revision`, `rechazada` | En línea con PIN correcto → `valida`. Offline o similitud baja (V1.5) → `en_revision`. Admin puede rechazar al revisar la foto |
| `revisada_por` | uuid → `usuarios_admin` | |

**Verificación del PIN:** en línea la valida el servidor. Sin conexión la tablet **no valida el PIN** (no guarda hashes, ver [`acceso.md`](acceso.md)): guarda tarjeta, hora y foto, y la marcación queda `en_revision` hasta que admin la valide con la foto.

Hora oficial: `recibida_en` si se marcó en línea; si fue offline, `hora_dispositivo` queda `en_revision` hasta que admin la valide.

`registrar_marcacion(...)` (F2a): idempotente por `id`; la primera marcación no rechazada del día es **entrada**, la segunda **salida**, una tercera se rechaza. Foto en bucket privado `marcaciones` (`<fecha>/<obra>/<id>.jpg`, máx. 200 KB, JPEG).

### `jornadas` (vista)
Una fila por empleado y día, calculada desde `marcaciones` válidas:
`fecha`, `empleado_id`, `proyecto_id`, `entrada`, `salida`, `horas_trabajadas`, `dia_opcional` (domingo o festivo), `minutos_salida_temprana`, `salida_autorizada` (permiso u horario especial), `estado_llegada` (`a_tiempo_con_puntos` ≤ 7:10, `a_tiempo` ≤ 7:20, `tarde` ≤ 7:30, `tarde_grave` > 7:30), `minutos_tarde`, `sin_salida`, `ausente` (asignado ese día y sin entrada).

Los cortes (7:10 / 7:20 / 7:30) se calculan con `hora_entrada` + los `corte_*_min` del proyecto, no fijos en código.

Es la base para puntos, alertas y, en V2, nómina.

## 5. Novedades y avances

### `novedades`
| Columna | Tipo | Notas |
|---|---|---|
| `proyecto_id` | uuid | |
| `empleado_id` | uuid, opcional | Si la novedad es de una persona |
| `tipo` | enum `ausencia`, `tardanza`, `sin_salida`, `marcacion_dudosa`, `incidente_obra`, `equipo`, `material`, `otro` | |
| `origen` | enum `dispositivo`, `admin`, `sistema` | El sistema crea ausencias y tardanzas solo |
| `descripcion` | text | |
| `fotos_paths` | text[] | |
| `estado` | enum `abierta`, `en_revision`, `resuelta`, `descartada` | |
| `resolucion` | text | Ej. "ausencia justificada: cita médica" |
| `resuelta_por` | uuid → `usuarios_admin` | |
| `reportada_por` | uuid → `empleados`, opcional | Encargado que la reportó desde la tablet |

### `festivos`
`fecha` (PK), `nombre`, `origen` (`calculado` / `manual`). Festivos de Colombia por año; se tratan igual que el domingo (opcionales). Admin los genera por año con las reglas de la Ley Emiliani + Semana Santa (`src/lib/proyectos/festivos.ts`) y puede agregar o quitar a mano.

### `actividades` (catálogo)
`nombre` ("Pintura de muros"), `unidad` (`m2`, `ml`, `und`, `global`), `activa`. Único por nombre (sin mayúsculas) y unidad. No se borran: se desactivan.

### `proyecto_actividades`
Actividades planeadas en un proyecto: `proyecto_id`, `actividad_id`, `cantidad_meta` (ej. 320 m²), `descripcion` (para repetir una actividad, ej. "piso 2"), **`valor_unitario`** (lo define admin; cada proyecto tiene sus propios valores; vacío = por definir), `activa`. El encargado no ve ni edita precios.

### `avances`
Lo que reporta el encargado **no se edita nunca**: queda como evidencia. Admin registra aparte lo que mide en obra y **se paga sobre lo medido**.

| Columna | Tipo | Notas |
|---|---|---|
| `proyecto_actividad_id` | uuid | |
| `fecha` | date | |
| `cantidad_reportada` | numeric | "Se pintaron 40 m²" — la mide el encargado. Inmutable |
| `nota`, `fotos_paths` | | Del encargado |
| `reportado_por` | uuid → `empleados` | Encargado (con su PIN). Se valida que sea el encargado vigente de la obra |
| `cantidad_medida` | numeric | La que mide admin en obra. Obligatoria antes de pagar |
| `diferencia` | numeric, calculada | `cantidad_reportada − cantidad_medida`. Positiva = reportó de más |
| `nota_medicion`, `fotos_medicion_paths` | | De admin |
| `medido_por`, `medido_en` | uuid → `usuarios_admin`, timestamptz | |
| `valor_unitario` | numeric | Se copia de `proyecto_actividades` al medir (admin puede ajustarlo) |
| `estado` | enum `reportado`, `medido`, `con_diferencia`, `rechazado`, `liquidado` | Ver flujo abajo |

**Flujo** (decidido 2026-12-10):
1. El encargado reporta → `reportado`.
2. Admin mide **todos** los avances antes de pagar. Tolerancia **exacta**: si `cantidad_medida = cantidad_reportada` → `medido`; cualquier diferencia → `con_diferencia`.
3. Si el encargado **reportó de más** (`diferencia > 0`): alerta en admin + **llamado de atención propuesto** (motivo `avance_inflado`), que admin decide emitir. Si reportó de menos, solo queda marcado.
4. Se paga sobre `cantidad_medida` × `valor_unitario`. Al entrar en una nómina cerrada → `liquidado`. `rechazado` = trabajo no hecho o mal hecho (no se paga).
5. Todo queda en el **historial de precisión del encargado**: avances reportados, cuántos coincidieron, diferencia promedio y cuántos reportó de más.

### `avance_participantes`
Quiénes hicieron el trabajo y cómo se reparte (cuadrillas): `avance_id`, `empleado_id`, `porcentaje` (suma 100). Cada persona cobra su parte en su propia cuenta.

`registrar_avance(...)` y `registrar_novedad(...)` (F2b): idempotentes por id; exigen al encargado vigente de la obra; el avance exige actividad de la obra, fecha de hoy o hasta 2 días atrás y participantes asignados a la obra ese día; la cuadrilla se reparte en partes iguales que suman exactamente 100 (las centésimas que sobran al primero). Fotos en bucket privado `obra` (`<obra>/<avances|novedades>/<id>/<n>.jpg`, máx. 3, 300 KB).

Funciones de admin (F2c): `revisar_marcacion` (aprueba o rechaza y reordena entrada/salida del día), `medir_avance` (tolerancia exacta, copia el valor unitario de la obra), `rechazar_avance` (con motivo), `resolver_novedad` (resuelta o descartada, con resolución).

% de avance = suma de `cantidad_medida` (o `cantidad_reportada` mientras no se mida) / `cantidad_meta`.

### `llamados_atencion`
Memorandos generados por la asistencia o creados a mano por admin.

| Columna | Tipo | Notas |
|---|---|---|
| `empleado_id` | uuid | |
| `fecha` | date | Día del hecho |
| `motivo` | enum `tardanza_grave`, `sin_salida`, `salida_temprana`, `ausencia`, `avance_inflado`, `otro` | Tardanza grave = entrada después de 7:30. `avance_inflado` = encargado reportó más de lo medido |
| `origen` | enum `sistema`, `admin` | |
| `descripcion` | text | |
| `estado` | enum `pendiente`, `emitido`, `firmado`, `anulado` | Admin revisa y emite |
| `documento_path` | text | PDF del memorando (bucket privado `documentos/`) |
| `emitido_por`, `emitido_en` | | |

El PDF usa el **formato de memorando actual** de Arkava (pendiente recibir la plantilla). El empleado ve en Somos Arkava cuántos llamados tiene y su detalle.

**Implementado (F3b):** además `referencia` (`jornada:<fecha>` o `avance:<id>`, única por empleado y motivo en los del sistema), `firma_path` (foto o escaneo del firmado), `firmado_en`, `anulado_por/en`, `motivo_anulacion`, `creado_por`. `aplicar_jornadas` propone los llamados del día y retira solos los pendientes que ya no aplican (los reabre si vuelven); emitidos, firmados y anulados por admin no se tocan. `medir_avance` propone `avance_inflado` al encargado si se mide menos de lo reportado. Funciones `crear_llamado`, `emitir_llamado`, `firmar_llamado`, `anular_llamado`. Archivos en el bucket privado `documentos` (`llamados/<id>/memorando.pdf`, `llamados/<id>/firma.<ext>`). El PDF provisional lo genera `src/lib/llamados/memorando.ts` (pdf-lib) con el firmante de `parametros.firmante_memorando`.

### Alertas (F3c)
`alertas_reglas` (`codigo`, `nombre`, `umbral` por mes, `activa`; seed: tardanzas 5, ausencias 3, sin salida 3, avances con diferencia 2) y `alertas` (`regla_id`, `empleado_id`, `periodo` 'YYYY-MM', `conteo`, `estado` `nueva|vista|atendida|retirada`, `nota`, `atendida_por/en`; única por regla, empleado y periodo). `evaluar_alertas(mes)` (cierre nocturno, mes de ayer y el anterior) cuenta novedades no descartadas y avances con diferencia positiva: crea al llegar al umbral, actualiza el conteo, retira las no atendidas que bajan y reabre las retiradas que vuelven. `llamados_atencion.hecho_corregido` marca emitidos o firmados cuyo hecho ya no aplica.

## 6. Puntos y premios

Los puntos funcionan como una cuenta: **no hay campo de saldo editable**. Cada suma o resta es un movimiento, y el saldo es la suma.

- **Tope de saldo: 2.400.** Si un movimiento de acumulación haría pasar el saldo de 2.400, se registra solo la parte que cabe (o 0).
- **El saldo puede ser negativo** por penalizaciones (tardanza, salida temprana).
- **Canje al llegar al tope:** con saldo 2.400 se puede canjear en cualquier momento, sin esperar el corte.
- **Valor en pesos** con la escala por tramos de `puntos_escala` (1–800 → $150, 801–1.600 → $300, 1.601–2.400 → $500). Ver [`../colaboradores/puntos.md`](../colaboradores/puntos.md).

### `puntos_escala`
Configurable por año: `desde`, `hasta`, `valor_por_punto`, `vigente_desde`. El valor de un canje = suma de cada tramo cubierto.

### `puntos_cortes`
Ventanas de canje: `nombre` (trimestral / semestral / anual), `fecha_corte`, `ventana_hasta`.

### `puntos_reglas`
| Columna | Tipo | Notas |
|---|---|---|
| `codigo` | text, único | `puntualidad_diaria`, `mes_perfecto`, `bono_manual`... |
| `nombre`, `descripcion` | text | Visible para el empleado |
| `puntos` | int | Positivo o negativo |
| `tipo` | enum `automatica`, `manual` | Automáticas las calcula el sistema |
| `activa` | boolean | |

### `puntos_movimientos`
| Columna | Tipo | Notas |
|---|---|---|
| `empleado_id` | uuid | |
| `cantidad` | int | + gana, − gasta |
| `tipo` | enum `acumulacion`, `penalizacion`, `canje`, `reverso`, `ajuste`, `vencimiento`, `liquidacion_retiro` | |
| `regla_id` | uuid, opcional | |
| `referencia` | text | Ej. `jornada:2027-02-03`, `canje:<id>` |
| `motivo` | text | Obligatorio en ajustes manuales |
| `creado_por` | uuid → `usuarios_admin`, null = sistema | |

Restricción única (`empleado_id`, `regla_id`, `referencia`): la misma jornada nunca da puntos dos veces. Los movimientos no se editan ni se borran; un error se corrige con un movimiento de `reverso`.

`puntos_saldos` (vista): saldo actual por empleado.

**Reglas iniciales de puntualidad** (valores configurables en `puntos_reglas`):

| Código | Condición | Puntos |
|---|---|---|
| `puntualidad_diaria` | Entrada válida ≤ 7:10 **y** salida marcada | +10 |
| `tardanza_minuto` | Entrada después de 7:20 | −1 por minuto, tope −10 (7:30) |
| `salida_temprana_minuto` | Salida antes de `hora_salida` (o `hora_salida_sabado`) sin permiso ni horario especial | −1 por minuto, tope −10 (ej. 4:20 = −10) |
| `vencimiento_anual` | 31 de diciembre | −saldo restante |
| `liquidacion_retiro` | Retiro del empleado | −saldo; se paga en pesos con la escala en su última nómina |

- Entre 7:10 y 7:20 no suma ni resta. Domingos y **festivos**: suman si trabaja a tiempo; nunca restan por no trabajar.
- Salida temprana con permiso aprobado u horario especial vigente: no resta.
- Sin salida marcada → no se otorgan los +10 del día (la resta por tardanza sí aplica) y se crea un llamado de atención.
- Entrada después de 7:30 → llamado de atención.
- Salida temprana sin permiso → llamado de atención.

**Proceso diario (F3a; desde 2026-12-14 sin asignaciones):** evalúa a todos los empleados vinculados ese día (ingreso hasta el día del retiro, no inactivos); la obra del día es la de su entrada y quien no marca en ninguna obra queda con ausencia sin obra (`novedades.proyecto_id` admite nulo). `/api/cron/cierre` (01:00 Bogotá) evalúa los días que aún no se han cerrado (normalmente ayer; recupera hasta 7 si una noche falló; no re-puntúa días ya cerrados) con el motor `src/lib/reglas/jornada.ts` y `aplicar_jornadas(lote)`: idempotente; si un día cambia, reversa el movimiento anterior (`anulado_por`) y crea el nuevo; `solicitado` guarda lo pedido antes del tope de 2.400; `prueba` = antes de `parametros.puntos_arranque`. Un día con marcaciones en revisión no se evalúa hasta revisarlas. Novedades del sistema únicas por (empleado, fecha, tipo); se descartan solas al corregirse y no repiten la ausencia que reportó el encargado. Revisar una marcación o registrar/anular un permiso recalcula de inmediato. **F3c:** `vencer_puntos(año anterior)` corre cada noche (antes de cerrar jornadas, para que el tope de 2.400 no cuente puntos vencidos) y deja en cero lo acumulado hasta el 31 de diciembre según `fecha_contable` (la fecha de la jornada en `referencia`, o la de creación en Bogotá), así también vence una corrección de diciembre que llegue después. No toca a los retirados: `liquidar_puntos` (solo para retirados) primero vence lo del año anterior que siga ahí y luego liquida el resto. `valor_pesos` es el valor de ese movimiento por sí solo con la escala (no el valor marginal sobre un saldo previo): sirve para mostrar, no para sumar en reportes. `liquidar_puntos` (lo llama `cambiar_estado_empleado` al retirar) crea `liquidacion_retiro` por el saldo real; un saldo negativo se cierra en cero sin valor. Ambos guardan `valor_pesos` con la escala. El cierre borra las fotos de marcaciones de más de 90 días (máx. 1.000 por noche).

### `premios`
| Columna | Tipo | Notas |
|---|---|---|
| `nombre`, `descripcion` | text | |
| `tipo` | enum `bono_dinero`, `premio`, `beneficio` | |
| `costo_puntos` | int | |
| `valor_cop` | numeric | Para bonos en dinero |
| `imagen_path` | text | Bucket público `premios/` |
| `stock` | int, null = ilimitado | |
| `limite_por_persona` | int, opcional | Por periodo |
| `activo`, `orden` | | Lo que ve el empleado en Somos Arkava |

### `canjes`
| Columna | Tipo | Notas |
|---|---|---|
| `empleado_id` | uuid | |
| `tipo` | enum `bono_dinero`, `premio` | Bono = convertir puntos a pesos con la escala; premio = artículo del catálogo |
| `premio_id` | uuid, opcional | Solo si `tipo` = `premio` |
| `corte_id` | uuid → `puntos_cortes` | Ventana en la que se solicitó |
| `puntos` | int | Puntos canjeados |
| `valor_cop` | numeric | Calculado con `puntos_escala` al solicitar |
| `estado` | enum `solicitado`, `aprobado`, `entregado`, `rechazado`, `cancelado` | |
| `resuelto_por`, `resuelto_en`, `entregado_en`, `nota` | | |

Flujo: dentro de la ventana de un corte, o en cualquier momento si el saldo está en el tope (2.400). Al solicitar se crea el movimiento `canje` (−puntos) para reservarlos y no permitir saldo negativo; se guarda `valor_cop` calculado con la escala. Si se rechaza o cancela, se crea un `reverso`. Un canje de bono en dinero aprobado genera una línea de devengo en la nómina siguiente.

**Implementado (V2d, solo bono en dinero):** `canjes` (`empleado_id`, `puntos`, `valor`, `estado` `solicitado`/`aprobado`/`rechazado`/`cancelado`, `movimiento_id`, `comentario_admin`, `resuelto_por`, `resuelto_en`); uno en revisión por persona. Se canjea **todo el saldo real**. En lugar de `puntos_cortes`, las reglas viven en `parametros.canjes` (`habilitados`, `ventanas` como rangos `MM-DD` que se repiten cada año, `libre_en_tope`, `minimo`), apagadas por defecto; `puede_canjear(saldo, hoy)` aplica la regla. `solicitar_canje` crea el movimiento `canje` (referencia `canje:<id>`, con `valor_pesos`); `resolver_canje` (rechazar exige comentario) y `cancelar_canje` (el empleado, solo el suyo en revisión) devuelven los puntos con un `reverso` y marcan `anulado_por`. Aprobado es definitivo. "Pagado" no es un estado: se deriva de la línea `bono_puntos` con referencia `canje:<id>` en una colilla cerrada. `premios`, `tipo` y `entregado` quedan para cuando exista el catálogo.

## 7. Solicitudes del empleado

Estado común: enum `pendiente`, `aprobada`, `rechazada`, `cancelada`, con `resuelta_por`, `resuelta_en`, `comentario_admin`.

| Tabla | Campos propios |
|---|---|
| `permisos` | `tipo` (`dias`, `salida_temprana`, `llegada_tarde`), `fecha_inicio`, `fecha_fin`, `hora` (para salida/llegada), `dias`, `motivo`, `remunerado`. Los puede registrar el empleado (solicitud) o admin directamente |
| `prestamos` | `tipo` (`adelanto`, `prestamo`, `arriendo`), `monto`, `cuota` (vacía = todo el saldo en la nómina siguiente), `cobrar_desde`, `motivo`, `origen` (`admin`, `somos`, `saldo_inicial`), estado propio (`solicitado`, `activo`, `rechazado`, `cancelado`, `anulado`). Son **adelantos sin interés**. Detalle en §Nómina |
| `incapacidades` | `fecha_inicio`, `fecha_fin`, `tipo` (`enfermedad_general`, `accidente_laboral`, `licencia`), `entidad` (EPS/ARL), `soporte_path` |

Permisos e incapacidades aprobados justifican la ausencia: el sistema no crea novedad de ausencia esos días.

**Implementado (F4b):** `incapacidades` (`tipo`, fechas de hasta 180 días, `entidad`, `observacion`, `soporte_path` en el bucket `documentos`, estado común); `resolver_permiso` / `resolver_incapacidad` (solo pendientes; rechazar exige comentario) y `cancelar_solicitud` (el empleado, solo las suyas pendientes). Una incapacidad aprobada se trata como permiso de día completo en el cierre, la asistencia del día y el tablero semanal. Préstamos y adelantos: implementados en V2b (ver abajo).

**Implementado (V2b, nómina):**
- `prestamos` + `prestamo_abonos` (`pago` o `condonacion`, con motivo). Saldo (vista `prestamos_saldos`) = monto − líneas de colilla con `referencia = 'prestamo:<id>'` − abonos. La línea de la colilla es el abono: el cierre no crea abonos aparte. Al calcular un periodo, el saldo no cuenta lo que ese mismo periodo ya descuenta.
- Adelantos desde Somos: reglas en `parametros.adelantos` (`habilitados`, `maximo`, `max_activos`); `pedir_adelanto`, `resolver_adelanto`, `cancelar_adelanto`.
- `caspete_cargos` (periodo, empleado, monto, detalle) con `cargar_caspete` / `borrar_caspete`; solo con el periodo abierto y la colilla en borrador (`colilla_editable`).
- `retenidos_movimientos` (`saldo_inicial` o `devolucion`, obra opcional, periodo obligatorio en la devolución). Vista `retenidos_saldos` = retenido en colillas + saldo inicial − devoluciones, por empleado y obra. `programar_devolucion` no pasa del saldo.

**Implementado (V2d, puntos en la nómina):** concepto `liquidacion_puntos`. El recálculo agrega como devengo los canjes aprobados (`bono_puntos`, referencia `canje:<id>`) y las liquidaciones por retiro con valor (`liquidacion_puntos`, referencia `puntos:<movimiento>`) que no estén en una colilla de otro periodo; quien ya se retiró y tiene una liquidación por cobrar recibe colilla aunque no haya trabajado en el periodo. Ninguno de los dos es trabajo (no activa seguridad social ni descuentos fijos).

**Implementado (V2c, cierre):** `nomina_liquidaciones.pago_banco`, `pago_tipo_cuenta`, `pago_numero` (cuenta al cerrar). `cerrar_periodo` exige todo aprobado y sin neto negativo, cierra las colillas y pasa a `liquidado` los avances referenciados (`avance:<id>`); `marcar_pagado` (cerrado → pagado). No hay reapertura. Colillas PDF y archivos de pago se generan al pedirlos, sin guardarse en el bucket.

## 8. Alertas

### `alertas_reglas`
Configurables desde admin.

| Columna | Tipo | Notas |
|---|---|---|
| `nombre` | text | "Tardanzas en el mes" |
| `metrica` | enum `tardanzas`, `ausencias`, `sin_salida`, `marcaciones_rechazadas`, `avances_con_diferencia` | |
| `umbral` | int | 5 |
| `periodo` | enum `semana`, `mes` | |
| `activa` | boolean | |

### `alertas`
`regla_id`, `empleado_id`, `periodo` ("2027-02"), `valor`, `estado` (`nueva`, `vista`, `atendida`), `nota`. Única por (`regla_id`, `empleado_id`, `periodo`).

### `limites_ip`
Fallos de login por IP en `somos` y en el emparejamiento de tablets: `ip` (PK), `ventana_inicio`, `fallos`. 20 fallos dentro de 15 minutos → se rechaza hasta que la ventana venza.

### Funciones de bloqueo
Modelo "reservar antes de verificar": cada intento se cuenta en un UPDATE atómico que además comprueba el bloqueo, **antes** de comparar el PIN o la contraseña. Así, peticiones simultáneas no pasan del tope. Un acierto se confirma después. Solo `service_role` puede ejecutarlas.

| Función | Qué hace |
|---|---|
| `reservar_intento_admin(usuario)` / `confirmar_intento_admin` | 5 intentos → bloqueo 15 min. Devuelve si el intento cabe |
| `reservar_intento_pin(empleado)` / `confirmar_intento_pin` | Igual, más el tope diario de 10 → `infinity`. Un acierto no cuenta para el día |
| `reservar_intento_ip(ip)` / `liberar_intento_ip` | 20 en 15 min por IP; un acierto devuelve su intento |

## 9. Auditoría

### `auditoria`
`actor_id`, `accion`, `tabla`, `registro_id`, `datos` (jsonb), `en`. Se llena con triggers en tablas sensibles (`contratos`, `biometria`, `puntos_movimientos`, `canjes`) y al consultar datos biométricos.

## 10. Permisos

Supabase se usa **solo desde el servidor** con service role; RLS activado sin políticas públicas. La autorización se hace en el código del servidor según el portal de la sesión (ver [`acceso.md`](acceso.md)):

| Portal | Puede |
|---|---|
| `admin` | Todo |
| `somos` (empleado) | Su perfil, jornadas, puntos, llamados de atención y el catálogo activo; crear y cancelar sus propias solicitudes y canjes. Nunca datos de otros |
| `obra` (dispositivo) | Ver nombre y foto de los empleados asignados a su obra; registrar marcaciones de esa obra. Con PIN del encargado: novedades y avances de su obra (sin precios) |

## 11. Storage

| Bucket | Acceso | Contenido |
|---|---|---|
| `biometria` | Privado | Fotos de enrolamiento (desde V1.5) |
| `marcaciones` | Privado, retención 90 días | Foto de cada marcación |
| `documentos` | Privado | Consentimientos, soportes de incapacidad |
| `obra` | Privado | Fotos de novedades y avances |
| `premios` | Público | Imágenes del catálogo |
| `perfiles` | Privado | Fotos de perfil |

## 12. Jobs programados

| Job | Frecuencia | Qué hace |
|---|---|---|
| keep-alive | Diario | Consulta la BD para que el plan free no se pause |
| cierre de jornada | Diario, noche | Crea novedades de ausencia, tardanza y sin salida; asigna o resta puntos; crea llamados de atención pendientes |
| vencimiento de puntos | 31 de diciembre | Pone en cero el saldo de cada empleado |
| alertas | Diario | Evalúa `alertas_reglas` y crea `alertas` |
| limpieza de fotos | Diario | Borra fotos de marcaciones con más de 90 días |
| backup | Diario | `pg_dump` a almacenamiento externo (GitHub Action) |

## Preguntas abiertas

Ver [`../PREGUNTAS-ABIERTAS.md`](../PREGUNTAS-ABIERTAS.md).
