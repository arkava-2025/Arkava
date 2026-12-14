-- Ajustes de F3c tras la revisión: el vencimiento no toca a los retirados (su saldo
-- se liquida) y la liquidación primero vence lo que correspondía al año anterior.

-- Vence lo de un empleado hasta el 31 de diciembre de p_anio (por fecha contable).
create function vencer_saldo(p_empleado uuid, p_anio int)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_saldo int;
begin
  select coalesce(sum(cantidad), 0)::int into v_saldo
  from puntos_movimientos
  where empleado_id = p_empleado and not prueba and fecha_contable(referencia, creado_en) <= make_date(p_anio, 12, 31);
  if v_saldo = 0 then
    return 0;
  end if;
  insert into puntos_movimientos (empleado_id, cantidad, solicitado, tipo, regla_id, referencia, motivo, valor_pesos)
  values (p_empleado, -v_saldo, -v_saldo, 'vencimiento', (select id from puntos_reglas where codigo = 'vencimiento_anual'),
          'vencimiento:' || p_anio, format('Vencimiento anual de los puntos de %s', p_anio), valor_puntos(greatest(v_saldo, 0)));
  return v_saldo;
end;
$$;

/*
 * Vencimiento anual (corre cada noche con el año anterior; solo vence lo que quede).
 * Los retirados no vencen: su saldo se liquida. Un candado evita dos corridas a la vez.
 */
create or replace function vencer_puntos(p_anio int)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_emp uuid;
  v_n int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('vencer_puntos'));
  for v_emp in
    select m.empleado_id
    from puntos_movimientos m join empleados e on e.id = m.empleado_id
    where not m.prueba and e.estado <> 'retirado' and fecha_contable(m.referencia, m.creado_en) <= make_date(p_anio, 12, 31)
    group by m.empleado_id
    having sum(m.cantidad) <> 0
  loop
    perform 1 from empleados where id = v_emp for update;
    if vencer_saldo(v_emp, p_anio) <> 0 then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$$;

-- Liquidación al retiro: solo a un retirado; antes vence lo del año anterior que siga ahí.
create or replace function liquidar_puntos(p_empleado uuid, p_admin uuid)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_saldo int;
begin
  perform 1 from empleados where id = p_empleado and estado = 'retirado' for update;
  if not found then
    raise exception 'Solo se liquidan los puntos de un empleado retirado';
  end if;
  perform vencer_saldo(p_empleado, extract(year from now() at time zone 'America/Bogota')::int - 1);
  select coalesce(sum(cantidad), 0) into v_saldo from puntos_movimientos where empleado_id = p_empleado and not prueba;
  if v_saldo = 0 then
    return 0;
  end if;
  insert into puntos_movimientos (empleado_id, cantidad, solicitado, tipo, regla_id, referencia, motivo, valor_pesos, creado_por)
  values (p_empleado, -v_saldo, -v_saldo, 'liquidacion_retiro', (select id from puntos_reglas where codigo = 'liquidacion_retiro'),
          'retiro', 'Liquidación de puntos por retiro', valor_puntos(greatest(v_saldo, 0)), p_admin);
  return v_saldo;
end;
$$;
