# Nómina — de Excel a la plataforma

> Borrador v1 — 2026-12-07. Análisis del proceso actual y propuesta para el portal admin.
>
> **Diseño detallado (2026-12-14):** [`../superpowers/plans/2026-12-14-plataforma-v2-nomina.md`](../superpowers/plans/2026-12-14-plataforma-v2-nomina.md): cálculo por concepto, modelo de datos, pantallas, entregas V2a–V2d y preguntas N1–N10.
>
> **Regla:** la hoja de nómina actual en Google Drive ("2026") es **solo lectura**. Se analiza, nunca se modifica. Este documento no contiene nombres, cédulas ni cuentas: solo estructura y cifras agregadas.

## 1. Cómo se hace hoy (Google Sheets)

### Estructura del archivo
- **Una pestaña por periodo de 14 días, de lunes a domingo** (ej. "DEL 16 AL 29 DE NOVIEMBRE"). No son quincenas de calendario.
- Dentro de cada pestaña, **una colilla por trabajador**, organizadas en cuadrícula (6 por fila de bloques).
- **Resumen Nomina**: lista de netos a pagar + tipo de cuenta (Bancolombia ahorros, Nequi) para hacer las transferencias.
- **PARA COLILLAS**: plantilla de desprendible con los datos de la empresa (razón social **Aca-vamos S.A.S.**, nombre comercial Arkava).
- Una celda arriba suma los netos de todas las colillas con una fórmula escrita a mano celda por celda.

### Una colilla
| Parte | Contenido |
|---|---|
| Encabezado | Trabajador, cuenta (banco o Nequi, a veces de un tercero), cédula, cargo (casi siempre vacío) |
| Devengos | Filas con **obra · actividad · unidad · medición · valor unitario · total** |
| Deducciones | Seguridad social, préstamos, caspete, arriendo, retenido 5%, otros descuentos libres |
| Cierre | Neto devengado / "A pagar" y firma del trabajador |

### Formas de pago (periodo 16–29 nov 2026, 37 personas)
| Tipo | Personas | Cómo se calcula |
|---|---|---|
| Por día | 15 | Básico = días × tarifa diaria (entre ~$62.000 y ~$110.000 según la persona) + auxilio de transporte por día + recargos |
| Por destajo | 15 | Suma de actividades medidas: m², ml, unidades o global × valor unitario (ej. placa 66 m² × $5.000) |
| Mixto | 6 | Básico de algunos días + actividades a destajo |

Unidades usadas: `DIA`, `HR`, `M2`, `ML`, `UND`, `GL`.

### Conceptos de devengo encontrados
- Básico (días), auxilio de transporte (por día)
- Horas extra, sábado extra, dominical, domingo, lunes festivo — con **tarifas distintas por persona** (ej. hora extra a $10.000, $13.000 o $15.000)
- Actividades a destajo (texto libre: "Masilla apto 901", "Placa piso 7", "Jacuzzis"...)
- Anticipos sobre trabajos ("Anticipo fachada N°3")

### Conceptos de deducción encontrados (todas las quincenas)
| Concepto | Frecuencia | Observación |
|---|---|---|
| Seguridad social | Muy alta | Monto fijo por persona; a veces "x 2 personas" |
| Préstamo | Muy alta | **Saldo llevado en el texto**: "PRESTAMO 800 RESTA 600", "debe un préstamo de 150 que no se le descontó" |
| Caspete | Alta | Por confirmar qué es exactamente |
| Retenido mano de obra 5% | Alta | Sobre destajo; por confirmar cuándo se devuelve |
| Arriendo | Media | Con saldo en texto ("ARRENDO RESTA...") |
| Día de falta sin justa causa | Baja | Descuento por ausencia |
| Adelanto, aseo, descuento por reproceso, pago en efectivo o Nequi aparte | Baja | Texto libre |

### Cuadrillas
Algunas colillas son de **dos personas que trabajan juntas**: el total se divide ("ESTE VALOR DIVIDIDO DOS", "seguridad social 2 personas") y a veces se paga a una sola cuenta.

### Evolución 2026
| Periodo | Personas | Neto total |
|---|---|---|
| Feb – Abr | 8 | — (fórmula rota) |
| Abr – Ago | 5 → 17 | — (fórmula rota) |
| 10–23 ago | 16 | $20,5 M |
| 7–20 sep | 28 | $46,7 M |
| 5–18 oct | 29 | $48,5 M |
| 2–15 nov | 33 | $47,4 M |
| 16–29 nov | 37 | $45,9 M |

La empresa duplicó su equipo en 4 meses: el Excel ya está al límite.

## 2. Problemas del proceso actual

1. **Totales frágiles**: la suma general se arma celda por celda; si se agrega una colilla y no se incluye, se pierde. Febrero–agosto tienen el total roto (`#REF!`, `#ERROR!`).
2. **Saldos de préstamos y arriendos en texto libre**: no hay forma confiable de saber cuánto debe cada persona.
3. **Datos inconsistentes**: la misma obra escrita de varias formas ("CAMBULOS" / "CAMUBULOS"); actividades sin catálogo.
4. **Copiar y pegar cada periodo**: se duplica la pestaña anterior y se ajusta a mano.
5. **Sin trazabilidad**: no queda quién cambió qué valor ni por qué.
6. **Sin vista por obra**: no se sabe cuánto cuesta la mano de obra de cada proyecto sin sumar a mano.
7. **Datos bancarios y personales sueltos** en cada colilla, repetidos en cada periodo.
8. **Las mediciones de destajo no se cruzan con lo que realmente avanzó la obra.**

## 3. Cómo funcionaría en el portal admin

Principio: **respetar exactamente la forma de liquidar de hoy** (día, destajo, mixto, cuadrillas, deducciones) pero con datos estructurados, cálculos automáticos y trazabilidad. Nadie tiene que cambiar su forma de pensar la nómina; solo deja de copiar y pegar.

### Flujo de un periodo
```
1. Abrir periodo (lunes–domingo, 14 días) ──▶ se crea una liquidación borrador por cada empleado activo
2. Pre-carga automática
   - Días trabajados y recargos ◀── marcaciones del dispositivo de obra (jornadas)
   - Actividades a destajo     ◀── avances reportados por el encargado (con quién y cuánto)
   - Cuotas de préstamos       ◀── préstamos activos
   - Deducciones fijas         ◀── seguridad social, arriendo, caspete configurados por empleado
3. Revisión: admin ajusta, agrega líneas libres, aprueba cada colilla
4. Cierre del periodo: queda bloqueado (no se edita, solo se corrige con ajustes en el siguiente)
5. Salidas: colillas PDF, resumen para transferencias (Bancolombia / Nequi), costos por obra
```

### Pantallas
| Pantalla | Qué muestra |
|---|---|
| **Periodos** | Lista de periodos con estado (borrador / en revisión / cerrado / pagado), total y nº de personas, comparativo con el anterior |
| **Liquidación del periodo** | Tabla de todos los empleados: tipo de pago, devengado, deducciones, neto, estado. Filtros por obra. Total que **siempre cuadra** |
| **Colilla** | La misma estructura de hoy (obra · actividad · und · medición · V/U · total), editable mientras está en borrador; deducciones; neto. Vista previa del PDF |
| **Préstamos y saldos** | Cada préstamo con monto, cuotas, abonos por periodo y saldo; lo mismo para arriendos |
| **Tarifas** | Tarifa diaria, hora extra, dominical y festivo por empleado (con historial) |
| **Catálogo de actividades** | Actividad + unidad + valor unitario de referencia (por obra si cambia) |
| **Costos por obra** | Mano de obra por proyecto y periodo: día vs destajo, tendencia, comparación con el avance |

### Mejoras que trae
1. **El total siempre cuadra**: es una suma en la base de datos, no una fórmula manual.
2. **Préstamos con saldo real**: cada periodo descuenta la cuota y muestra lo que resta. Si no se descuenta, queda registrado y aparece en el siguiente.
3. **Obras y actividades de catálogo**: nada de "CAMUBULOS"; costos por obra automáticos.
4. **Destajo conectado con la obra**: el encargado reporta el avance (quién, qué, cuánto) y eso pre-llena la colilla. Admin valida en vez de digitar.
5. **Días conectados con la asistencia**: el básico sale de las jornadas marcadas; las faltas sin justa causa se proponen solas como descuento.
6. **Cuadrillas nativas**: un trabajo se asigna a varias personas con su porcentaje (50/50 o el que sea).
7. **Colillas PDF** generadas y, más adelante, visibles para cada empleado en Somos Arkava.
8. **Archivo para el banco**: resumen de transferencias agrupado por Bancolombia / Nequi / efectivo.
9. **Historial y auditoría**: quién cambió qué valor y cuándo; periodos cerrados inmodificables.
10. **Tablero**: costo de nómina por periodo, por obra y por tipo de pago; crecimiento del equipo.

### Transición sin romper nada
1. **Paralelo**: durante 2–3 periodos se liquida en la plataforma y en el Excel a la vez; se comparan los netos persona por persona.
2. **Importación inicial**: empleados, tarifas, cuentas y saldos de préstamos se cargan desde el último periodo (lectura del Excel, sin modificarlo).
3. **Corte**: cuando los netos cuadren, la plataforma pasa a ser la fuente oficial. El Excel queda como histórico.

## 4. Impacto en el modelo de datos

Ver [`../plataforma/modelo-datos.md`](../plataforma/modelo-datos.md). Cambios propuestos:

- `empleados`: `tipo_pago` (`dia`, `destajo`, `mixto`); datos bancarios en tabla aparte `cuentas_pago` (banco, tipo, número). Siempre a nombre del empleado.
- `parametros_nomina`: por año / vigencia — SMMLV, auxilio de transporte, monto de seguridad social, % de recargos legales, % retenido.
- `caspete_cargos`: periodo, empleado, monto (lista que envía la tienda).
- `retenidos_movimientos`: empleado, proyecto, periodo, tipo (`retencion`/`devolucion`), monto. Saldo retenido = suma.
- `tarifas`: por empleado y vigencia — diaria, hora extra, dominical, festivo, auxilio de transporte.
- `actividades`: agregar `valor_unitario_ref`; `proyecto_actividades` con valor por obra.
- `avances`: ya incluye `valor_unitario`, estado de validación y `avance_participantes` (aplicado en el modelo).
- Nuevas tablas de nómina:
  - `nomina_periodos` (inicio, fin, estado)
  - `nomina_liquidaciones` (periodo × empleado: devengado, deducciones, neto, estado)
  - `nomina_lineas` (liquidación, tipo `devengo`/`deduccion`, concepto, obra, actividad, unidad, cantidad, valor unitario, total, origen `asistencia`/`avance`/`prestamo`/`manual`)
  - `nomina_conceptos` (catálogo: básico, auxilio, hora extra, dominical, festivo, seguridad social, caspete, arriendo, retenido 5%...)
  - `deducciones_recurrentes` (empleado, concepto, monto, desde/hasta) — seguridad social, arriendo, caspete
- `prestamos`: agregar `prestamo_abonos` (periodo, monto) para el saldo real; mismo patrón para arriendos.

## 5. Definiciones de la administración (2026-12-07)

| Tema | Definición | Cómo se implementa |
|---|---|---|
| **Caspete** | Tienda en la obra que fía a los empleados. Antes de pagar envían la lista de deudores y se descuenta | Por periodo, admin carga la lista del caspete (empleado + monto) y se crea la línea de deducción. Más adelante: plantilla o carga de archivo |
| **Retenido 5%** | Aplica a quienes trabajan por contrato / destajo (por actividad). Se devuelve a la cuenta del empleado al terminar la obra o a fin de año | Deducción automática del 5% sobre las líneas de destajo. Cuenta de retenidos por empleado y obra (`retenidos_movimientos`: retención / devolución). La devolución entra como línea de devengo en la nómina o como pago aparte |
| **Seguridad social** | Monto fijo legal calculado sobre el salario mínimo | Parámetro anual (`parametros_nomina`: SMMLV y monto) aplicado como deducción recurrente |
| **Recargos** | Por ley | Calculados por el sistema según los porcentajes legales vigentes (parametrizables por fecha, porque la ley los ajusta por etapas). Validar tabla con el contador |
| **Destajo** | Lo mide el encargado y se valida antes de pagar | `avances` con estado `reportado` → `validado` por admin → `liquidado` al cerrar la nómina |
| **Cuentas** | Siempre a la cuenta del propio empleado, nunca a terceros | Una cuenta de pago por empleado. En cuadrillas, cada uno cobra su parte |
| **Tipos de vinculación** | Contrato laboral por **obra o labor** y **prestación de servicios** | El tipo de contrato define los conceptos: obra o labor lleva prestaciones sociales (prima, cesantías, intereses, vacaciones) y auxilio de transporte; prestación de servicios no |
| **Pago** | Bancolombia (archivo de pagos masivos) y **Nequi aparte** | Dos salidas: archivo Bancolombia y lista de pagos Nequi. Formatos pendientes |
| **Canje de puntos** | Bono en dinero por puntos, con la escala por tramos | Línea de devengo en la catorcena siguiente al canje; al retiro, los puntos se pagan en la última nómina |
| **Préstamos** | Adelantos **sin interés**, se cobran en la nómina siguiente | Descuento automático completo en el siguiente periodo; si no se descuenta, queda el saldo pendiente (`prestamo_abonos`) |
| **Prestaciones sociales** | Se llevan fuera (aparte del Excel) | Fuera del alcance de la plataforma por ahora; solo se guarda el tipo de contrato |

## 6. Préstamos, caspete y retenidos (V2b, 2026-12-16)

- **Préstamos, adelantos y arriendos**: cada uno es una cuenta con saldo. Sin cuota se cobra todo el saldo en la siguiente nómina (la regla de hoy); con cuota fija, esa cantidad por catorcena (respuesta pendiente N8: queda a criterio de admin por préstamo). Pagos aparte y condonaciones con motivo. El saldo ya no vive en el texto ("RESTA 600"): la colilla lo muestra en el detalle de la línea.
- **Neto nunca negativo**: primero se restan seguridad social, retenido, caspete, descuentos fijos y líneas manuales; los préstamos se descuentan del más antiguo al más nuevo hasta donde alcance y el resto queda de saldo ("no se le descontó").
- **Caspete**: admin pega la lista de la tienda por periodo.
- **Retenidos**: saldo por empleado y obra; la devolución se programa en un periodo abierto y entra como devengo (sin seguridad social).
- **Saldos iniciales**: se pegan desde el último periodo del Excel (lectura, sin modificarlo) y admin confirma cada uno.
- **Adelantos desde Somos**: apagados por defecto; admin define monto máximo y cuántos a la vez (N10).

## 7. Cierre y salidas (V2c, 2026-12-16)

- **Cerrar**: con todo aprobado; queda definitivo (sin reapertura) y guarda la cuenta de pago de ese momento. Los avances pagados pasan a liquidados.
- **Colillas PDF**: misma estructura de hoy (formato provisional hasta N9), una página por persona con firma del trabajador; la cuenta sale enmascarada.
- **Pagos**: CSV provisional para Bancolombia, lista de Nequi y lista de pagos a mano (otro banco o sin cuenta). Se generan al descargar y no se guardan (llevan números de cuenta). Falta la plantilla real del banco (N7).
- **Costos por obra**: mano de obra por obra y periodo (días y destajo).

## 8. Somos y puntos (V2d, 2026-12-16)

- **Canje de puntos**: el empleado canjea todo su saldo por un bono en dinero con la escala, desde Somos, dentro de una ventana o con el saldo en el tope. Admin lo aprueba en Solicitudes; entra solo en la siguiente colilla en borrador como "Bono por puntos" (no cobra seguridad social). Reglas en Puntos → "Canje por bono en dinero", apagadas hasta que Arkava confirme las fechas.
- **Liquidación al retiro**: el valor de los puntos liquidados entra solo en la siguiente nómina como "Liquidación de puntos", aunque la persona ya no haya trabajado en ese periodo.
- **Somos → Pagos**: colillas de periodos cerrados en PDF (solo las propias), préstamos y adelantos por descontar y retenido por obra.

Preguntas que quedan: ver [`../PREGUNTAS-ABIERTAS.md`](../PREGUNTAS-ABIERTAS.md).
