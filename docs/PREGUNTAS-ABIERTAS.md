# Preguntas abiertas

Lista única de decisiones pendientes. Al responder una, se actualiza el documento correspondiente y se borra de aquí.

## Asistencia y puntos
1. **Hora de salida real** de cada obra entre semana y el sábado (el panel ya tiene ambos campos; por defecto 16:30 y 12:00).
4. **Formato de memorando**: compartir la plantilla actual (F3 usa una provisional). ¿Quién lo firma por Arkava?
12. **Ausencias**: ¿una ausencia sin permiso genera llamado de atención además de perder los +10? (F3 propone el llamado como pendiente y admin lo anula si estaba justificada.)
13. **Fecha de arranque oficial de los puntos** (ej. 1 de enero o 1 de febrero de 2027). Antes de esa fecha los puntos corren en modo prueba, visibles solo para admin.

## Puntos y premios
5. **Catálogo inicial** de premios (Bronce / Plata / Oro). *V2d: solo bono en dinero por todo el saldo; los premios entran cuando haya catálogo.*
22. **Ventanas de canje**: fechas exactas de cada corte y cuántos días dura la ventana; ¿mínimo de puntos para canjear? *V2d: configurable en Puntos (propuesta 18–31 mar, 17–30 jun, 1–14 dic; sin mínimo), apagado hasta confirmar.*
6. Validar con el contador el **bono en dinero** como pago no constitutivo de salario.

## Nómina (V2)
Diseño: [`superpowers/plans/2026-12-14-plataforma-v2-nomina.md`](superpowers/plans/2026-12-14-plataforma-v2-nomina.md) §9 (preguntas N1–N10).
7. **Formatos de pago**: archivo de Bancolombia y lista de Nequi (N7). *V2c: CSV provisionales; con la plantilla real se ajusta `src/lib/nomina/pagos.ts`.*
8. Préstamos en **cuotas** como excepción, ¿se permiten? ¿Arriendos con cuota fija? (N8). *V2b: la cuota es opcional por préstamo; falta la regla de Arkava.*
14. **Periodo de arranque en paralelo** con el Excel (N1).
15. **Horas extra**: quién las autoriza y cómo se cuentan (N2).
16. **Dominical y festivo**: tarifa propia por persona o recargo legal; validar % vigentes con el contador (N3).
17. **Seguridad social**: monto exacto por catorcena (N4).
18. **Falta sin justa causa**: ¿descuento adicional al día no pagado? (N5)
19. **Permisos remunerados e incapacidades**: qué se paga y quién lo reconoce (N6).
20. **Colilla**: ¿se mantiene el formato actual con firma? (N9). *V2c: PDF provisional con la estructura actual y firma; se ajusta en `src/lib/nomina/colilla-pdf.ts`.*
21. **Adelantos desde Somos**: monto máximo y frecuencia (N10). *V2b: configurable en Nómina → Parámetros (apagado por defecto); falta definir valores y activarlo.*

## Operación (antes de salir a obra)
9. **Tablets**: 4 obras activas → 4 tablets con cámara y datos. ¿Quién las compra y administra?
10. **Documentos legales**: autorización de datos e imagen, política de tratamiento y reglamento del programa de puntos. ¿Los redacta un abogado o preparamos un borrador?
11. **DNS** de `arkava.com.co`: los nameservers son `ns1/ns2.dns-parking.com` (Hostinger), no Vercel (verificado 2026-12-09). Se necesita acceso al panel de Hostinger para crear los CNAME `somos.`, `obra.` y `admin.` hacia Vercel.
