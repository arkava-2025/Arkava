-- Préstamos desde Somos con tope por porcentaje del salario base de la catorcena
-- (tarifa diaria vigente × días laborales de una catorcena). El porcentaje y los días
-- viven en parametros.adelantos y se cambian en admin. Lo que ya debe o tiene pedido
-- (adelantos y préstamos, no arriendos) se descuenta del cupo.

update parametros
set valor = coalesce(valor, '{}'::jsonb) || '{"porcentaje": 18, "dias_catorcena": 12}'::jsonb
where clave = 'adelantos';

-- Cupo disponible hoy para pedir: null si no hay tope por porcentaje.
create function cupo_prestamo(p_empleado uuid, p_hoy date)
returns numeric
language sql stable security invoker set search_path = public as $$
  with r as (select coalesce((select valor from parametros where clave = 'adelantos'), '{}'::jsonb) as v),
  base as (
    select t.diaria * coalesce((r.v->>'dias_catorcena')::int, 12) * (r.v->>'porcentaje')::numeric / 100 as cupo
    from r
    left join lateral (
      select diaria from tarifas where empleado_id = p_empleado and vigente_desde <= p_hoy order by vigente_desde desc limit 1
    ) t on true
    where (r.v->>'porcentaje') is not null
  ),
  deuda as (
    select coalesce(sum(case when p.estado = 'solicitado' then p.monto else s.saldo end), 0) as total
    from prestamos p join prestamos_saldos s on s.id = p.id
    where p.empleado_id = p_empleado and p.tipo in ('adelanto', 'prestamo')
      and (p.estado = 'solicitado' or (p.estado = 'activo' and s.saldo > 0))
  )
  select greatest(round(coalesce(base.cupo, 0)) - deuda.total, 0) from base, deuda;
$$;

create or replace function pedir_adelanto(p_empleado uuid, p_monto numeric, p_motivo text, p_hoy date)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_reglas jsonb := coalesce((select valor from parametros where clave = 'adelantos'), '{}');
  v_cupo numeric;
  v_id uuid;
begin
  if not coalesce((v_reglas->>'habilitados')::boolean, false) then
    raise exception 'Los préstamos desde Somos no están habilitados';
  end if;
  if p_monto <= 0 or (v_reglas->>'maximo' is not null and p_monto > (v_reglas->>'maximo')::numeric) then
    raise exception 'El monto supera el máximo permitido';
  end if;
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Cuéntanos para qué es';
  end if;
  perform pg_advisory_xact_lock(hashtext('adelanto:' || p_empleado::text));
  if (
    select count(*) from prestamos p join prestamos_saldos s on s.id = p.id
    where p.empleado_id = p_empleado and p.tipo = 'adelanto' and (p.estado = 'solicitado' or (p.estado = 'activo' and s.saldo > 0))
  ) >= coalesce((v_reglas->>'max_activos')::int, 1) then
    raise exception 'Ya tienes un préstamo en revisión o por descontar';
  end if;
  if v_reglas->>'porcentaje' is not null then
    if not exists (select 1 from tarifas where empleado_id = p_empleado and vigente_desde <= p_hoy and diaria is not null) then
      raise exception 'No tienes salario base por día registrado: pídelo a administración';
    end if;
    v_cupo := cupo_prestamo(p_empleado, p_hoy);
    if p_monto > v_cupo then
      raise exception 'Puedes pedir hasta $% en este momento', replace(to_char(v_cupo, 'FM999,999,999'), ',', '.');
    end if;
  end if;
  insert into prestamos (empleado_id, tipo, monto, cobrar_desde, motivo, origen, estado)
  values (p_empleado, 'adelanto', p_monto, p_hoy, trim(p_motivo), 'somos', 'solicitado')
  returning id into v_id;
  return v_id;
end;
$$;
