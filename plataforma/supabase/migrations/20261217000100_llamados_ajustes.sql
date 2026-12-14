-- Ajustes de F3b tras la revisión: descripción editable por admin y avance inflado legible.

alter table llamados_atencion add column editado_por uuid references usuarios_admin (id);

-- El cierre ya no reescribe la descripción que admin corrigió.
create or replace function proponer_llamado(p_empleado uuid, p_fecha date, p_motivo motivo_llamado, p_referencia text, p_descripcion text)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update llamados_atencion
  set descripcion = case when editado_por is null then p_descripcion else descripcion end,
      estado = 'pendiente',
      anulado_por = null,
      anulado_en = null,
      motivo_anulacion = null
  where empleado_id = p_empleado and motivo = p_motivo and referencia = p_referencia and origen = 'sistema'
    and (estado = 'pendiente' or (estado = 'anulado' and anulado_por is null));
  if not found and not exists (
    select 1 from llamados_atencion where empleado_id = p_empleado and motivo = p_motivo and referencia = p_referencia and origen = 'sistema'
  ) then
    insert into llamados_atencion (empleado_id, fecha, motivo, origen, referencia, descripcion)
    values (p_empleado, p_fecha, p_motivo, 'sistema', p_referencia, p_descripcion);
  end if;
end;
$$;

-- Admin corrige la descripción antes de emitir (es lo que dirá el memorando).
create function editar_llamado(p_id uuid, p_descripcion text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if coalesce(trim(p_descripcion), '') = '' then
    raise exception 'Describe el hecho';
  end if;
  update llamados_atencion set descripcion = trim(p_descripcion), editado_por = p_admin
  where id = p_id and estado = 'pendiente';
  if not found then
    raise exception 'Solo se edita un llamado pendiente';
  end if;
end;
$$;

-- Número con coma decimal y sin ceros sobrantes (40,5 / 30).
create function numero_co(p numeric)
returns text
language sql immutable set search_path = public as $$
  select replace(trim_scale(p)::text, '.', ',');
$$;

create or replace function medir_avance(p_id uuid, p_cantidad numeric, p_nota text, p_admin uuid)
returns estado_avance
language plpgsql security invoker set search_path = public as $$
declare
  v_estado estado_avance;
  v_reportada numeric;
  v_encargado uuid;
  v_fecha date;
  v_medida numeric := round(p_cantidad, 2);
  v_ref text := 'avance:' || p_id;
  v_act record;
begin
  select estado, cantidad_reportada, reportado_por, fecha into v_estado, v_reportada, v_encargado, v_fecha from avances where id = p_id for update;
  if not found then
    raise exception 'El avance no existe';
  end if;
  if v_estado in ('rechazado', 'liquidado') then
    raise exception 'Un avance rechazado o liquidado no se mide';
  end if;
  if p_cantidad is null or p_cantidad < 0 then
    raise exception 'Escribe la cantidad medida';
  end if;

  v_estado := case when v_medida = v_reportada then 'medido'::estado_avance else 'con_diferencia'::estado_avance end;
  update avances a
  set cantidad_medida = p_cantidad,
      nota_medicion = nullif(trim(p_nota), ''),
      medido_por = p_admin,
      medido_en = now(),
      valor_unitario = coalesce(a.valor_unitario, (select pa.valor_unitario from proyecto_actividades pa where pa.id = a.proyecto_actividad_id)),
      estado = v_estado
  where a.id = p_id;

  if v_medida < v_reportada then
    select ac.nombre, ac.unidad::text as unidad, nullif(trim(pa.descripcion), '') as detalle, p.nombre as obra into v_act
    from avances a
    join proyecto_actividades pa on pa.id = a.proyecto_actividad_id
    join actividades ac on ac.id = pa.actividad_id
    join proyectos p on p.id = pa.proyecto_id
    where a.id = p_id;
    perform proponer_llamado(v_encargado, v_fecha, 'avance_inflado', v_ref,
      format('Reportó %s %s de %s%s en la obra %s el %s y se midieron %s %s: %s %s de más.',
        numero_co(v_reportada), v_act.unidad, v_act.nombre, coalesce(' (' || v_act.detalle || ')', ''), v_act.obra, to_char(v_fecha, 'DD/MM/YYYY'),
        numero_co(v_medida), v_act.unidad, numero_co(v_reportada - v_medida), v_act.unidad));
    perform retirar_llamados(v_encargado, v_ref, array['avance_inflado']);
  else
    perform retirar_llamados(v_encargado, v_ref, '{}');
  end if;
  return v_estado;
end;
$$;
