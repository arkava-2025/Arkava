-- F4b: solicitudes del empleado (permisos e incapacidades). Plan:
-- docs/superpowers/plans/2026-12-14-plataforma-f4b-solicitudes.md

create type tipo_incapacidad as enum ('enfermedad_general', 'accidente_laboral', 'licencia');

create table incapacidades (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  tipo tipo_incapacidad not null,
  fecha_inicio date not null,
  fecha_fin date not null,
  entidad text not null,
  observacion text,
  soporte_path text,
  estado estado_solicitud not null default 'pendiente',
  resuelta_por uuid references usuarios_admin (id),
  resuelta_en timestamptz,
  comentario_admin text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint incapacidades_fechas check (fecha_fin >= fecha_inicio and fecha_fin - fecha_inicio <= 180)
);
create index incapacidades_empleado on incapacidades (empleado_id, fecha_inicio desc);
create index incapacidades_estado on incapacidades (estado, creado_en);
create trigger incapacidades_actualizado before update on incapacidades for each row execute function tocar_actualizado_en();
alter table incapacidades enable row level security;

create index permisos_estado on permisos (estado, creado_en);

-- Aprobar o rechazar una solicitud pendiente. Rechazar exige comentario (lo ve el empleado).
create function resolver_permiso(p_id uuid, p_aprobar boolean, p_comentario text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not p_aprobar and coalesce(trim(p_comentario), '') = '' then
    raise exception 'Escribe por qué se rechaza';
  end if;
  update permisos
  set estado = case when p_aprobar then 'aprobada'::estado_solicitud else 'rechazada'::estado_solicitud end,
      resuelta_por = p_admin, resuelta_en = now(), comentario_admin = nullif(trim(p_comentario), '')
  where id = p_id and estado = 'pendiente';
  if not found then
    raise exception 'Esta solicitud ya fue resuelta';
  end if;
end;
$$;

create function resolver_incapacidad(p_id uuid, p_aprobar boolean, p_comentario text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not p_aprobar and coalesce(trim(p_comentario), '') = '' then
    raise exception 'Escribe por qué se rechaza';
  end if;
  update incapacidades
  set estado = case when p_aprobar then 'aprobada'::estado_solicitud else 'rechazada'::estado_solicitud end,
      resuelta_por = p_admin, resuelta_en = now(), comentario_admin = nullif(trim(p_comentario), '')
  where id = p_id and estado = 'pendiente';
  if not found then
    raise exception 'Esta solicitud ya fue resuelta';
  end if;
end;
$$;

-- El empleado cancela una solicitud suya que sigue pendiente.
create function cancelar_solicitud(p_tipo text, p_id uuid, p_empleado uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if p_tipo = 'permiso' then
    update permisos set estado = 'cancelada' where id = p_id and empleado_id = p_empleado and estado = 'pendiente' and origen = 'empleado';
  elsif p_tipo = 'incapacidad' then
    update incapacidades set estado = 'cancelada' where id = p_id and empleado_id = p_empleado and estado = 'pendiente';
  else
    raise exception 'Tipo inválido';
  end if;
  if not found then
    raise exception 'Solo puedes cancelar una solicitud tuya que siga pendiente';
  end if;
end;
$$;
