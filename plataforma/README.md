# Plataforma interna Arkava

Una sola app Next.js para los tres portales internos. Visión y reglas de negocio en [`../docs/VISION-2027.md`](../docs/VISION-2027.md); arquitectura, acceso y modelo de datos en [`../docs/plataforma/`](../docs/plataforma/README.md).

| Portal | Producción | Local |
|---|---|---|
| Admin | `admin.arkava.com.co` | http://admin.localhost:3000 |
| Somos Arkava | `somos.arkava.com.co` | http://somos.localhost:3000 |
| Obra (tablet) | `obra.arkava.com.co` | http://obra.localhost:3000 |

`src/proxy.ts` lee el host y reescribe a `src/app/admin`, `src/app/somos` o `src/app/obra`. Cualquier otro host responde 404.

## Correr en local

```bash
cp .env.example .env.local   # completar las 4 variables
pnpm install
pnpm dev
```

| Variable | Qué es |
|---|---|
| `AUTH_SECRET` | Firma de las sesiones (≥ 32 caracteres): `openssl rand -base64 48` |
| `SUPABASE_URL` | `https://mzidqzyiefonlkysjvrr.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key del proyecto (`sb_secret_…`). Solo servidor |
| `CRON_SECRET` | Protege `/api/keep-alive`: `openssl rand -base64 48` |

## Tests

```bash
pnpm test
```

Las migraciones se prueban con PGlite (Postgres en memoria): no hace falta Docker ni Postgres local.

### Prueba de punta a punta en local

Recorre dos catorcenas completas (marcaciones y puntos, colillas, préstamos, caspete, retenido, canje, retiro, cierre, PDF, archivos de pago y Somos) contra **Supabase local**: nunca toca la nube y los scripts se niegan a correr con otra URL. Necesita Docker (por ejemplo `brew install colima docker && colima start`).

```bash
supabase start          # la primera vez descarga las imágenes; aplica todas las migraciones
```

Crear `.env.prueba-local` (ignorado por git) con las llaves de demostración que imprime `supabase start`:

```
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY de supabase start>
AUTH_SECRET=<cualquier texto de 32+ caracteres>
CRON_SECRET=<cualquier texto>
```

```bash
pnpm local:preparar     # admin prueba@arkava.local y festivos
pnpm local:sembrar      # 30 empleados ficticios con 4 semanas de historia
pnpm local:nomina       # 41 comprobaciones; deja PDF y CSV en /tmp
(set -a; . ./.env.prueba-local; set +a; pnpm dev --port 3100) &
pnpm local:pantallas    # 28 pantallas de admin y Somos con sesiones de prueba
supabase db reset       # para empezar de nuevo (luego preparar y sembrar)
```

Si `supabase start` no encuentra la imagen de PostgREST, es porque `supabase/.temp/rest-version` guarda la versión del proyecto en la nube: apártalo mientras arranca (`mv supabase/.temp/rest-version{,.bak}` y luego devolverlo).

## Base de datos

Migraciones en `supabase/migrations/`. Para aplicarlas al proyecto en la nube:

```bash
supabase link --project-ref mzidqzyiefonlkysjvrr   # pide la contraseña de la base
supabase db push
```

## Scripts

```bash
pnpm crear-admin <email> "<nombre>"                 # pide la contraseña sin mostrarla
pnpm crear-dispositivo <proyecto_id> "<nombre>"     # muestra el código de emparejamiento (15 min)
```

## Jobs

- **Keep-alive** (`vercel.json`): cron diario a `/api/keep-alive` para que Supabase free no pause el proyecto.
- **Backup** (`../.github/workflows/backup-plataforma.yml`): `pg_dump` diario cifrado con gpg, artifact de 30 días. Secrets de GitHub: `SUPABASE_DB_URL` (session pooler) y `BACKUP_PASSPHRASE`. El repo es público, así que cualquiera puede descargar el artifact: `BACKUP_PASSPHRASE` debe ser larga y aleatoria (`openssl rand -base64 48`), porque el dump trae los hashes de PINs de 4 dígitos.
