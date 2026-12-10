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
