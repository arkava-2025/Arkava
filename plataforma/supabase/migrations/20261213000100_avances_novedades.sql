-- F2b: avances y novedades que reporta el encargado desde la tablet.
-- Modelo: docs/plataforma/modelo-datos.md §5. Decisiones: plan F2b (2026-12-11).

create type estado_avance as enum ('reportado', 'medido', 'con_diferencia', 'rechazado', 'liquidado');
create type tipo_novedad as enum ('ausencia', 'tardanza', 'sin_salida', 'marcacion_dudosa', 'incidente_obra', 'equipo', 'material', 'otro');
create type origen_novedad as enum ('dispositivo', 'admin', 'sistema');
create type estado_novedad as enum ('abierta', 'en_revision', 'resuelta', 'descartada');

-- Lo reportado por el encargado no se edita: admin mide aparte y se paga sobre lo medido.
create table avances (
  id uuid primary key,
  proyecto_actividad_id uuid not null references proyecto_actividades (id),
  fecha date not null,
  cantidad_reportada numeric(14, 2) not null check (cantidad_reportada > 0),
  nota text,
  fotos_paths text[] not null default '{}',
  reportado_por uuid not null references empleados (id),
  cantidad_medida numeric(14, 2) check (cantidad_medida >= 0),
  diferencia numeric(14, 2) generated always as (cantidad_reportada - cantidad_medida) stored,
  nota_medicion text,
  fotos_medicion_paths text[] not null default '{}',
  medido_por uuid references usuarios_admin (id),
  medido_en timestamptz,
  valor_unitario numeric(14, 2) check (valor_unitario > 0),
  estado estado_avance not null default 'reportado',
  creado_en timestamptz not null default now()
);
create index avances_proyecto_actividad on avances (proyecto_actividad_id, fecha);

-- Cuadrilla del avance: cada quien cobra su parte en su propia cuenta.
create table avance_participantes (
  avance_id uuid not null references avances (id) on delete cascade,
  empleado_id uuid not null references empleados (id),
  porcentaje numeric(5, 2) not null check (porcentaje > 0 and porcentaje <= 100),
  primary key (avance_id, empleado_id)
);

create table novedades (
  id uuid primary key,
  proyecto_id uuid not null references proyectos (id),
  fecha date not null,
  empleado_id uuid references empleados (id),
  tipo tipo_novedad not null,
  origen origen_novedad not null,
  descripcion text not null,
  fotos_paths text[] not null default '{}',
  estado estado_novedad not null default 'abierta',
  resolucion text,
  resuelta_por uuid references usuarios_admin (id),
  reportada_por uuid references empleados (id),
  creado_en timestamptz not null default now()
);
create index novedades_proyecto_fecha on novedades (proyecto_id, fecha);

alter table avances enable row level security;
alter table avance_participantes enable row level security;
alter table novedades enable row level security;

-- ¿Es el encargado vigente de la obra ese día?
create function es_encargado(p_empleado uuid, p_proyecto uuid, p_fecha date)
returns boolean
language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from asignaciones a
    where a.empleado_id = p_empleado and a.proyecto_id = p_proyecto and a.rol = 'encargado'
      and a.desde <= p_fecha and (a.hasta is null or a.hasta >= p_fecha)
  );
$$;

create function asignado_en(p_empleado uuid, p_proyecto uuid, p_fecha date)
returns boolean
language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from asignaciones a
    where a.empleado_id = p_empleado and a.proyecto_id = p_proyecto
      and a.desde <= p_fecha and (a.hasta is null or a.hasta >= p_fecha)
  );
$$;

-- Avance atómico e idempotente (el id lo genera la tablet). Devuelve true si es nuevo.
create function registrar_avance(
  p_id uuid,
  p_proyecto uuid,
  p_encargado uuid,
  p_proyecto_actividad uuid,
  p_fecha date,
  p_cantidad numeric,
  p_nota text,
  p_fotos text[],
  p_participantes uuid[],
  p_hoy date
)
returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  v_participantes uuid[];
  v_n int;
  v_base numeric(5, 2);
  v_residuo numeric(5, 2);
begin
  if exists (select 1 from avances where id = p_id) then
    return false;
  end if;
  if not es_encargado(p_encargado, p_proyecto, p_hoy) then
    raise exception 'Solo el encargado de la obra puede reportar avances';
  end if;
  if not exists (select 1 from proyecto_actividades where id = p_proyecto_actividad and proyecto_id = p_proyecto and activa) then
    raise exception 'La actividad no pertenece a esta obra';
  end if;
  if p_fecha > p_hoy or p_fecha < p_hoy - 2 then
    raise exception 'El avance puede ser de hoy o de hasta 2 días atrás';
  end if;

  select array_agg(distinct x) into v_participantes from unnest(p_participantes) as x;
  v_n := coalesce(cardinality(v_participantes), 0);
  if v_n = 0 then
    raise exception 'Elige quiénes hicieron el trabajo';
  end if;
  if exists (select 1 from unnest(v_participantes) as x where not asignado_en(x, p_proyecto, p_fecha)) then
    raise exception 'Hay participantes que no estaban asignados a esta obra ese día';
  end if;

  insert into avances (id, proyecto_actividad_id, fecha, cantidad_reportada, nota, fotos_paths, reportado_por)
  values (p_id, p_proyecto_actividad, p_fecha, p_cantidad, nullif(trim(p_nota), ''), coalesce(p_fotos, '{}'), p_encargado);

  -- Partes iguales; las centésimas que sobran van al primero para sumar exactamente 100.
  v_base := floor(10000 / v_n) / 100.0;
  v_residuo := 100 - v_base * v_n;
  insert into avance_participantes (avance_id, empleado_id, porcentaje)
  select p_id, x, case when ord = 1 then v_base + v_residuo else v_base end
  from unnest(v_participantes) with ordinality as t(x, ord);

  return true;
end;
$$;

create function registrar_novedad(
  p_id uuid,
  p_proyecto uuid,
  p_encargado uuid,
  p_tipo tipo_novedad,
  p_empleado uuid,
  p_descripcion text,
  p_fotos text[],
  p_hoy date
)
returns boolean
language plpgsql security invoker set search_path = public as $$
begin
  if exists (select 1 from novedades where id = p_id) then
    return false;
  end if;
  if not es_encargado(p_encargado, p_proyecto, p_hoy) then
    raise exception 'Solo el encargado de la obra puede reportar novedades';
  end if;
  if p_empleado is not null and not asignado_en(p_empleado, p_proyecto, p_hoy) then
    raise exception 'Esa persona no está asignada hoy a esta obra';
  end if;
  if coalesce(trim(p_descripcion), '') = '' then
    raise exception 'Describe la novedad';
  end if;

  insert into novedades (id, proyecto_id, fecha, empleado_id, tipo, origen, descripcion, fotos_paths, estado, reportada_por)
  values (p_id, p_proyecto, p_hoy, p_empleado, p_tipo, 'dispositivo', trim(p_descripcion), coalesce(p_fotos, '{}'), 'abierta', p_encargado);
  return true;
end;
$$;

-- Bucket privado para fotos de avances y novedades (no existe en PGlite).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('obra', 'obra', false, 307200, array['image/jpeg'])
    on conflict (id) do nothing;
  end if;
end;
$$;
