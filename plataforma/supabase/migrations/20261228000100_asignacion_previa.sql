-- Asignación previa (decidido 2026-12-20; reemplaza "sin asignación previa" del
-- 2026-12-14): admin asigna cada empleado a su obra y la tablet muestra solo a
-- los asignados. Quien marca en una obra donde no está asignado ese día puede
-- hacerlo, pero la marcación queda en revisión para admin.

alter table marcaciones add column fuera_de_obra boolean not null default false;

create or replace function registrar_marcacion(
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
  v_fuera boolean;
begin
  return query
    select m.id, m.tipo, m.hora, m.estado, false from marcaciones m where m.id = p_id;
  if found then
    return;
  end if;

  perform 1 from empleados e where e.id = p_empleado for update;

  select count(*) into v_previas
  from marcaciones m
  where m.empleado_id = p_empleado and m.fecha = v_fecha and m.estado <> 'rechazada';
  if v_previas >= 2 then
    raise exception 'Ya registraste entrada y salida hoy';
  end if;

  v_fuera := not exists (
    select 1 from asignaciones a
    where a.empleado_id = p_empleado and a.proyecto_id = p_proyecto
      and a.desde <= v_fecha and (a.hasta is null or a.hasta >= v_fecha)
  );

  insert into marcaciones (id, empleado_id, proyecto_id, dispositivo_id, tipo, hora_dispositivo, recibida_en, hora, fecha, offline, foto_path, estado, fuera_de_obra)
  values (
    p_id, p_empleado, p_proyecto, p_dispositivo, 'entrada', p_hora_dispositivo, p_ahora, v_hora, v_fecha, p_offline, p_foto_path,
    case when p_offline or v_fuera then 'en_revision'::estado_marcacion else 'valida'::estado_marcacion end,
    v_fuera
  );

  -- La más temprana del día es la entrada; la siguiente, la salida.
  update marcaciones m
  set tipo = case when o.rn = 1 then 'entrada'::tipo_marcacion else 'salida'::tipo_marcacion end
  from (
    select x.id, row_number() over (order by x.hora, x.recibida_en) as rn
    from marcaciones x
    where x.empleado_id = p_empleado and x.fecha = v_fecha and x.estado <> 'rechazada'
  ) o
  where m.id = o.id;

  return query select m.id, m.tipo, m.hora, m.estado, true from marcaciones m where m.id = p_id;
end;
$$;
