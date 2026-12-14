# Plataforma interna — V2 Nómina: diseño y plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan entrega by entrega (V2a → V2d), each with its own plan file, ledger and final review.

**Goal:** Liquidar la nómina catorcenal de Arkava en la plataforma con los mismos criterios de hoy (día, destajo, mixto, cuadrillas, deducciones), pre-cargada desde lo que ya registra la plataforma, con totales que siempre cuadran, saldos reales de préstamos y retenidos, colillas PDF, archivos de pago y costo de mano de obra por obra. Reemplazar el Excel después de 2–3 periodos en paralelo.

**Fuentes:** `docs/admin/nomina.md` (análisis del Excel "2026", solo lectura, y definiciones de administración del 2026-12-07), `docs/plataforma/modelo-datos.md` (§3 tarifas, §5 avances, §7 solicitudes), `docs/VISION-2027.md` (V2), `docs/PREGUNTAS-ABIERTAS.md` (§Nómina). La hoja no cambió desde el análisis (última modificación 2026-12-05).

**Fuera de alcance:** prestaciones sociales (prima, cesantías, intereses, vacaciones), que Arkava lleva aparte; liquidación de seguridad social (PILA). Solo se guarda el tipo de contrato y el descuento de seguridad social al empleado.

---

## 1. Principios

1. **Respetar la forma de liquidar de hoy.** La colilla conserva su estructura (obra · actividad · unidad · cantidad · valor unitario · total, deducciones, neto). Nadie cambia su forma de pensar la nómina: deja de copiar y pegar.
2. **Pre-cargar, no inventar.** Lo que la plataforma ya sabe llega solo (días trabajados, destajo medido, permisos, incapacidades, préstamos). Lo demás se agrega a mano con trazabilidad. Admin revisa y aprueba cada colilla.
3. **Nada se edita después de cerrar.** Un periodo cerrado es inmodificable; un error se corrige con un ajuste en el siguiente periodo (igual que los puntos).
4. **El total es una suma en la base**, no una fórmula: siempre cuadra.
5. **Paralelo antes de reemplazar.** 2–3 periodos liquidados en ambos lados, comparando el neto persona por persona.

## 2. Periodos (catorcenas)

- 14 días de **lunes a domingo**. Se generan desde una fecha ancla (`parametros.nomina_ancla`, un lunes; propuesta: el lunes siguiente al último periodo del Excel). Nunca se solapan.
- Estados del periodo: `abierto` (se liquida y se puede recalcular) → `en_revision` (todas las colillas aprobadas, listo para cerrar) → `cerrado` (inmodificable; se generan colillas y archivos) → `pagado` (admin confirma las transferencias).
- Estados de cada liquidación (colilla): `borrador` → `aprobada` (admin la revisó; ya no se recalcula sola) → `cerrada` (con el periodo). Desaprobar vuelve a borrador.

## 3. Cálculo de una colilla

Cada colilla = líneas de **devengo** y **deducción**. Cada línea tiene `concepto`, `obra` (opcional), `actividad`/`detalle`, `unidad`, `cantidad`, `valor_unitario`, `total` y `origen`:
- `auto`: la genera el cálculo desde los datos (se regenera al recalcular un borrador).
- `manual`: la agrega admin (nunca la toca el recálculo).

### Devengos automáticos

| Concepto | Quién | Cálculo | Fuente |
|---|---|---|---|
| **Básico (días)** | Por día y mixto | Una línea por obra: días con jornada en el periodo × tarifa diaria vigente ese día | Marcaciones válidas (entrada) del periodo; `tarifas` |
| **Dominical / festivo trabajado** | Por día y mixto | Días opcionales trabajados × tarifa dominical o festivo de la persona; si está vacía, tarifa diaria × (1 + recargo legal vigente) | `tarifas`, `parametros_nomina` (recargo por fecha) |
| **Horas extra** | Por día y mixto | Propuesta: no automáticas. Se sugieren (salida marcada después de la hora de salida + 30 min de tolerancia) y admin las confirma como línea | Marcaciones; `tarifas.hora_extra` o recargo legal |
| **Auxilio de transporte** | Contrato obra o labor, por día y mixto | Días trabajados × auxilio diario de la persona (o el legal vigente ÷ 30) | `tarifas`, `parametros_nomina` |
| **Destajo** | Destajo y mixto | Una línea por avance medido en el periodo: cantidad medida × % de participación × valor unitario guardado al medir | `avances` (`medido` / `con_diferencia`, fecha dentro del periodo) + `avance_participantes` |
| **Bono por canje de puntos** | Quien canjeó | Valor del canje con la escala | F4c (`canjes` aprobados) |
| **Liquidación de puntos al retiro** | Retirado en el periodo | `valor_pesos` del movimiento `liquidacion_retiro` | `puntos_movimientos` |
| **Devolución de retenido** | A quien se le devuelve | Monto que admin decide devolver (fin de obra o fin de año) | `retenidos_movimientos` |

Notas:
- **Permisos remunerados e incapacidades**: un permiso aprobado `remunerado` genera línea "Permiso remunerado" (días × tarifa). Las incapacidades **no** generan pago en la plataforma (las paga la EPS/ARL según el caso; el reconocimiento de los primeros días va con el contador). *Pregunta abierta.*
- **Día con entrada y sin salida**: propuesta: se paga el día (hubo trabajo) y queda marcado en la colilla para revisar.
- **Marcaciones en revisión**: el día no se paga hasta que admin las apruebe (igual que los puntos). La colilla avisa cuántas hay pendientes.
- **Avances sin medir**: no se pagan; la liquidación avisa cuántos avances del periodo siguen sin medir. Al cerrar, los avances pagados pasan a `liquidado` y no vuelven a entrar.

### Deducciones automáticas

| Concepto | Cálculo | Fuente |
|---|---|---|
| **Seguridad social** | Monto fijo por persona por periodo (parámetro anual, editable por persona para casos como "2 personas") | `deducciones_recurrentes` |
| **Retenido 5%** | 5% (parámetro) de las líneas de destajo, por obra | Se acumula en `retenidos_movimientos` (retención) |
| **Préstamos / adelantos** | Cuota del periodo (por defecto el saldo completo: se cobran en la nómina siguiente) | `prestamos` + `prestamo_abonos` |
| **Arriendo** | Igual que un préstamo con cuotas fijas (es una cuenta por cobrar con saldo) | `prestamos` con `tipo = arriendo` |
| **Caspete** | Lista que envía la tienda: admin la carga por periodo (empleado + monto) | `caspete_cargos` |
| **Otros** | Líneas manuales (aseo, reproceso, pago aparte…) | `manual` |

Regla de seguridad: **el neto no puede quedar negativo.** Si las deducciones superan el devengo, las de préstamo/arriendo se reducen hasta cuadrar en cero y el saldo pendiente queda para el siguiente periodo (como hoy: "no se le descontó"). La colilla lo dice.

### Cuadrillas
Cada participante de un avance cobra su parte en su propia colilla y cuenta (decidido). La seguridad social "x 2 personas" desaparece: cada uno tiene la suya.

## 4. Modelo de datos (nuevas tablas)

| Tabla | Campos principales | Notas |
|---|---|---|
| `parametros_nomina` | `vigente_desde`, `smmlv`, `auxilio_transporte_mes`, `seguridad_social_periodo`, `recargo_dominical`, `recargo_festivo`, `recargo_extra_diurna`, `porcentaje_retenido` | Por vigencia (la ley cambia por etapas). Valores con el contador |
| `nomina_periodos` | `inicio`, `fin`, `estado`, `cerrado_por/en`, `pagado_en`, totales cacheados | Único por `inicio`; `fin = inicio + 13` |
| `nomina_liquidaciones` | `periodo_id`, `empleado_id`, `tipo_pago` y `tipo_contrato` del momento, `cuenta` (snapshot enmascarado), `devengado`, `deducciones`, `neto`, `estado`, `avisos` (jsonb), `aprobada_por/en` | Única por (periodo, empleado) |
| `nomina_lineas` | `liquidacion_id`, `clase` (`devengo`/`deduccion`), `concepto`, `proyecto_id`, `detalle`, `unidad`, `cantidad`, `valor_unitario`, `total`, `origen` (`auto`/`manual`), `referencia` (avance, préstamo, caspete…), `creado_por` | Total = cantidad × valor (redondeo al peso) |
| `nomina_conceptos` | `codigo`, `nombre`, `clase`, `orden` | Catálogo: basico, dominical, festivo, hora_extra, auxilio_transporte, destajo, permiso_remunerado, bono_puntos, liquidacion_puntos, devolucion_retenido, seguridad_social, retenido, prestamo, arriendo, caspete, otro |
| `deducciones_recurrentes` | `empleado_id`, `concepto`, `monto`, `desde`, `hasta` | Seguridad social y similares |
| `prestamos` | `empleado_id`, `tipo` (`adelanto`/`prestamo`/`arriendo`), `monto`, `cuota`, `motivo`, `estado`, `fecha`, `creado_por`, `solicitud` (de Somos, opcional) | Saldo = monto − suma de abonos |
| `prestamo_abonos` | `prestamo_id`, `liquidacion_id` (o manual), `monto`, `fecha` | Los crea el cierre del periodo |
| `caspete_cargos` | `periodo_id`, `empleado_id`, `monto`, `detalle`, `cargado_por` | Carga por lista o CSV |
| `retenidos_movimientos` | `empleado_id`, `proyecto_id`, `periodo_id`, `tipo` (`retencion`/`devolucion`), `monto` | Saldo retenido por empleado y obra = suma |

Cambios a tablas existentes: `avances.liquidacion_id` (al cerrar → estado `liquidado`); `tarifas` ya tiene diaria, hora extra, dominical, festivo y auxilio diario.

Funciones SQL (atómicas e idempotentes): `abrir_periodo`, `guardar_calculo(liquidacion, lineas_auto)` (reemplaza solo las líneas `auto` de un borrador), `aprobar_liquidacion`, `cerrar_periodo` (bloquea, crea abonos, retenciones, marca avances liquidados y recalcula totales), `marcar_pagado`.

## 5. Pantallas (admin)

| Pantalla | Qué hace |
|---|---|
| **Nómina → Periodos** | Lista con estado, personas, total y diferencia con el anterior. "Abrir siguiente periodo" |
| **Liquidación del periodo** | Tabla de todos: tipo de pago, días, destajo, devengado, deducciones, neto, avisos, estado. Filtro por obra y por tipo. Total que siempre cuadra. "Recalcular borradores", "Aprobar todas sin avisos", "Cerrar periodo" |
| **Colilla** | La estructura de hoy, editable en borrador: líneas automáticas (con su origen) y manuales; avisos (marcaciones en revisión, avances sin medir, saldo de préstamo pendiente); vista previa del PDF; aprobar |
| **Préstamos y arriendos** | Cada uno con cuotas, abonos por periodo y saldo; crear, ajustar cuota, condonar con motivo |
| **Caspete** | Cargar la lista del periodo (pegar o CSV) y ver lo cargado |
| **Retenidos** | Saldo por empleado y obra; registrar devolución (entra como devengo en el periodo abierto) |
| **Pagos** | Al cerrar: archivo Bancolombia, lista Nequi, efectivo/otros; marcar pagado |
| **Costos por obra** | Mano de obra por proyecto y periodo (día vs destajo), tendencia y comparación con el avance medido |
| **Parámetros de nómina** | SMMLV, auxilio, seguridad social, recargos y % de retenido por vigencia |
| **Paralelo** | Por periodo: neto de la plataforma vs neto del Excel por persona (admin pega el "Resumen Nomina" o lo digita) y diferencias |

En **Somos** (V2d): colillas de cada periodo cerrado en PDF, saldo de préstamos y de retenido; solicitar adelanto (lo aprueba admin y queda como préstamo).

## 6. Seguridad y privacidad
- Solo admin ve y edita nómina; el empleado solo sus colillas cerradas.
- Las colillas y archivos de pago viven en el bucket privado `documentos` (`nomina/<periodo>/…`), con URL firmada al abrir.
- Los archivos de pago contienen números de cuenta: se generan al momento, no se guardan en el repo ni en logs.
- Auditoría de cada aprobación, línea manual, cierre y marca de pago.
- Repo público: sin datos reales en docs, tests ni seeds.

## 7. Entregas

### V2a — Periodos y liquidación (el núcleo)
- Tablas de periodos, liquidaciones, líneas, conceptos, parámetros y deducciones recurrentes.
- Motor puro `src/lib/nomina/` (días por obra y tarifa vigente, dominical/festivo con recargo, auxilio, destajo por participante, retenido, seguridad social, tope de neto ≥ 0) con tests exhaustivos de casos del Excel (por día, destajo, mixto, cuadrilla, festivo, tarifa que cambia a mitad de periodo).
- Pantallas Periodos, Liquidación y Colilla (borrador, líneas manuales, aprobar). Recalcular conserva lo manual.
- Pantalla Paralelo (comparar con el neto del Excel).
- **Listo cuando:** un periodo real se liquida en la plataforma y los netos cuadran con el Excel persona por persona (o cada diferencia tiene explicación).

### V2b — Préstamos, arriendos, caspete y retenidos
- `prestamos` (adelanto, préstamo, arriendo) con cuotas y abonos; caspete por periodo; retenidos con devolución.
- Las deducciones entran solas a la colilla; tope de neto ≥ 0 con saldo pendiente.
- Importación inicial de saldos desde el Excel (lectura; admin confirma cada saldo).
- Solicitud de adelanto desde Somos (completa la F4c en su parte de adelantos).

### V2c — Cierre y salidas
- Cerrar periodo (inmodificable, abonos, retenciones, avances liquidados), colillas PDF con el formato actual (Aca-vamos S.A.S.), archivo Bancolombia, lista Nequi, marcar pagado.
- Costos por obra.

### V2d — Somos y puntos
- Colillas y saldos en Somos.
- Canjes de puntos (F4c) como devengo en la catorcena siguiente; liquidación de puntos al retiro en la última nómina.

## 8. Decisiones propuestas (a confirmar con Arkava)
1. Periodo ancla: el lunes siguiente al último periodo liquidado en el Excel.
2. Un día con entrada y sin salida se paga y queda marcado.
3. Horas extra: sugeridas por la salida marcada (+30 min de tolerancia), confirmadas por admin.
4. Dominical/festivo: si la persona no tiene tarifa propia, recargo legal vigente sobre la tarifa diaria.
5. Seguridad social: monto fijo por periodo (parámetro), por persona.
6. Retenido 5% sobre todo el destajo, por obra; devolución manual (fin de obra o fin de año).
7. Neto nunca negativo; lo no descontado queda como saldo.
8. Incapacidades: no generan pago en la plataforma (se gestionan con el contador).

## 9. Preguntas para Arkava (bloquean partes concretas)
| # | Pregunta | Bloquea |
|---|---|---|
| N1 | ¿Desde qué periodo arrancamos en paralelo? (fecha del lunes) | V2a |
| N2 | Horas extra: ¿quién las autoriza y cómo se cuentan hoy? | V2a |
| N3 | Dominical y festivo: ¿cada persona tiene tarifa propia o se aplica el recargo legal? (validar % vigentes con el contador) | V2a |
| N4 | Seguridad social: ¿monto exacto por catorcena y si cambia por persona? | V2a |
| N5 | "Día de falta sin justa causa": ¿además de no pagar el día, se descuenta algo más? | V2a |
| N6 | Permisos remunerados e incapacidades: ¿qué se paga y quién lo reconoce? | V2a |
| N7 | Formatos de pago: plantilla del archivo de Bancolombia y de la lista de Nequi (pregunta #7) | V2c |
| N8 | Préstamos en cuotas como excepción y arriendos: ¿cuota fija? (pregunta #8) | V2b |
| N9 | Formato de colilla: ¿se mantiene el actual (PARA COLILLAS) con firma del trabajador? | V2c |
| N10 | Adelantos desde Somos: monto máximo y cada cuánto | V2b |
