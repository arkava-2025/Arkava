# Puntos y canjes

> Actualizado 2026-12-07. **La escala de valor (sección 2), el tope, el reinicio al canjear y el pago al retiro están decididos.** Catálogo de premios y reglas extra siguen como propuesta.

## 1. Cuántos puntos se pueden ganar (2027, solo puntualidad)

+10 por día de lunes a sábado; domingo opcional.

| Periodo | Días lun–sáb | Máximo | Sin festivos | Con domingos | Realista (90%) |
|---|---|---|---|---|---|
| Catorcena | 12 | 120 | — | 140 | ~110 |
| Mes (promedio) | ~26 | ~260 | ~245 | ~305 | ~235 |
| **3 meses** (ene–mar) | 77 | **770** | 720 | 900 | ~690 |
| 6 meses (ene–jun) | 155 | 1.550 | 1.460 | 1.810 | ~1.400 |
| Año | 313 | 3.130 | 2.950 | 3.650 | ~2.650 |

Por trimestre 2027 (máximo lun–sáb / sin festivos): T1 770 / 720 · T2 780 / 740 · T3 790 / 750 · T4 790 / 740.

## 2. Valor del punto — escala por tramos (decidido)

Cada rango de puntos se paga a su propio precio:

| Rango de puntos | Precio por punto | Valor máximo del rango | Acumulado |
|---|---|---|---|
| 1 – 800 | $150 | $120.000 | $120.000 |
| 801 – 1.600 | $300 | $240.000 | $360.000 |
| 1.601 – 2.400 | $500 | $400.000 | **$760.000** |

Reglas:
- **Tope de 2.400 puntos.** Con el saldo en 2.400, los puntos nuevos no suman hasta que se canjee. Máximo por canje: **$760.000**.
- **Al canjear, el saldo vuelve a cero** y la escala empieza de nuevo en $150.
- **Retiro:** al retirarse, se le pagan sus puntos con esta escala en la última nómina.
- **Vencimiento:** lo que no se canjee vence el 31 de diciembre.

Ejemplos:

| Puntos al canjear | Cálculo | Recibe |
|---|---|---|
| 500 | 500 × $150 | $75.000 |
| 800 | 800 × $150 | $120.000 |
| 1.200 | $120.000 + 400 × $300 | $240.000 |
| 1.600 | $120.000 + $240.000 | $360.000 |
| 2.000 | $360.000 + 400 × $500 | $560.000 |
| 2.400 (tope) | $360.000 + $400.000 | $760.000 |

## 3. Cuándo se canjea: cortes 3 · 6 · 12

Tres cortes al año, cada uno con una ventana de 2 semanas para solicitar. El bono en dinero se paga en la catorcena siguiente.

| Corte | Fecha | ≈ Puntos de un empleado puntual |
|---|---|---|
| 3 meses | 31 de marzo | ~650 – 770 (tramo $150) |
| 6 meses | 30 de junio | ~1.300 – 1.550 (llega al tramo $300) |
| 12 meses | Diciembre | Tope 2.400 (llega al tramo $500) |

Se puede canjear en cualquier corte, total o parcial; esperar vale más porque los puntos llegan a tramos de mayor precio.

### Ejemplo: empleado con 90% de puntualidad

Acumula ~650 puntos ene–mar, ~665 abr–jun y ~1.340 jul–dic.

| Estrategia | Cálculo | Recibe en el año |
|---|---|---|
| Canjea en los 3 cortes (650 / 665 / 1.340) | $97.500 + $99.750 + $282.000 | $479.250 |
| Canjea en junio y diciembre (1.315 / 1.340) | $274.500 + $282.000 | $556.500 |
| **Espera al año** (llega al tope 2.400) | $760.000 | **$760.000** |

Esperar el año da **~59% más** que canjear cada trimestre.

### Costo para la empresa
- Máximo por empleado al año: **$760.000** (con un solo canje en diciembre).
- Peor caso, 37 empleados al tope: **~$28,1 M al año** (~2,3% de la nómina anual, que ronda $1.200 M).
- El panel admin muestra el **pasivo de puntos**: lo que costaría si todos canjearan hoy, calculado con la escala.

### Lo que ve el empleado en Somos Arkava
- Saldo actual y **cuánto vale hoy** con la escala.
- Barra con los tramos 800 / 1.600 / 2.400 y en cuál está; aviso cuando llega al tope.
- Cuánto valdría en el próximo corte si sigue puntual, y cuenta regresiva.

## 4. Catálogo por niveles

Tres niveles alineados con el ritmo de acumulación, para que siempre haya una meta cercana.

| Nivel | Puntos | Se alcanza en | Ejemplos |
|---|---|---|---|
| **Bronce** | 300 – 800 | 1–3 meses | Almuerzo, recarga de celular, bono de mercado pequeño, guantes / gafas / botas de dotación premium |
| **Plata** | 801 – 1.600 | 3–6 meses | Bono en dinero, bono de mercado, herramienta manual de calidad |
| **Oro** | 1.601 – 2.400 | 6–12 meses (corte de diciembre) | Bono en dinero grande, herramienta eléctrica, electrodoméstico |

- **Bono en dinero** siempre disponible, calculado con la escala de la sección 2.
- El costo en puntos de un premio físico debe ser coherente con la escala (un premio de 1.200 puntos debería costar a la empresa ~$240.000).
- Cada premio: foto, descripción, costo en puntos, stock y límite por persona (se configuran en admin).
- Premios no monetarios suelen motivar más por el mismo costo: conviene mezclar.

## 5. Cómo se canjea

```
Empleado (Somos Arkava)                    Admin
1. Ve su saldo, el catálogo y cuánto
   le falta para cada premio
2. Solicita el canje ───────────────▶ 3. Puntos quedan reservados
                                     4. Aprueba o rechaza (si rechaza, vuelven)
                                     5. Entrega:
                                        - bono en dinero → línea en la nómina siguiente
                                        - premio → se marca entregado
6. Ve el estado de su canje ◀──────────
```

Reglas:
- Solo se canjea con saldo suficiente; no hay saldo negativo por canjes.
- Solo se solicita dentro de la ventana de cada corte (marzo, junio, diciembre).
- Un canje en dinero se paga en la **catorcena siguiente**, junto con la nómina.
- **Antes del 31 de diciembre**: avisos en noviembre y diciembre ("te vencen X puntos"). El corte anual es la **temporada de canje navideña**, con el catálogo Oro.

**Construido (V2d, 2026-12-16):** solo el bono en dinero, por **todo el saldo** (el saldo vuelve a cero, según lo decidido; el canje parcial de la sección 3 queda descartado mientras no se pida). Las ventanas, el canje en el tope y un mínimo opcional se configuran en admin → Puntos y están apagados hasta confirmar las fechas. El bono entra solo en la siguiente nómina.

## 6. Para que motive (opcional, cada uno es una regla configurable)

| Idea | Cómo funciona | Efecto en presupuesto |
|---|---|---|
| Barra de progreso | "Te faltan 120 puntos para el bono de mercado" | Ninguno |
| Racha | Días seguidos a tiempo, visible en el portal. **Construida (2026-12-20):** tarjeta en Somos con récord, hitos de 5 a 100 días y celebración en cada hito | Ninguno |
| Bono de racha | 4 semanas perfectas = +20 puntos | Sube el máximo |
| Puntual del mes | Reconocimiento público a los mejores (nunca mostrar a los peores) | Ninguno o un premio |
| Bono manual | Admin da puntos por buen trabajo, con motivo | Controlado por admin |

## 7. Pendientes

- Catálogo inicial de premios (Bronce / Plata / Oro).
- Validar con el contador el tratamiento de los **bonos en dinero** (pago no constitutivo de salario).
- Confirmar si se activan reglas extra (racha, puntual del mes) o solo puntualidad.
