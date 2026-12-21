# Colaboradores

> **Estado:** F4a, F4b y V2d construidas: consultar puntos, jornadas, llamados y pagos (colillas PDF, préstamos, retenido); permisos, incapacidades y adelantos; canje de puntos por bono en dinero (apagado hasta confirmar las ventanas). Catálogo de premios en definición. Ver [VISION-2027](../VISION-2027.md).

Espacio para las personas que trabajan con Arkava.

## 1. Propósito
Portal de autoservicio para empleados. URL: `somos.arkava.com.co` (redirección desde `www.arkava.com.co/somos-arkava`). Lema: "El talento nos une".

Propuesta de puntos y canjes: [`puntos.md`](puntos.md).

## 2. Usuarios y permisos
Cada empleado entra con su **cédula + los últimos 4 dígitos de su cédula**, el mismo PIN que usa para marcar en la obra. No puede cambiarlo. Solo ve su propia información.

## 3. Funcionalidades (borrador V1)
- Ver saldo de puntos y su historial: +10 por llegar hasta las 7:10 y marcar salida; −1 por minuto entre 7:20 y 7:30 y por salir antes sin permiso. El saldo puede ser negativo. Los puntos vencen el 31 de diciembre.
- Ver sus jornadas (entradas y salidas) y **cuántos llamados de atención** tiene.
- Catálogo de premios y beneficios (fotos y costo en puntos, configurado desde admin).
- Solicitar canje: bono en dinero o premio.
- Solicitar permisos (días, salida temprana).
- Solicitar adelantos (sin interés, se descuentan en la nómina siguiente). **Implementado en V2b**: solo si admin los habilita en Nómina → Parámetros, con monto máximo y cuántos a la vez.
- Reportar incapacidades.

## 4. Cómo está construido
Datos en Supabase (ver [VISION-2027](../VISION-2027.md#stack)).

## 5. Relación con otros módulos
_Qué datos comparte con la web, admin, colaboradores y encargado._

## 6. Pendientes y decisiones abiertas
- **Adelantos:** reglas configurables desde V2b (habilitados, monto máximo, adelantos a la vez); falta que Arkava defina los valores (N10) y los active.
- **Canjes (F4c):** fechas exactas de los cortes (¿marzo, junio y diciembre?) y cuántos días dura cada ventana; catálogo de premios; si el bono en dinero se paga en la nómina siguiente.
- **Decidido en F4a (2026-12-14):** el empleado solo ve llamados emitidos o firmados; el historial muestra el neto de cada día (sin las correcciones internas).
- **PIN (2026-12-20):** siempre los últimos 4 dígitos de la cédula. El empleado no lo cambia y no hay que generarlo: si está creado, entra con esos 4 dígitos.
