-- Autorización de tratamiento de datos personales (Ley 1581 de 2012), aceptada
-- por cada empleado en Somos Arkava. Una fila por empleado, tipo y versión del
-- texto: si el documento cambia de versión, el empleado vuelve a aceptarlo.
-- La IP y el navegador quedan como prueba de la autorización (art. 9).

create type tipo_consentimiento as enum ('datos_personales', 'biometria');

create table consentimientos (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id) on delete cascade,
  tipo tipo_consentimiento not null,
  version_politica text not null check (length(version_politica) between 1 and 60),
  aceptado_en timestamptz not null default now(),
  ip text,
  agente text,
  documento_path text,
  revocado_en timestamptz,
  unique (empleado_id, tipo, version_politica)
);

create index consentimientos_empleado_idx on consentimientos (empleado_id, tipo);

alter table consentimientos enable row level security;
