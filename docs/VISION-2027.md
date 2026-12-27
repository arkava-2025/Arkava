# Visión 2027 — Plataforma interna Arkava

> Documento vivo. Se actualiza a medida que se aclaran decisiones. Última actualización: 2026-12-20. Las reglas aquí son las vigentes; si cambian, se actualiza este documento.

## Objetivo

Además de la web pública (100% SEO y captación), Arkava tendrá portales internos para **modernizar y organizar la empresa** y **darle valor al empleado**: puntualidad premiada, beneficios visibles, sentido de pertenencia. Que Arkava funcione y se perciba como una empresa más grande y de mayor valor.

Lema interno: **"El talento nos une"**.

## Portales

| Portal | URL prevista | Usuario | Rol |
|---|---|---|---|
| Web pública | `www.arkava.com.co` | Clientes | SEO y leads ([docs](web/README.md)) |
| Somos Arkava | `somos.arkava.com.co` (redirige desde `/somos-arkava`) | Empleados | Autoservicio y beneficios ([docs](colaboradores/README.md)) |
| Encargado | `obra.arkava.com.co` (redirige desde `/encargado`) | Dispositivo fijo por obra | Asistencia (PIN + foto en V1), novedades, avances ([docs](encargado/README.md)) |
| Admin | `admin.arkava.com.co` | Administración | Aprobaciones, validaciones, gestión ([docs](admin/README.md)) |

## Flujos principales

```
Encargado (obra) ──marcación PIN + foto / avances / novedades──▶ Admin
                                     │
                     puntualidad validada = puntos
                                     ▼
Somos Arkava ◀──catálogo de premios, saldo── Admin
     │
     └──solicitudes (permiso, préstamo, incapacidad, canje)──▶ Admin aprueba/rechaza
```

## Alcance por versión

- **V1:** los 3 portales. CRUD completo de empleados, proyectos actuales, asistencia con PIN + foto, novedades, avances, puntos y premios, permisos, préstamos, incapacidades.
- **V1.5:** reconocimiento facial (tras piloto).
- **V2:** nómina (análisis y propuesta en [`admin/nomina.md`](admin/nomina.md)). La hoja actual de nómina en Drive es **solo lectura**.

Plan de ejecución por fases: [`plataforma/plan-v1.md`](plataforma/plan-v1.md).

## Decisiones tomadas

- **Asistencia V1 con PIN + foto** (decidido 2026-12-07), en PWA instalada en un dispositivo fijo por obra:
  - La tablet muestra las tarjetas (foto + nombre) del equipo asignado a esa obra; el empleado toca la suya, digita su **PIN de 4 dígitos** y la cámara toma una foto automática.
  - El PIN son **siempre los últimos 4 dígitos de la cédula**. No se genera, no se elige y el empleado no lo cambia. Si el empleado está creado y activo, entra con esos 4 dígitos. Bloqueo temporal tras varios intentos fallidos; admin solo desbloquea.
  - La foto es evidencia de auditoría, no se procesa para identificar a nadie → no hay tratamiento biométrico en V1.
  - Funciona sin internet: cola local y sincronización; registros sin hora del servidor se marcan para revisión.
  - Riesgo aceptado: que alguien preste su PIN. Mitigan la foto, la presencia del encargado y la revisión en admin.
- **Reconocimiento facial: V1.5, después de un piloto.**
  1. V1 en operación con PIN + foto.
  2. Piloto en una obra con voluntarios que firmen autorización biométrica: el reconocimiento corre en silencio mientras marcan con PIN, para medir el acierto real (luz, casco, polvo, gama del equipo).
  3. Si el piloto sale bien, el rostro pasa a ser el método principal y el PIN queda de respaldo.
- **Puntos como libro de movimientos** (cada suma o resta es un registro con motivo y autor; el saldo se calcula), con reglas y catálogo administrables desde admin.

- **Reglas de asistencia (vigentes, sujetas a cambio):**
  - Hora de entrada: 7:00. Se marca **entrada y salida** (PIN + foto en V1); las horas trabajadas son base para la nómina.
  - **Admin asigna** a cada empleado a su obra. Un empleado está en **una sola obra por día** (sin rotación el mismo día).
- **Reglas de puntos por puntualidad (decidido 2026-12-07):**

  | Hora de entrada | Puntos | Estado en reportes |
  |---|---|---|
  | Hasta 7:10 | **+10** | A tiempo |
  | 7:10 – 7:20 | 0 | A tiempo (sin puntos) |
  | 7:20 – 7:30 | **−1 por minuto** (7:30 = −10) | Tarde |
  | Después de 7:30 | **−10 (tope)** | Tarde + **llamado de atención / memorando** |

  - Lunes a sábado: hasta **60 puntos por semana**. El **domingo es opcional**: si se trabaja y se llega a tiempo suma; si no se trabaja, no resta.
  - Si no marca **salida**, pierde los +10 del día y se genera **llamado de atención / memorando**.
  - **Salida temprana sin permiso:** −1 por minuto antes de la hora de salida, **tope −10** (ej. salir 4:20 = −10), y se propone **llamado de atención** (decidido 2026-12-11).
  - **Sábados:** cada obra tiene su propia hora de salida del sábado, editable en el panel (decidido 2026-12-11).
  - **Permisos de salida:** con permiso aprobado para ese día, o un **horario especial** en el perfil del empleado, no se resta.
  - El **saldo puede quedar negativo** por penalizaciones.
  - **Domingos y festivos** son opcionales: suman si trabaja a tiempo, nunca restan.
  - Cada llegada después de las 7:30 o salida sin marcar queda en admin para emitir el memorando.
  - **Máximo posible (2027, solo puntualidad, +10 por día):** 120 por catorcena (140 con domingos) · ~260 al mes · ~1.550 en 6 meses · **3.130 al año** de lunes a sábado (313 días). Sin festivos (18 caen en lun–sáb): 2.950. Con todos los domingos: hasta 3.650. Un empleado con 90% de puntualidad ronda los 2.650 al año.
  - Los puntos **vencen el 31 de diciembre** de cada año (el saldo restante se pone en cero con un movimiento de vencimiento).
- **Canje de puntos (decidido 2026-12-07):** escala por tramos — puntos 1–800 a $150, 801–1.600 a $300, 1.601–2.400 a $500. **Tope de 2.400 puntos** (máx. $760.000 por canje). Al canjear el saldo vuelve a cero. Cortes de canje en marzo, junio y diciembre; **con el saldo en el tope (2.400) se puede canjear en cualquier momento**. Al retirarse, se pagan los puntos con la escala en la última nómina. Detalle en [`colaboradores/puntos.md`](colaboradores/puntos.md).
- **Préstamos = adelantos sin interés**, se cobran completos en la nómina siguiente.
- **Prestaciones sociales** (prima, cesantías, vacaciones) se llevan fuera de la plataforma.
- **Acceso a Somos Arkava:** cédula + el mismo PIN de marcación (últimos 4 dígitos de la cédula). El empleado no puede cambiarlo.
- **Roles:** un solo rol `admin`; todos los administradores ven toda la información.
- **Encargado:** una persona por obra que porta la tablet; desbloquea el reporte de avances y novedades con **su propio PIN**.
- **Destajo:** admin define el valor unitario de cada actividad **por proyecto**; el encargado reporta cantidades sin ver precios.
- **Empleados en admin (F1a, 2026-12-10; PIN actualizado 2026-12-20):** solo contratos de obra o labor y prestación de servicios; la plata vive en tarifas con vigencia (recargos opcionales por persona, vacíos = por ley). El PIN son siempre los últimos 4 dígitos de la cédula: no se genera al crear ni se cambia en Somos.
- **Obras (F1b, 2026-12-11):** código `ARK-<año>-<NNN>` automático; horario y cortes por obra (07:00 / 16:30 / 10-20-30 por defecto); catálogo de actividades con valor unitario propio por obra (vacío = por definir); asignar a otra obra cierra la anterior el día previo; festivos calculados (Ley Emiliani + Semana Santa).
- **Marcación en la tablet (F2a, 2026-12-11):** primera marcación del día = entrada, segunda = salida, una tercera se rechaza; solo marca quien está asignado hoy a la obra de la tablet; el PIN comparte el bloqueo con Somos y no tiene límite por IP; sin internet no se pide PIN y la marcación queda en revisión; la pantalla muestra el estado de llegada (sin puntos, que los calcula F3).
- **Modo encargado (F2b, 2026-12-11):** cuadrilla repartida en partes iguales (admin podrá ajustarla en F2c); fecha del avance hoy o hasta 2 días atrás; el encargado reporta novedades de incidente, equipo, material, ausencia u otro (tardanzas y "sin salida" las crea el sistema).
- **Admin de obra (F2c, 2026-12-11):** desactivar una tablet borra su emparejamiento; rechazar una marcación reordena la entrada y la salida del día; "reportó de más" se marca en rojo y su alerta y llamado de atención llegan con F3; el reparto de la cuadrilla sigue en partes iguales (se revisará con la nómina).
- **Avances: reportado vs. medido** (decidido 2026-12-10). Solo el encargado designado reporta, con su PIN. Lo reportado no se edita. Admin mide **todos** los avances antes de pagar; tolerancia **exacta** (cualquier diferencia se marca). Si reportó de más: alerta + llamado de atención propuesto; siempre queda en el historial de precisión del encargado. Se paga sobre lo medido.
- **Llamados de atención:** se usa el formato de memorando actual de Arkava; mientras llega la plantilla, F3 genera un PDF formal provisional con el mismo flujo (decidido 2026-12-11). El empleado ve cuántos tiene en Somos Arkava.
- **Fase 3 completa en código (F3a–F3c, 2026-12-13):** cierre nocturno de jornadas, puntos con tope, prueba, vencimiento anual y liquidación al retiro; llamados propuestos que admin emite como memorando PDF provisional; alertas mensuales por repetición (tardanzas 5, ausencias 3, sin salida 3, avances de más 2; editables); fotos de marcaciones se borran a los 90 días.
- **Asignación previa a obras (decidido 2026-12-20; reemplaza "sin asignación previa" del 2026-12-14):** admin asigna cada empleado a su obra al crearlo (opcional) o desde su ficha, donde también lo mueve a otra obra (la anterior se cierra el día previo), termina o cancela una programada. La tablet de cada obra solo muestra como tarjetas a los asignados ese día (y a quien ya marcó allí hoy). Quien no aparece toca "Soy de otra obra", se busca por nombre (mínimo 2 letras), marca con su PIN y foto, y esa marcación queda **en revisión** para admin con el motivo "No asignado a esta obra" (`marcaciones.fuera_de_obra`). Si admin la aprueba, la obra del día es donde marcó y los puntos usan su horario. La ausencia se carga a la obra asignada ese día; quien no tiene obra asignada no genera ausencia (en el tablero semanal sale "Sin obra"). Al activar este cambio hay que asignar a todos los empleados actuales, si no las tablets quedan vacías y todo cae en revisión.
- **Préstamos desde Somos automáticos para todos (decidido 2026-12-20):** habilitados por defecto para todos los empleados según su tarifa diaria vigente, con tope del **18 % del salario base de la catorcena** (tarifa diaria × 12 días laborales), menos lo que ya deban o tengan en revisión (adelantos y préstamos, sin contar arriendos). Se ve tanto en Somos (Inicio y Pagos) como en la ficha del empleado en Admin, sin configurarlo por persona. Lo aprueba admin en Solicitudes y se descuenta completo en la siguiente nómina.
- **Pesos enteros, sin centavos (decidido 2026-12-20):** en los portales (Admin, Somos y Encargado), todo precio o valor se muestra hasta el peso, como se paga en Colombia: `$ 80.000`. Los campos de dinero ponen los puntos de miles mientras se escribe (`200000` → `200.000`) y no admiten decimales. Los CSV bancarios siguen en enteros crudos. La web pública no cambia.
- **Versículo del día (decidido 2026-12-20):** el inicio de los tres portales (Admin, Somos y la tablet de obra) muestra una tarjeta pequeña con un versículo de la Reina-Valera 1960 y un mensaje corto. Cambia cada día (hora de Bogotá) y es el mismo en los tres portales. Temas: liderazgo, trabajo bien hecho, sabiduría, familia, ser buena persona, y ánimo y fe; se alternan para que dos días seguidos no repitan tema. La lista vive en código (`plataforma/src/lib/versiculos.ts`, unos 64 versículos), sin base de datos ni panel para editarla por ahora.
- **Aviso del cierre nocturno solo ante problemas (decidido 2026-12-20):** el inicio de Admin ya no muestra "aún no ha corrido"; solo avisa (en rojo) si el cierre está atrasado o tuvo errores.
- **Colillas ocultas en Somos (decidido 2026-12-20):** la sección de colillas en Pagos no se muestra por ahora (`MOSTRAR_COLILLAS = false`); la ruta del PDF sigue existiendo.
- **Autorización de datos en Somos (decidido 2026-12-27):** cada empleado acepta la autorización de tratamiento de datos personales e imagen (Ley 1581 de 2012) en un modal obligatorio la primera vez que entra a Somos; sin aceptar solo puede salir. El texto vive en Somos → Documentos (`plataforma/src/lib/legal/autorizacion-datos.ts`) y cada aceptación queda en `consentimientos` con versión, fecha, IP y navegador. Subir `VERSION_AUTORIZACION_DATOS` hace que todos vuelvan a aceptar. La ficha del empleado en Admin muestra si autorizó. El documento (política completa + autorización, versión `2026-12-27`) lo redactó el equipo de la plataforma con base en la Ley 1581 de 2012 y el Decreto 1377 de 2013; faltan razón social, NIT y dirección en `RESPONSABLE`, y se recomienda una revisión de abogado.
- **Subdominios en producción (verificado 2026-12-27):** `somos.`, `obra.` y `admin.arkava.com.co` ya resuelven a Vercel con HTTPS válido y llevan a su pantalla de acceso.
- **Tablets (2026-12-27):** el registro y emparejamiento de tablets por obra ya funciona en Admin; solo falta comprarlas.
- **Acceso:** mismo patrón que Comfort (sesión propia, Supabase solo desde el servidor). Detalle en [`plataforma/acceso.md`](plataforma/acceso.md).
- **Base de datos: Supabase** (Postgres + Auth + Storage + RLS). Ver detalle en "Stack".

## Stack

| Pieza | Decisión | Notas |
|---|---|---|
| Base de datos | Supabase (Postgres) | Una sola BD para los 3 portales |
| Autenticación | Sesión propia (JWT en cookie, patrón Comfort) | Admin: correo + contraseña. Somos: cédula + PIN. Obra: tablet emparejada + PIN. Ver [`plataforma/acceso.md`](plataforma/acceso.md) |
| Archivos | Supabase Storage, buckets privados | Fotos de enrolamiento y de marcaciones, fotos de premios (bucket público aparte) |
| Seguridad de datos | Supabase solo desde el servidor + RLS sin políticas públicas | Cada empleado solo ve lo suyo; el dispositivo solo su obra; admin ve todo (validado en el servidor) |
| Plan | Free + keep-alive, en una **organización de Supabase propia de Arkava** (decidido 2026-12-09; la cuenta personal ya tiene el tope de 2 proyectos free) | Cron diario que consulta Postgres para que no se pause (mismo patrón que `Comfort-Design/admin/src/app/api/keep-alive/route.ts`). Límites free a vigilar: 500 MB BD, 1 GB Storage, sin backups automáticos |
| Región | São Paulo (sa-east-1) | Transferencia internacional cubierta en la autorización de tratamiento de datos |
| Backups | Propios, diarios | El plan free no hace backups: GitHub Action con `pg_dump` diario a almacenamiento externo privado, con retención. Si se pasa a Pro, se usan los nativos |
| Frontend apps internas | Next.js (App Router) + TypeScript + Tailwind CSS v4 | Decidido 2026-12-07. Mismo stack que `Comfort-Design/admin` |
| Dominios | Subdominios (decidido 2026-12-07) | `somos.arkava.com.co`, `obra.arkava.com.co`, `admin.arkava.com.co`; `www.arkava.com.co/somos-arkava` y `/encargado` redirigen al subdominio |
| Estructura | Una sola app Next.js en carpeta `plataforma/` del repo | Proyecto Vercel aparte (Root Directory = `plataforma`); `proxy.ts` enruta por host a cada portal |

## Fotos y datos biométricos: cómo se guardan

**V1:** solo fotos de marcación (bucket privado `marcaciones/`, ~30 KB, retención 90 días). Las filas de biometría de esta tabla aplican desde el piloto / V1.5.

| Dato | Dónde | Retención |
|---|---|---|
| Fotos de enrolamiento (3–5 por empleado) | Bucket privado `biometria/` | Mientras el empleado esté activo; se borran al retirarlo |
| Huella facial (vector numérico) | Tabla con RLS solo admin + dispositivo de la obra asignada | Igual que las fotos de enrolamiento |
| Foto de cada marcación | Bucket privado `marcaciones/`, comprimida (~30 KB) | 90 días, luego se borra automáticamente (las marcaciones quedan, la foto no) |
| Autorización firmada | Bucket privado `documentos/` | Mientras exista relación laboral + lo que exija la ley |

- (V1.5) El dispositivo descarga solo las huellas de los empleados asignados a su obra.
- Acceso a fotos solo con URLs firmadas de corta duración.
- Registro de quién consultó datos biométricos.
- Validación técnica antes de construir: prueba piloto de 1–2 semanas con una tablet en una obra real (luz, casco, polvo, gama del equipo).
- Librería candidata: `@vladmandic/human` (mantenida, trae detección, huella facial y modelos de anti-suplantación). `face-api.js` está abandonada.

Arquitectura y modelo de datos: [`plataforma/`](plataforma/README.md).

## Requisitos legales

- **V1:** autorización de tratamiento de datos personales (Ley 1581 de 2012) firmada por cada empleado, que incluya el uso de su imagen para control de asistencia y el almacenamiento en Supabase (São Paulo). Política de tratamiento de datos publicada.
- **Piloto / V1.5:** datos biométricos = **dato sensible**. Autorización biométrica expresa y voluntaria, almacenamiento seguro y el PIN como método alternativo.
- Bono en dinero por puntos: validar con contador su tratamiento como pago no constitutivo de salario.

## Preguntas abiertas

Ver [`PREGUNTAS-ABIERTAS.md`](PREGUNTAS-ABIERTAS.md).
