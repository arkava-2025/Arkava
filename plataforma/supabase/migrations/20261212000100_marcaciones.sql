-- F2a: marcaciones de entrada y salida desde la tablet de obra.
-- Modelo: docs/plataforma/modelo-datos.md §4. Decisiones: plan F2a (2026-12-11).

create type tipo_marcacion as enum ('entrada', 'salida');
create type metodo_marcacion as enum ('pin', 'facial');
create type estado_marcacion as enum ('valida', 'en_revision', 'rechazada');

-- Hechos crudos que llegan del dispositivo. El id lo genera la tablet: si una
-- sincronización se repite, no se duplica nada.
create table marcaciones (
  id uuid primary key,
  empleado_id uuid not null references empleados (id),
  proyecto_id uuid not null references proyectos (id),
  dispositivo_id uuid not null references dispositivos (id),
  tipo tipo_marcacion not null,
  metodo metodo_marcacion not null default 'pin',
  hora_dispositivo timestamptz not null,
  recibida_en timestamptz not null default now(),
  -- Hora oficial: la del servidor en línea; la del dispositivo si fue sin conexión.
  hora timestamptz not null,
  -- Día de la jornada en Bogotá (base de puntos y nómina).
  fecha date not null,
  offline boolean not null default false,
  similitud numeric,
  foto_path text,
  estado estado_marcacion not null,
  revisada_por uuid references usuarios_admin (id),
  revisada_en timestamptz
);
create index marcaciones_empleado_fecha on marcaciones (empleado_id, fecha);
create index marcaciones_proyecto_fecha on marcaciones (proyecto_id, fecha);
alter table marcaciones enable row level security;

-- Registro atómico: decide entrada o salida por el orden del día y es idempotente.
create function registrar_marcacion(
  p_id uuid,
  p_empleado uuid,
  p_proyecto uuid,
  p_dispositivo uuid,
  p_hora_dispositivo timestamptz,
  p_offline boolean,
  p_foto_path text,
  p_ahora timestamptz default now()
)
returns table (id uuid, tipo tipo_marcacion, hora timestamptz, estado estado_marcacion, nueva boolean)
language plpgsql security invoker set search_path = public as $$
declare
  v_hora timestamptz := case when p_offline then p_hora_dispositivo else p_ahora end;
  v_fecha date := (v_hora at time zone 'America/Bogota')::date;
  v_previas int;
  v_tipo tipo_marcacion;
begin
  return query
    select m.id, m.tipo, m.hora, m.estado, false from marcaciones m where m.id = p_id;
  if found then
    return;
  end if;

  -- Serializa las marcaciones del mismo empleado (dos tablets, doble toque).
  perform 1 from empleados e where e.id = p_empleado for update;

  select count(*) into v_previas
  from marcaciones m
  where m.empleado_id = p_empleado and m.fecha = v_fecha and m.estado <> 'rechazada';

  if v_previas >= 2 then
    raise exception 'Ya registraste entrada y salida hoy';
  end if;
  v_tipo := case when v_previas = 0 then 'entrada' else 'salida' end;

  insert into marcaciones (id, empleado_id, proyecto_id, dispositivo_id, tipo, hora_dispositivo, recibida_en, hora, fecha, offline, foto_path, estado)
  values (
    p_id, p_empleado, p_proyecto, p_dispositivo, v_tipo, p_hora_dispositivo, p_ahora, v_hora, v_fecha, p_offline, p_foto_path,
    case when p_offline then 'en_revision'::estado_marcacion else 'valida'::estado_marcacion end
  );

  return query select p_id, v_tipo, v_hora,
    case when p_offline then 'en_revision'::estado_marcacion else 'valida'::estado_marcacion end, true;
end;
$$;

-- Bucket privado para las fotos (no existe en PGlite: solo se crea en Supabase).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('marcaciones', 'marcaciones', false, 204800, array['image/jpeg'])
    on conflict (id) do nothing;
  end if;
end;
$$;
