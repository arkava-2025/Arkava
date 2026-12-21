# Encargado

> **Estado:** en definición. Aún no existe código. Ver [VISION-2027](../VISION-2027.md).

Módulo para el encargado de obra / proyecto.

## 1. Propósito
Portal de obra. URL: `obra.arkava.com.co` (redirección desde `www.arkava.com.co/encargado`). Corre en **un dispositivo fijo por obra** que maneja el encargado, que llega temprano.

## 2. Usuarios y permisos
- **La tablet** se empareja una vez con un código que genera admin (ver [`acceso.md`](../plataforma/acceso.md)).
- **Cualquier empleado asignado** a la obra marca con su tarjeta + PIN + foto.
- **El encargado** (una persona por obra, porta la tablet) digita su PIN para reportar avances y novedades. No ve precios.

## 3. Funcionalidades (borrador V1)
- Marcación de **entrada y salida** con **PIN de 4 dígitos (últimos 4 de la cédula) + foto automática**: la tablet muestra las tarjetas del equipo asignado a la obra, el empleado toca la suya, digita el PIN y queda la foto como evidencia.
- Entrada a las 7:00. Hasta 7:10 suma puntos, 7:20–7:30 resta, después de 7:30 genera llamado de atención (reglas en [VISION-2027](../VISION-2027.md)).
- Reportar novedades del proyecto o del equipo.
- **Modo encargado:** botón en la tablet que pide PIN y **solo acepta el PIN del encargado designado de esa obra** (el mismo PIN personal con el que marca; el de otro empleado no abre el modo). Se cierra tras 10 minutos sin uso. Requiere conexión.
- Reportar avance por actividad (ej. "pintados 40 m²"), quiénes lo hicieron (cuadrilla) y fotos. Queda firmado por el encargado y **no se puede editar** después. No ve precios.
- Admin mide en obra y compara: si lo reportado no coincide exactamente con lo medido, el avance queda "con diferencia"; si reportó de más, se propone un llamado de atención. Se paga sobre lo medido. Detalle en [`modelo-datos.md`](../plataforma/modelo-datos.md#avances).
- Sin internet: la marcación se guarda con tarjeta, hora y foto (sin validar PIN en la tablet) y queda para revisión. El modo encargado necesita conexión.
- **V1.5:** reconocimiento facial tras un piloto en silencio; el PIN queda de respaldo.

### Cómo se marca (F2a, construido)
1. La tablet muestra las tarjetas del equipo asignado **hoy** a su obra (encargado primero), con el estado del día ("Sin marcar", "Entró 6:58", "Salió 4:35").
2. El empleado toca su tarjeta: se abre la cámara frontal y un teclado grande.
3. Digita su PIN; al 4.º dígito se toma la foto y se registra. La primera marcación del día es la entrada y la segunda la salida.
4. Pantalla de confirmación: "Entrada 6:58 · A tiempo" (o "A tiempo, sin puntos", "Tarde", "Tarde: habrá llamado de atención").
5. **Sin internet:** tarjeta → "Tomar foto y marcar", sin PIN. Queda guardada en la tablet y se envía sola al volver la red, en revisión.
6. **Empleado de otra obra** (no asignado aquí hoy): botón "¿No apareces? Soy de otra obra" → busca su nombre → PIN + foto. La marcación queda en revisión para admin ("No asignado a esta obra"). Después de marcar, su tarjeta aparece en esta tablet el resto del día para la salida.
7. La tablet se puede instalar como app ("Agregar a pantalla de inicio") y abre aunque no haya internet.

### Modo encargado (F2b, construido)
- Botón "Modo encargado" en la tablet → PIN del encargado vigente de la obra (mismo bloqueo que la marcación y Somos). Requiere internet. Sesión de 10 minutos que se renueva con cada reporte y se cierra sola sin uso.
- **Avance**: actividad (sin precio), cantidad en su unidad, fecha (hoy o hasta 2 días atrás), cuadrilla (preseleccionados quienes marcaron entrada), nota y hasta 3 fotos. Reparto en partes iguales.
- **Novedad**: incidente, equipo, material, ausencia u otro; persona opcional; descripción y fotos.
- **Hoy**: lo reportado, sin editar.

## 4. Cómo está construido
Datos en Supabase (ver [VISION-2027](../VISION-2027.md#stack)). Fotos en bucket privado.

## 5. Relación con otros módulos
_Qué datos comparte con la web, admin, colaboradores y encargado._

## 6. Pendientes y decisiones abiertas
-
