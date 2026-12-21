# Admin

> **Estado:** en definición. Aún no existe código. Ver [VISION-2027](../VISION-2027.md).

Panel interno de Arkava.

## 1. Propósito
Panel de aprobaciones, validaciones y gestión. URL: `admin.arkava.com.co`.

## 2. Usuarios y permisos
Un solo rol `admin`: todos los administradores ven toda la información (incluidos salarios). Entran con correo + contraseña ([`acceso.md`](../plataforma/acceso.md)).

## 3. Funcionalidades (borrador V1)
- **Empleados** (hecho en F1a): lista con búsqueda por nombre o cédula y filtros; alta; ficha con datos personales, tipo de pago (día / destajo / mixto), tarifas con historial (diaria y recargos opcionales: vacíos = por ley), contrato (obra o labor / prestación de servicios), cuenta de pago, PIN (siempre los últimos 4 de la cédula; no se genera), horarios especiales y retiro / reactivación. Todo cambio sensible queda en `auditoria`. Obra: se puede elegir al crearlo (opcional) y en la ficha se asigna, se mueve a otra obra (cierra la anterior el día previo), se termina o se cancela una programada (decidido 2026-12-20).
- **Obras** (hecho en F1b): lista con encargado y equipo de hoy; alta con código automático; ficha con equipo (asignar, terminar, historial; una obra por día y un encargado por obra), actividades con meta y valor unitario propio, horario y cortes de puntualidad.
- **Tablets** (F2c): crear con código de emparejamiento (se muestra una vez), re-emparejar, cambiar de obra y desactivar.
- **Asistencia** (F2c): por fecha, jornadas por obra con fotos (URL firmada de 5 min), aprobar o rechazar las marcaciones en revisión (hechas sin internet o en una obra donde el empleado no estaba asignado), asignados sin marcar con su obra.
- **Avances** (F2c): medir (tolerancia exacta) o rechazar; lo que se pagaría sobre lo medido; precisión por encargado.
- **Novedades** (F2c): resolver o descartar con resolución.
- **Catálogo de actividades** y **festivos** (generados con las reglas de Colombia, corregibles a mano).
- Marcaciones diarias de entrada y salida: quién, en qué obra, a qué hora, horas trabajadas.
- Revisión de novedades: ausencias, tardanzas, marcaciones offline o dudosas (con la foto de la marcación).
- Desbloquear el PIN de un empleado (el PIN no cambia: son los últimos 4 de la cédula).
- Emparejar y desactivar tablets; designar el encargado de cada obra.
- Permisos de salida temprana y **horarios especiales** en el perfil del empleado (no restan puntos).
- Valor unitario de cada actividad **por proyecto** (destajo).
- Alertas configurables (ej. "5 llegadas tarde este mes").
- **Llamados de atención / memorandos**: el sistema los propone por llegada después de las 7:30 o salida sin marcar; admin los revisa, emite (PDF) y registra la firma.
- Tabla de puntos: reglas de acumulación y resta, saldos, ajustes manuales con justificación, vencimiento anual.
- **Medición de avances** (destajo): admin mide en obra **todos** los avances antes de pagar y registra su cantidad aparte de la del encargado. Diferencia exacta → "con diferencia"; reportó de más → alerta + llamado de atención propuesto. Se paga sobre lo medido.
- **Precisión por encargado:** avances reportados, coincidencias, diferencia promedio, veces que reportó de más.
- Carga de la lista del caspete por periodo.
- Catálogo de premios y beneficios (fotos, costo, stock) y aprobación de canjes.
- Aprobación de permisos, préstamos e incapacidades.
- Nómina (V2) — análisis del proceso actual y propuesta en [`nomina.md`](nomina.md).

## 4. Cómo está construido
Datos en Supabase (ver [VISION-2027](../VISION-2027.md#stack)).

## 5. Relación con otros módulos
_Qué datos comparte con la web, admin, colaboradores y encargado._

## 6. Pendientes y decisiones abiertas
-
