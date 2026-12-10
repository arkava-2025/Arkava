-- Ajustes del ciclo de vida de las asignaciones tras la revisión de F1b
-- (20261211000100 ya está aplicada). La asistencia de F2 se apoya en estas
-- filas, así que la historia no se reescribe ni se borra por un error.

-- Asignar: solo se cierra sola la asignación ABIERTA. Una fecha que cae dentro
-- de una obra ya cerrada se rechaza en vez de recortarla en silencio. El
-- empleado se bloquea mientras tanto para que un retiro simultáneo no se cruce.
create or replace function asignar_empleado(p_empleado uuid, p_proyecto uuid, p_desde date, p_rol rol_asignacion, p_admin uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
  v_hasta date;
begin
  perform 1 from empleados where id = p_empleado and estado = 'activo' for update;
  if not found then
    raise exception 'Solo se asignan empleados activos';
  end if;
  if not exists (select 1 from proyectos where id = p_proyecto and estado <> 'terminado') then
    raise exception 'La obra no existe o está terminada';
  end if;
  if exists (select 1 from asignaciones where empleado_id = p_empleado and desde >= p_desde) then
    raise exception 'El empleado ya tiene una asignación desde esa fecha';
  end if;
  select max(hasta) into v_hasta from asignaciones where empleado_id = p_empleado and hasta is not null and hasta >= p_desde;
  if v_hasta is not null then
    raise exception 'El empleado ya tiene una obra registrada hasta el %; elige una fecha posterior', to_char(v_hasta, 'DD/MM/YYYY');
  end if;

  update asignaciones set hasta = p_desde - 1 where empleado_id = p_empleado and hasta is null;

  insert into asignaciones (empleado_id, proyecto_id, desde, rol, asignado_por)
  values (p_empleado, p_proyecto, p_desde, p_rol, p_admin)
  returning id into v_id;
  return v_id;
end;
$$;

-- Terminar ya no borra: un último día anterior al inicio es un error de digitación.
create or replace function terminar_asignacion(p_asignacion uuid, p_hasta date)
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
    raise exception 'El último día no puede ser anterior al inicio de la asignación (%)', to_char(v_desde, 'DD/MM/YYYY');
  end if;
  update asignaciones set hasta = p_hasta where id = p_asignacion;
  return true;
end;
$$;

-- Cancelar una asignación que aún no empieza: se borra (nunca aplicó) y la
-- obra anterior, si esta la había cerrado, vuelve a quedar abierta.
create function cancelar_asignacion(p_asignacion uuid, p_hoy date)
returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  v asignaciones%rowtype;
begin
  select * into v from asignaciones where id = p_asignacion;
  if not found then
    return false;
  end if;
  if v.desde <= p_hoy then
    raise exception 'Solo se cancelan asignaciones que aún no empiezan; usa Terminar';
  end if;
  delete from asignaciones where id = p_asignacion;
  update asignaciones set hasta = null
  where empleado_id = v.empleado_id and hasta = v.desde - 1;
  return true;
end;
$$;

-- Terminar una obra: estado, fecha real de fin, equipo cerrado ese día y las
-- asignaciones programadas para después, canceladas.
create function terminar_proyecto(p_proyecto uuid, p_fecha date)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update proyectos set estado = 'terminado', fecha_fin_real = p_fecha where id = p_proyecto;
  delete from asignaciones where proyecto_id = p_proyecto and desde > p_fecha;
  update asignaciones
  set hasta = least(coalesce(hasta, p_fecha), p_fecha)
  where proyecto_id = p_proyecto and (hasta is null or hasta > p_fecha);
end;
$$;
