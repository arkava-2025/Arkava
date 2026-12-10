# Colaboradores

> **Estado:** en definición. Aún no existe código. Ver [VISION-2027](../VISION-2027.md).

Espacio para las personas que trabajan con Arkava.

## 1. Propósito
Portal de autoservicio para empleados. URL: `somos.arkava.com.co` (redirección desde `www.arkava.com.co/somos-arkava`). Lema: "El talento nos une".

Propuesta de puntos y canjes: [`puntos.md`](puntos.md).

## 2. Usuarios y permisos
Cada empleado entra con su **cédula + el mismo PIN** que usa para marcar en la obra. Solo ve su propia información.

## 3. Funcionalidades (borrador V1)
- Ver saldo de puntos y su historial: +10 por llegar hasta las 7:10 y marcar salida; −1 por minuto entre 7:20 y 7:30 y por salir antes sin permiso. El saldo puede ser negativo. Los puntos vencen el 31 de diciembre.
- Ver sus jornadas (entradas y salidas) y **cuántos llamados de atención** tiene.
- Catálogo de premios y beneficios (fotos y costo en puntos, configurado desde admin).
- Solicitar canje: bono en dinero o premio.
- Solicitar permisos (días, salida temprana).
- Solicitar préstamos (adelantos sin interés que se descuentan en la nómina siguiente).
- Reportar incapacidades.

## 4. Cómo está construido
Datos en Supabase (ver [VISION-2027](../VISION-2027.md#stack)).

## 5. Relación con otros módulos
_Qué datos comparte con la web, admin, colaboradores y encargado._

## 6. Pendientes y decisiones abiertas
-
