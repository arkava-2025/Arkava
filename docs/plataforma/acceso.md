# Acceso a los portales

> Decidido 2026-12-07: mismo patrón que `Comfort-Design/admin` (sesión propia con JWT en cookie, Supabase solo desde el servidor), adaptado a tres portales y a muchos usuarios.

## Patrón base (igual que Comfort)

| Pieza | Cómo funciona |
|---|---|
| Sesión | JWT firmado HS256 (`jose`) en cookie `httpOnly`, `secure`, `sameSite=lax` |
| Cookie por portal | `ark_admin`, `ark_somos`, `ark_obra`, cada una ligada a su subdominio (sin `domain` compartido): una sesión de un portal no sirve en otro |
| `proxy.ts` | 1) Lee el host y envía al portal correcto. 2) Chequeo optimista: sin cookie válida → `/login` del portal |
| Autorización real | `requireSession(portal)` en cada página y server action, como `session-guard.ts` de Comfort. El proxy no es capa de seguridad suficiente |
| Base de datos | Supabase **solo desde el servidor** con service role. El navegador nunca habla directo con Supabase. No se usa Supabase Auth |
| RLS | Activado en todas las tablas sin políticas públicas (todo denegado para `anon`/`authenticated`): si una llave se filtra al cliente, no expone datos |
| Revocar sesiones | Cada usuario tiene `sesion_version`; el JWT la lleva. Cambiar PIN/contraseña o desactivar el usuario la incrementa y cierra todas sus sesiones |
| Secretos | `AUTH_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` en variables de entorno de Vercel |

Diferencia con Comfort: allí hay un solo usuario en variables de entorno y rate limit en memoria. Aquí hay muchos usuarios en la base de datos, así que los intentos fallidos y bloqueos se guardan en la BD (sirve aunque haya varias instancias).

## Por portal

### `admin.arkava.com.co`
- **Usuario:** correo + contraseña. Tabla `usuarios_admin` (contraseña con hash `argon2id`/`bcrypt`).
- Un solo rol admin: todos ven todo.
- Sesión: 8 horas.
- Bloqueo: 5 intentos fallidos → 15 minutos.
- Admin crea y desactiva otros admins.

### `somos.arkava.com.co`
- **Usuario:** cédula + PIN de 4 dígitos (el mismo de marcación).
- Como un PIN de 4 dígitos es débil en internet:
  - Bloqueo por cédula: 5 intentos fallidos → 15 minutos; 10 en el día → bloqueado hasta que admin lo restablezca.
  - Límite adicional por IP.
  - Mensaje de error genérico ("cédula o PIN incorrectos").
- Sesión: 30 días en el celular del empleado (se revoca con `sesion_version`).
- Solo ve su propia información; toda consulta filtra por el `empleado_id` de la sesión.
- Primer ingreso: admin entrega un PIN temporal y el empleado lo cambia.

### `obra.arkava.com.co` (tablet)
Tres niveles:

1. **Emparejar la tablet (una vez).** Admin crea el dispositivo y genera un código de emparejamiento de un solo uso. Se ingresa en la tablet y queda una cookie de dispositivo de larga duración (1 año) ligada a `dispositivo_id`. Desactivar el dispositivo en admin la invalida.
2. **Marcar asistencia (cualquier empleado asignado).** Toca su tarjeta + PIN + foto. No crea sesión: es una acción puntual que el servidor valida.
3. **Modo encargado.** El encargado de la obra digita **su PIN** para desbloquear el reporte de avances y novedades. Sesión corta (10 minutos sin uso). Lo reportado queda firmado con su `empleado_id`.

**Sin internet:** la tablet **no guarda hashes de PIN** (si se la roban, no expone los PIN que también sirven para entrar a `somos`). La marcación se guarda con la tarjeta elegida, la hora y la foto, y queda `en_revision`; admin la valida con la foto al sincronizar. El modo encargado requiere conexión.

## Cambios al modelo

- `usuarios_admin`: `email`, `nombre`, `password_hash`, `activo`, `sesion_version`, `intentos_fallidos`, `bloqueado_hasta`.
- `empleados`: agregar `sesion_version`; `pin_intentos_fallidos` y `pin_bloqueado_hasta` ya existen.
- `dispositivos`: agregar `token_hash`, `codigo_emparejamiento_hash`, `codigo_expira_en`.
- `perfiles` (pensada para Supabase Auth) se elimina: la identidad sale de `usuarios_admin`, `empleados` o `dispositivos` según el portal.
