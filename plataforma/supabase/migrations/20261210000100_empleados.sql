-- F1a: ficha completa del empleado en admin.
-- Modelo: docs/plataforma/modelo-datos.md §1. Decisiones: plan F1a (2026-12-10).
-- Los permisos (solo service_role) los dan los default privileges de 20261209000200.

create type tipo_pago as enum ('dia', 'destajo', 'mixto');
-- Solo los dos tipos de vinculación que usa Arkava (docs/admin/nomina.md §5).
create type tipo_contrato as enum ('obra_labor', 'prestacion_servicios');
create type banco as enum ('bancolombia', 'nequi', 'otro');
create type tipo_cuenta as enum ('ahorros', 'corriente', 'deposito');

alter table empleados
  add column tipo_pago tipo_pago not null default 'dia',
  -- PIN generado por admin: el empleado lo cambia en Somos (F4).
  add column pin_temporal boolean not null default false,
  add column motivo_retiro text,
  -- La cédula se guarda solo con dígitos; el login la normaliza igual.
  add constraint empleados_documento_digitos check (documento ~ '^[0-9]+$');

create table contratos (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  tipo tipo_contrato not null,
  fecha_inicio date not null,
  fecha_fin date,
  vigente boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint contratos_fechas check (fecha_fin is null or fecha_fin >= fecha_inicio)
);
create unique index contratos_un_vigente on contratos (empleado_id) where vigente;

-- La plata vive aquí, con historial: una tarifa no se edita, se agrega otra
-- con nueva vigencia. Los recargos vacíos los calcula la nómina (V2) por ley.
create table tarifas (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  vigente_desde date not null,
  diaria numeric(14, 2) check (diaria > 0),
  hora_extra numeric(14, 2) check (hora_extra > 0),
  dominical numeric(14, 2) check (dominical > 0),
  festivo numeric(14, 2) check (festivo > 0),
  auxilio_transporte_dia numeric(14, 2) check (auxilio_transporte_dia > 0),
  creado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (empleado_id, vigente_desde)
);

-- Siempre a nombre del propio empleado, una por persona (nomina.md §5).
create table cuentas_pago (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null unique references empleados (id),
  banco banco not null,
  tipo_cuenta tipo_cuenta not null,
  numero text not null check (numero ~ '^[0-9]+$'),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Permisos permanentes (ej. sale antes por estudio): mientras esté vigente no
-- se resta por entrar o salir en ese horario. Días ISO: 1 = lunes … 7 = domingo.
create table horarios_especiales (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  dias_semana smallint[] not null
    check (cardinality(dias_semana) > 0 and dias_semana <@ '{1,2,3,4,5,6,7}'::smallint[]),
  hora_entrada time,
  hora_salida time,
  motivo text not null,
  desde date not null,
  hasta date,
  aprobado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint horarios_con_hora check (hora_entrada is not null or hora_salida is not null),
  constraint horarios_fechas check (hasta is null or hasta >= desde)
);

create trigger contratos_actualizado before update on contratos
  for each row execute function tocar_actualizado_en();
create trigger tarifas_actualizado before update on tarifas
  for each row execute function tocar_actualizado_en();
create trigger cuentas_pago_actualizado before update on cuentas_pago
  for each row execute function tocar_actualizado_en();
create trigger horarios_especiales_actualizado before update on horarios_especiales
  for each row execute function tocar_actualizado_en();

alter table contratos enable row level security;
alter table tarifas enable row level security;
alter table cuentas_pago enable row level security;
alter table horarios_especiales enable row level security;

-- Alta en una sola transacción: empleado + contrato + tarifa + cuenta.
-- Si algo falla no queda un empleado a medias.
create function crear_empleado(p jsonb, p_admin uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  insert into empleados (documento, nombres, apellidos, telefono, email, cargo, fecha_ingreso, tipo_pago)
  values (
    p->>'documento', p->>'nombres', p->>'apellidos', p->>'telefono', p->>'email', p->>'cargo',
    (p->>'fecha_ingreso')::date, (p->>'tipo_pago')::tipo_pago
  )
  returning id into v_id;

  insert into contratos (empleado_id, tipo, fecha_inicio, fecha_fin)
  values (
    v_id, (p->'contrato'->>'tipo')::tipo_contrato,
    (p->'contrato'->>'fecha_inicio')::date, (p->'contrato'->>'fecha_fin')::date
  );

  if jsonb_typeof(p->'tarifa') = 'object' then
    insert into tarifas (empleado_id, vigente_desde, diaria, hora_extra, dominical, festivo, auxilio_transporte_dia, creado_por)
    values (
      v_id, (p->'tarifa'->>'vigente_desde')::date,
      (p->'tarifa'->>'diaria')::numeric, (p->'tarifa'->>'hora_extra')::numeric,
      (p->'tarifa'->>'dominical')::numeric, (p->'tarifa'->>'festivo')::numeric,
      (p->'tarifa'->>'auxilio_transporte_dia')::numeric, p_admin
    );
  end if;

  if jsonb_typeof(p->'cuenta') = 'object' then
    insert into cuentas_pago (empleado_id, banco, tipo_cuenta, numero)
    values (v_id, (p->'cuenta'->>'banco')::banco, (p->'cuenta'->>'tipo_cuenta')::tipo_cuenta, p->'cuenta'->>'numero');
  end if;

  return v_id;
end;
$$;

-- Admin entrega un PIN nuevo: desbloquea, reinicia contadores y cierra las
-- sesiones abiertas de Somos. Queda temporal hasta que el empleado lo cambie.
create function restablecer_pin(p_empleado uuid, p_pin_hash text)
returns void
language sql security invoker set search_path = public as $$
  update empleados
  set pin_hash = p_pin_hash,
      pin_temporal = true,
      pin_intentos_fallidos = 0,
      pin_fallos_dia = 0,
      pin_fallos_fecha = null,
      pin_bloqueado_hasta = null,
      sesion_version = sesion_version + 1
  where id = p_empleado;
$$;

-- Retirar ≠ borrar: el historial se conserva. Cerrar el contrato y subir
-- sesion_version saca al empleado de Somos al instante.
create function cambiar_estado_empleado(p_empleado uuid, p_estado estado_empleado, p_fecha date, p_motivo text)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if p_estado = 'retirado' and p_fecha is null then
    raise exception 'La fecha de retiro es obligatoria';
  end if;

  update empleados
  set estado = p_estado,
      fecha_retiro = case when p_estado = 'retirado' then p_fecha end,
      motivo_retiro = case when p_estado = 'retirado' then p_motivo end,
      sesion_version = sesion_version + 1
  where id = p_empleado;

  if p_estado = 'retirado' then
    update contratos
    set vigente = false, fecha_fin = least(coalesce(fecha_fin, p_fecha), p_fecha)
    where empleado_id = p_empleado and vigente;
  end if;
end;
$$;

-- Contrato nuevo: el vigente cierra el día anterior al nuevo inicio, en la
-- misma transacción (nunca quedan dos vigentes ni ninguno por un error).
create function reemplazar_contrato(p_empleado uuid, p jsonb)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_inicio date := (p->>'fecha_inicio')::date;
begin
  update contratos
  set vigente = false, fecha_fin = least(coalesce(fecha_fin, v_inicio - 1), v_inicio - 1)
  where empleado_id = p_empleado and vigente;

  insert into contratos (empleado_id, tipo, fecha_inicio, fecha_fin)
  values (p_empleado, (p->>'tipo')::tipo_contrato, v_inicio, (p->>'fecha_fin')::date);
end;
$$;
