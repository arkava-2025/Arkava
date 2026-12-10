-- Ajustes de F1a tras la revisión (la migración 20261210000100 ya está aplicada).

-- Terminar un horario especial desde admin: si ya había empezado, se cierra
-- ayer para que hoy ya no aplique; si empieza hoy o después, nunca aplicó y
-- se elimina. Devuelve false si el horario no es de ese empleado.
create function terminar_horario(p_empleado uuid, p_horario uuid, p_hoy date)
returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  v_desde date;
begin
  select desde into v_desde from horarios_especiales where id = p_horario and empleado_id = p_empleado;
  if not found then
    return false;
  end if;

  if v_desde < p_hoy then
    update horarios_especiales set hasta = least(coalesce(hasta, p_hoy - 1), p_hoy - 1) where id = p_horario;
  else
    delete from horarios_especiales where id = p_horario;
  end if;
  return true;
end;
$$;

-- Retiro: además de cerrar contrato y sesiones, borra el PIN (al reactivar,
-- admin entrega uno nuevo). Reactivar ya no borra la fecha ni el motivo del
-- último retiro: "retirar ≠ borrar" también aplica al registro del retiro.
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
  else
    update empleados set estado = p_estado, sesion_version = sesion_version + 1 where id = p_empleado;
  end if;
end;
$$;

-- Un empleado retirado no recibe contratos: primero se reactiva.
create or replace function reemplazar_contrato(p_empleado uuid, p jsonb)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_inicio date := (p->>'fecha_inicio')::date;
begin
  if exists (select 1 from empleados where id = p_empleado and estado = 'retirado') then
    raise exception 'El empleado está retirado';
  end if;

  update contratos
  set vigente = false, fecha_fin = least(coalesce(fecha_fin, v_inicio - 1), v_inicio - 1)
  where empleado_id = p_empleado and vigente;

  insert into contratos (empleado_id, tipo, fecha_inicio, fecha_fin)
  values (p_empleado, (p->>'tipo')::tipo_contrato, v_inicio, (p->>'fecha_fin')::date);
end;
$$;
