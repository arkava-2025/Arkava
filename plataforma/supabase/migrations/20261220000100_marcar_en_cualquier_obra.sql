-- Sin asignación previa (decidido 2026-12-14): cada empleado llega a la obra que
-- sabe y la obra del día es donde marca. La asignación queda para nombrar al
-- encargado de cada obra.

-- Una ausencia de quien no marcó en ninguna obra no tiene obra.
alter table novedades alter column proyecto_id drop not null;

-- Participantes de un avance o persona de una novedad: cualquier empleado activo
-- (antes: asignado a la obra ese día). Se mantiene la firma para no tocar a
-- registrar_avance ni a registrar_novedad, que la usan.
create or replace function asignado_en(p_empleado uuid, p_proyecto uuid, p_fecha date)
returns boolean
language sql stable security invoker set search_path = public as $$
  select exists (select 1 from empleados e where e.id = p_empleado and e.estado = 'activo');
$$;
