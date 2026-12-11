-- F2c: revisión de marcaciones, medición de avances y novedades desde admin.
-- Decisiones: plan F2c (2026-12-11).

-- Reordena entrada/salida de un empleado en un día: la más temprana no
-- rechazada es la entrada, la siguiente la salida.
create function reordenar_marcaciones(p_empleado uuid, p_fecha date)
returns void
language sql security invoker set search_path = public as $$
  update marcaciones m
  set tipo = case when o.rn = 1 then 'entrada'::tipo_marcacion else 'salida'::tipo_marcacion end
  from (
    select x.id, row_number() over (order by x.hora, x.recibida_en) as rn
    from marcaciones x
    where x.empleado_id = p_empleado and x.fecha = p_fecha and x.estado <> 'rechazada'
  ) o
  where m.id = o.id;
$$;

-- Aprobar o rechazar una marcación (típicamente las hechas sin internet).
create function revisar_marcacion(p_id uuid, p_estado estado_marcacion, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v marcaciones%rowtype;
begin
  if p_estado not in ('valida', 'rechazada') then
    raise exception 'Estado de revisión inválido';
  end if;
  select * into v from marcaciones where id = p_id;
  if not found then
    raise exception 'La marcación no existe';
  end if;
  perform 1 from empleados where id = v.empleado_id for update;

  if p_estado = 'valida' and v.estado = 'rechazada' and (
    select count(*) from marcaciones
    where empleado_id = v.empleado_id and fecha = v.fecha and estado <> 'rechazada'
  ) >= 2 then
    raise exception 'Ese día ya tiene entrada y salida; rechaza primero la que sobra';
  end if;

  update marcaciones set estado = p_estado, revisada_por = p_admin, revisada_en = now() where id = p_id;
  perform reordenar_marcaciones(v.empleado_id, v.fecha);
end;
$$;

-- Medir un avance: tolerancia exacta. Copia el valor unitario de la obra si aún no lo tiene.
create function medir_avance(p_id uuid, p_cantidad numeric, p_nota text, p_admin uuid)
returns estado_avance
language plpgsql security invoker set search_path = public as $$
declare
  v_estado estado_avance;
  v_reportada numeric;
begin
  select estado, cantidad_reportada into v_estado, v_reportada from avances where id = p_id for update;
  if not found then
    raise exception 'El avance no existe';
  end if;
  if v_estado in ('rechazado', 'liquidado') then
    raise exception 'Un avance rechazado o liquidado no se mide';
  end if;
  if p_cantidad is null or p_cantidad < 0 then
    raise exception 'Escribe la cantidad medida';
  end if;

  v_estado := case when round(p_cantidad, 2) = v_reportada then 'medido'::estado_avance else 'con_diferencia'::estado_avance end;
  update avances a
  set cantidad_medida = p_cantidad,
      nota_medicion = nullif(trim(p_nota), ''),
      medido_por = p_admin,
      medido_en = now(),
      valor_unitario = coalesce(a.valor_unitario, (select pa.valor_unitario from proyecto_actividades pa where pa.id = a.proyecto_actividad_id)),
      estado = v_estado
  where a.id = p_id;
  return v_estado;
end;
$$;

-- Rechazar = trabajo no hecho o mal hecho: no se paga.
create function rechazar_avance(p_id uuid, p_nota text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if coalesce(trim(p_nota), '') = '' then
    raise exception 'Escribe por qué se rechaza';
  end if;
  update avances
  set estado = 'rechazado', nota_medicion = trim(p_nota), medido_por = p_admin, medido_en = now()
  where id = p_id and estado not in ('liquidado');
  if not found then
    raise exception 'El avance no existe o ya está liquidado';
  end if;
end;
$$;

create function resolver_novedad(p_id uuid, p_estado estado_novedad, p_resolucion text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if p_estado not in ('resuelta', 'descartada') then
    raise exception 'Estado inválido';
  end if;
  if coalesce(trim(p_resolucion), '') = '' then
    raise exception 'Escribe cómo se resolvió';
  end if;
  update novedades set estado = p_estado, resolucion = trim(p_resolucion), resuelta_por = p_admin where id = p_id;
  if not found then
    raise exception 'La novedad no existe';
  end if;
end;
$$;
