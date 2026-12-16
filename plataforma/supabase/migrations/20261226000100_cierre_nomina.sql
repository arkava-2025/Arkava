-- V2c: cierre de la catorcena y marca de pagado.
-- Plan: docs/superpowers/plans/2026-12-16-plataforma-v2c-nomina.md

-- Cuenta a la que se paga, tal como estaba al cerrar (los archivos de pago salen de aquí).
alter table nomina_liquidaciones
  add column pago_banco banco,
  add column pago_tipo_cuenta tipo_cuenta,
  add column pago_numero text;

/*
 * Cierra el periodo: exige todas las colillas aprobadas y sin neto negativo; las deja
 * cerradas con la cuenta de pago del momento y marca liquidados los avances pagados.
 * Después nada se edita: un error se corrige en el periodo siguiente.
 */
create function cerrar_periodo(p_periodo uuid, p_admin uuid)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_borradores int;
  v_total int;
begin
  perform 1 from nomina_periodos where id = p_periodo and estado = 'abierto' for update;
  if not found then
    raise exception 'Solo se cierra un periodo abierto';
  end if;
  select count(*), count(*) filter (where estado = 'borrador') into v_total, v_borradores from nomina_liquidaciones where periodo_id = p_periodo;
  if v_total = 0 then
    raise exception 'El periodo no tiene colillas';
  end if;
  if v_borradores > 0 then
    raise exception 'Faltan % colillas por aprobar', v_borradores;
  end if;
  if exists (select 1 from nomina_liquidaciones where periodo_id = p_periodo and neto < 0) then
    raise exception 'Hay colillas con neto negativo';
  end if;

  update nomina_liquidaciones l
  set estado = 'cerrada', pago_banco = c.banco, pago_tipo_cuenta = c.tipo_cuenta, pago_numero = c.numero
  from nomina_liquidaciones x left join cuentas_pago c on c.empleado_id = x.empleado_id
  where x.id = l.id and l.periodo_id = p_periodo;

  update avances set estado = 'liquidado'
  where estado in ('medido', 'con_diferencia')
    and id in (
      select substring(n.referencia from 8)::uuid
      from nomina_lineas n join nomina_liquidaciones l on l.id = n.liquidacion_id
      where l.periodo_id = p_periodo and n.referencia like 'avance:%'
    );

  update nomina_periodos p set
    estado = 'cerrado', cerrado_por = p_admin, cerrado_en = now(),
    devengado = coalesce((select sum(devengado) from nomina_liquidaciones where periodo_id = p.id), 0),
    deducciones = coalesce((select sum(deducciones) from nomina_liquidaciones where periodo_id = p.id), 0),
    neto = coalesce((select sum(neto) from nomina_liquidaciones where periodo_id = p.id), 0),
    personas = v_total
  where p.id = p_periodo;
  return v_total;
end;
$$;

create function marcar_pagado(p_periodo uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update nomina_periodos set estado = 'pagado', pagado_en = now() where id = p_periodo and estado = 'cerrado';
  if not found then
    raise exception 'Solo se marca pagado un periodo cerrado';
  end if;
end;
$$;
