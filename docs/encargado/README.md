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
- Marcación de **entrada y salida** con **PIN personal de 4 dígitos + foto automática**: la tablet muestra las tarjetas del equipo asignado a la obra, el empleado toca la suya, digita el PIN y queda la foto como evidencia.
- Entrada a las 7:00. Hasta 7:10 suma puntos, 7:20–7:30 resta, después de 7:30 genera llamado de atención (reglas en [VISION-2027](../VISION-2027.md)).
- Reportar novedades del proyecto o del equipo.
- Reportar avance por actividad (ej. "pintados 40 m²") y quiénes lo hicieron (cuadrilla). Admin pone el valor y lo valida.
- Sin internet: la marcación se guarda con tarjeta, hora y foto (sin validar PIN en la tablet) y queda para revisión. El modo encargado necesita conexión.
- **V1.5:** reconocimiento facial tras un piloto en silencio; el PIN queda de respaldo.

## 4. Cómo está construido
Datos en Supabase (ver [VISION-2027](../VISION-2027.md#stack)). Fotos en bucket privado.

## 5. Relación con otros módulos
_Qué datos comparte con la web, admin, colaboradores y encargado._

## 6. Pendientes y decisiones abiertas
-
