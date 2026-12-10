-- F1b: obras, actividades, asignaciones y festivos.
-- Modelo: docs/plataforma/modelo-datos.md §2 y §5. Decisiones: plan F1b (2026-12-11).

-- Exclusion constraints con uuid necesitan btree_gist.
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

-- Consecutivos atómicos (código de obra por año).
create table contadores (
  clave text primary key,
  valor int not null
);
alter table contadores enable row level security;

-- Código ARK-<año>-<NNN>, consecutivo por año de creación (hora de Bogotá).
alter table proyectos alter column codigo set default '';

create function asignar_codigo_proyecto() returns trigger
language plpgsql set search_path = public as $$
declare
  v_anio text := to_char(now() at time zone 'America/Bogota', 'YYYY');
  v_n int;
begin
  if coalesce(new.codigo, '') = '' then
    insert into contadores (clave, valor) values ('proyecto-' || v_anio, 1)
    on conflict (clave) do update set valor = contadores.valor + 1
    returning valor into v_n;
    new.codigo := 'ARK-' || v_anio || '-' || lpad(v_n::text, 3, '0');
  end if;
  return new;
end;
$$;

create trigger proyectos_codigo before insert on proyectos
  for each row execute function asignar_codigo_proyecto();

-- Hasta corte_puntos suma, desde corte_tarde resta, después de corte_grave hay llamado.
alter table proyectos
  add constraint proyectos_cortes check (
    corte_puntos_min >= 0 and corte_puntos_min < corte_tarde_min and corte_tarde_min < corte_grave_min and corte_grave_min <= 120
  ),
  add constraint proyectos_horario check (hora_salida > hora_entrada),
  add constraint proyectos_fechas check (fecha_fin_estimada is null or fecha_inicio is null or fecha_fin_estimada >= fecha_inicio);

-- Catálogo general de actividades de destajo.
create type unidad_medida as enum ('m2', 'ml', 'und', 'global');

create table actividades (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  unidad unidad_medida not null,
  activa boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create unique index actividades_nombre_unidad on actividades (lower(nombre), unidad);

-- Actividades de cada obra, con su meta y su valor unitario propio (vacío = por definir).
create table proyecto_actividades (
  id uuid primary key default gen_random_uuid(),
  proyecto_id uuid not null references proyectos (id),
  actividad_id uuid not null references actividades (id),
  descripcion text,
  cantidad_meta numeric(14, 2) check (cantidad_meta > 0),
  valor_unitario numeric(14, 2) check (valor_unitario > 0),
  activa boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create unique index proyecto_actividades_unica on proyecto_actividades (proyecto_id, actividad_id, coalesce(descripcion, ''));

-- Quién trabaja en qué obra y desde cuándo. Solo admin asigna.
create type rol_asignacion as enum ('trabajador', 'encargado');

create table asignaciones (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  proyecto_id uuid not null references proyectos (id),
  desde date not null,
  hasta date,
  rol rol_asignacion not null default 'trabajador',
  asignado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint asignaciones_fechas check (hasta is null or hasta >= desde),
  -- Un empleado en una sola obra por día.
  constraint asignaciones_una_obra_por_dia exclude using gist (
    empleado_id with =, daterange(desde, hasta, '[]') with &&
  ),
  -- Un solo encargado por obra en cada día.
  constraint asignaciones_un_encargado exclude using gist (
    proyecto_id with =, daterange(desde, hasta, '[]') with &&
  ) where (rol = 'encargado')
);

-- Festivos de Colombia: se tratan como el domingo (opcionales, nunca restan).
create table festivos (
  fecha date primary key,
  nombre text not null,
  origen text not null check (origen in ('calculado', 'manual')),
  creado_en timestamptz not null default now()
);

create trigger actividades_actualizado before update on actividades
  for each row execute function tocar_actualizado_en();
create trigger proyecto_actividades_actualizado before update on proyecto_actividades
  for each row execute function tocar_actualizado_en();
create trigger asignaciones_actualizado before update on asignaciones
  for each row execute function tocar_actualizado_en();

alter table actividades enable row level security;
alter table proyecto_actividades enable row level security;
alter table asignaciones enable row level security;
alter table festivos enable row level security;

-- Asignar: cierra la asignación vigente el día anterior y abre la nueva, en una
-- transacción. Solo empleados activos y obras no terminadas.
create function asignar_empleado(p_empleado uuid, p_proyecto uuid, p_desde date, p_rol rol_asignacion, p_admin uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from empleados where id = p_empleado and estado = 'activo') then
    raise exception 'Solo se asignan empleados activos';
  end if;
  if not exists (select 1 from proyectos where id = p_proyecto and estado <> 'terminado') then
    raise exception 'La obra no existe o está terminada';
  end if;
  if exists (
    select 1 from asignaciones
    where empleado_id = p_empleado and desde >= p_desde
  ) then
    raise exception 'El empleado ya tiene una asignación desde esa fecha';
  end if;

  update asignaciones
  set hasta = p_desde - 1
  where empleado_id = p_empleado and (hasta is null or hasta >= p_desde);

  insert into asignaciones (empleado_id, proyecto_id, desde, rol, asignado_por)
  values (p_empleado, p_proyecto, p_desde, p_rol, p_admin)
  returning id into v_id;
  return v_id;
end;
$$;

-- Terminar: si la fecha es anterior al inicio, la asignación nunca aplicó y se borra.
create function terminar_asignacion(p_asignacion uuid, p_hasta date)
returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  v_desde date;
begin
  select desde into v_desde from asignaciones where id = p_asignacion;
  if not found then
    return false;
  end if;
  if p_hasta < v_desde then
    delete from asignaciones where id = p_asignacion;
  else
    update asignaciones set hasta = p_hasta where id = p_asignacion;
  end if;
  return true;
end;
$$;

-- Retiro: además de lo de F1a, cierra la asignación vigente.
create or replace function cambiar_estado_empleado(p_empleado uuid, p_estado estado_empleado, p_fecha date, p_motivo text)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if p_estado = 'retirado' and p_fecha is null then
    raise exception 'La fecha de retiro es obligatoria';
  end if;

  if p_estado = 'retirado' then
    update empleados
    set estado = 'retirado',
        fecha_retiro = p_fecha,
        motivo_retiro = p_motivo,
        pin_hash = null,
        pin_temporal = false,
        sesion_version = sesion_version + 1
    where id = p_empleado;

    update contratos
    set vigente = false, fecha_fin = least(coalesce(fecha_fin, p_fecha), p_fecha)
    where empleado_id = p_empleado and vigente;

    -- Una asignación que empezaría después del retiro nunca aplicó.
    delete from asignaciones where empleado_id = p_empleado and desde > p_fecha;
    update asignaciones
    set hasta = least(coalesce(hasta, p_fecha), p_fecha)
    where empleado_id = p_empleado and (hasta is null or hasta > p_fecha);
  else
    update empleados set estado = p_estado, sesion_version = sesion_version + 1 where id = p_empleado;
  end if;
end;
$$;
