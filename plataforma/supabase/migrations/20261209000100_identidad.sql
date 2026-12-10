-- Identidad y acceso de los tres portales (Fase 0).
-- Modelo: docs/plataforma/modelo-datos.md §1, §2 y §9. Acceso: docs/plataforma/acceso.md.

create type estado_empleado as enum ('activo', 'inactivo', 'retirado');
create type tipo_proyecto as enum ('residencial', 'comercial', 'hospitalidad');
create type estado_proyecto as enum ('planeado', 'activo', 'pausado', 'terminado');

create function tocar_actualizado_en() returns trigger
language plpgsql set search_path = public as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

create table empleados (
  id uuid primary key default gen_random_uuid(),
  documento text not null unique,
  nombres text not null,
  apellidos text not null,
  telefono text,
  email text,
  cargo text,
  foto_perfil_path text,
  fecha_ingreso date,
  fecha_retiro date,
  estado estado_empleado not null default 'activo',
  -- PIN de 4 dígitos con hash (bcrypt). Nunca en claro ni derivado de la cédula.
  pin_hash text,
  pin_intentos_fallidos int not null default 0,
  pin_bloqueado_hasta timestamptz,
  -- Tope diario de fallos (10 en el día de Bogotá → bloqueo hasta que admin restablezca).
  pin_fallos_dia int not null default 0,
  pin_fallos_fecha date,
  sesion_version int not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table usuarios_admin (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  nombre text not null,
  password_hash text not null,
  empleado_id uuid references empleados (id),
  activo boolean not null default true,
  sesion_version int not null default 1,
  intentos_fallidos int not null default 0,
  bloqueado_hasta timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create unique index usuarios_admin_email_unico on usuarios_admin (lower(email));

create table proyectos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  cliente text,
  direccion text,
  lat numeric,
  lng numeric,
  tipo tipo_proyecto not null,
  estado estado_proyecto not null default 'planeado',
  fecha_inicio date,
  fecha_fin_estimada date,
  fecha_fin_real date,
  hora_entrada time not null default '07:00',
  corte_puntos_min int not null default 10,
  corte_tarde_min int not null default 20,
  corte_grave_min int not null default 30,
  hora_salida time not null default '16:30',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table dispositivos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  proyecto_id uuid references proyectos (id),
  activo boolean not null default true,
  ultima_sincronizacion timestamptz,
  -- sha256 del token de la cookie ark_obra; el token en claro solo lo tiene la tablet.
  token_hash text unique,
  codigo_emparejamiento_hash text unique,
  codigo_expira_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table auditoria (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  accion text not null,
  tabla text,
  registro_id uuid,
  datos jsonb,
  en timestamptz not null default now()
);

-- Fallos de login por IP (somos y emparejamiento de tablets).
create table limites_ip (
  ip text primary key,
  ventana_inicio timestamptz not null,
  fallos int not null default 0
);

create trigger empleados_actualizado before update on empleados
  for each row execute function tocar_actualizado_en();
create trigger usuarios_admin_actualizado before update on usuarios_admin
  for each row execute function tocar_actualizado_en();
create trigger proyectos_actualizado before update on proyectos
  for each row execute function tocar_actualizado_en();
create trigger dispositivos_actualizado before update on dispositivos
  for each row execute function tocar_actualizado_en();

-- RLS sin políticas: todo denegado para anon/authenticated. La app entra solo
-- con service_role desde el servidor.
alter table empleados enable row level security;
alter table usuarios_admin enable row level security;
alter table proyectos enable row level security;
alter table dispositivos enable row level security;
alter table auditoria enable row level security;
alter table limites_ip enable row level security;
