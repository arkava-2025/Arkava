/*
 * Correcciones de la nómina V2a (revisión):
 *   - guardar_liquidacion: candado por persona y periodo (dos recálculos a la vez no
 *     chocan) y cantidad redondeada a 3 decimales antes de calcular el total.
 *   - limpiar_liquidaciones_vacias: a las colillas en borrador que ya no tienen cálculo
 *     les quita las líneas automáticas y los avisos viejos (antes se quedaban pagando).
 *   - agregar_linea_manual: el concepto debe existir y ser de la clase elegida.
 *   - aprobar_liquidacion: no se aprueba una colilla con neto negativo.
 */

create or replace function guardar_liquidacion(p_periodo uuid, p_empleado uuid, p_meta jsonb, p_lineas jsonb)
returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  v_liq nomina_liquidaciones%rowtype;
begin
  if not exists (select 1 from nomina_periodos where id = p_periodo and estado = 'abierto') then
    raise exception 'El periodo no está abierto';
  end if;
  perform pg_advisory_xact_lock(hashtext('nomina:' || p_periodo::text || ':' || p_empleado::text));
  select * into v_liq from nomina_liquidaciones where periodo_id = p_periodo and empleado_id = p_empleado for update;
  if found and v_liq.estado <> 'borrador' then
    return false;
  end if;
  if not found then
    insert into nomina_liquidaciones (periodo_id, empleado_id, tipo_pago, tipo_contrato)
    values (p_periodo, p_empleado, (p_meta->>'tipo_pago')::tipo_pago, (p_meta->>'tipo_contrato')::tipo_contrato)
    returning * into v_liq;
  end if;
  update nomina_liquidaciones
  set tipo_pago = (p_meta->>'tipo_pago')::tipo_pago, tipo_contrato = (p_meta->>'tipo_contrato')::tipo_contrato, avisos = coalesce(p_meta->'avisos', '[]')
  where id = v_liq.id;
  delete from nomina_lineas where liquidacion_id = v_liq.id and origen = 'auto';
  insert into nomina_lineas (liquidacion_id, clase, concepto, proyecto_id, detalle, unidad, cantidad, valor_unitario, total, origen, referencia)
  select v_liq.id, (l->>'clase')::clase_linea, l->>'concepto', nullif(l->>'proyecto_id', '')::uuid, l->>'detalle', coalesce(l->>'unidad', 'UND'),
         round((l->>'cantidad')::numeric, 3), (l->>'valor_unitario')::numeric,
         round(round((l->>'cantidad')::numeric, 3) * (l->>'valor_unitario')::numeric, 0), 'auto', l->>'referencia'
  from jsonb_array_elements(p_lineas) l;
  perform nomina_totales(v_liq.id);
  return true;
end;
$$;

-- Tras recalcular: las colillas en borrador de quien ya no tiene cálculo pierden sus líneas
-- automáticas y sus avisos; si no les queda ninguna línea manual, se borran.
create or replace function limpiar_liquidaciones_vacias(p_periodo uuid, p_empleados uuid[])
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  for v_id in
    select l.id from nomina_liquidaciones l
    where l.periodo_id = p_periodo and l.estado = 'borrador' and not (l.empleado_id = any (p_empleados))
  loop
    delete from nomina_lineas where liquidacion_id = v_id and origen = 'auto';
    if exists (select 1 from nomina_lineas where liquidacion_id = v_id) then
      update nomina_liquidaciones set avisos = '[]' where id = v_id;
      perform nomina_totales(v_id);
    else
      delete from nomina_liquidaciones where id = v_id;
    end if;
  end loop;
  update nomina_periodos p set
    devengado = coalesce((select sum(devengado) from nomina_liquidaciones where periodo_id = p.id), 0),
    deducciones = coalesce((select sum(deducciones) from nomina_liquidaciones where periodo_id = p.id), 0),
    neto = coalesce((select sum(neto) from nomina_liquidaciones where periodo_id = p.id), 0),
    personas = (select count(*) from nomina_liquidaciones where periodo_id = p.id),
    calculado_en = now()
  where p.id = p_periodo;
end;
$$;

create or replace function agregar_linea_manual(p_liquidacion uuid, p_clase clase_linea, p_concepto text, p_detalle text, p_unidad text, p_cantidad numeric, p_valor numeric, p_admin uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
  v_cantidad numeric := round(p_cantidad, 3);
begin
  if not exists (
    select 1 from nomina_liquidaciones l join nomina_periodos p on p.id = l.periodo_id
    where l.id = p_liquidacion and l.estado = 'borrador' and p.estado = 'abierto'
  ) then
    raise exception 'Solo se agregan líneas a una colilla en borrador';
  end if;
  if not exists (select 1 from nomina_conceptos where codigo = p_concepto and clase = p_clase) then
    raise exception 'El concepto no corresponde a un %', case when p_clase = 'devengo' then 'devengo' else 'descuento' end;
  end if;
  if coalesce(trim(p_detalle), '') = '' then
    raise exception 'Escribe el detalle';
  end if;
  if v_cantidad <= 0 or p_valor < 0 then
    raise exception 'Cantidad o valor inválidos';
  end if;
  insert into nomina_lineas (liquidacion_id, clase, concepto, detalle, unidad, cantidad, valor_unitario, total, origen, creado_por)
  values (p_liquidacion, p_clase, p_concepto, trim(p_detalle), coalesce(nullif(trim(p_unidad), ''), 'UND'), v_cantidad, p_valor, round(v_cantidad * p_valor, 0), 'manual', p_admin)
  returning id into v_id;
  perform nomina_totales(p_liquidacion);
  return v_id;
end;
$$;

create or replace function aprobar_liquidacion(p_liquidacion uuid, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if exists (select 1 from nomina_liquidaciones where id = p_liquidacion and neto < 0) then
    raise exception 'El neto es negativo: ajusta los descuentos antes de aprobar';
  end if;
  update nomina_liquidaciones l set estado = 'aprobada', aprobada_por = p_admin, aprobada_en = now()
  from nomina_periodos p
  where l.id = p_liquidacion and l.estado = 'borrador' and p.id = l.periodo_id and p.estado = 'abierto';
  if not found then
    raise exception 'Solo se aprueba una colilla en borrador de un periodo abierto';
  end if;
end;
$$;
