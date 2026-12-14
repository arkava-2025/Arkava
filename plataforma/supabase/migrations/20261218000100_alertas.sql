-- F3c: alertas, aviso de llamados con hecho corregido, liquidación al retiro y vencimiento.
-- Plan: docs/superpowers/plans/2026-12-13-plataforma-f3c-alertas.md

create type estado_alerta as enum ('nueva', 'vista', 'atendida', 'retirada');

create table alertas_reglas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  descripcion text,
  umbral int not null check (umbral between 1 and 31),
  activa boolean not null default true
);
insert into alertas_reglas (codigo, nombre, descripcion, umbral) values
  ('tardanzas_mes', 'Tardanzas en el mes', 'Llegadas tarde con resta de puntos en el mismo mes', 5),
  ('ausencias_mes', 'Ausencias en el mes', 'Días sin presentarse y sin permiso en el mismo mes', 3),
  ('sin_salida_mes', 'Sin marcar salida en el mes', 'Jornadas sin marcación de salida en el mismo mes', 3),
  ('avances_diferencia_mes', 'Avances reportados de más en el mes', 'Avances medidos por debajo de lo reportado, por encargado', 2);
alter table alertas_reglas enable row level security;

create table alertas (
  id uuid primary key default gen_random_uuid(),
  regla_id uuid not null references alertas_reglas (id),
  empleado_id uuid not null references empleados (id),
  periodo text not null check (periodo ~ '^[0-9]{4}-[0-9]{2}$'),
  conteo int not null,
  estado estado_alerta not null default 'nueva',
  nota text,
  atendida_por uuid references usuarios_admin (id),
  atendida_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (regla_id, empleado_id, periodo)
);
create index alertas_estado on alertas (estado, periodo desc);
create trigger alertas_actualizado before update on alertas for each row execute function tocar_actualizado_en();
alter table alertas enable row level security;

-- Conteos del mes por regla activa y empleado.
create function conteos_alertas(p_desde date, p_hasta date)
returns table (regla_id uuid, empleado_id uuid, conteo int, umbral int)
language sql stable security invoker set search_path = public as $$
  with x as (
    select 'tardanzas_mes' as codigo, n.empleado_id, count(*)::int as conteo
    from novedades n
    where n.tipo = 'tardanza' and n.origen = 'sistema' and n.estado <> 'descartada'
      and n.fecha >= p_desde and n.fecha < p_hasta and n.empleado_id is not null
    group by n.empleado_id
    union all
    select 'ausencias_mes', n.empleado_id, count(distinct n.fecha)::int
    from novedades n
    where n.tipo = 'ausencia' and n.estado <> 'descartada'
      and n.fecha >= p_desde and n.fecha < p_hasta and n.empleado_id is not null
    group by n.empleado_id
    union all
    select 'sin_salida_mes', n.empleado_id, count(*)::int
    from novedades n
    where n.tipo = 'sin_salida' and n.origen = 'sistema' and n.estado <> 'descartada'
      and n.fecha >= p_desde and n.fecha < p_hasta and n.empleado_id is not null
    group by n.empleado_id
    union all
    select 'avances_diferencia_mes', a.reportado_por, count(*)::int
    from avances a
    where a.diferencia > 0 and a.estado <> 'rechazado' and a.fecha >= p_desde and a.fecha < p_hasta
    group by a.reportado_por
  )
  select r.id, x.empleado_id, x.conteo, r.umbral
  from x join alertas_reglas r on r.codigo = x.codigo
  where r.activa;
$$;

/*
 * Evalúa las alertas de un mes. Idempotente: crea la alerta al llegar al umbral,
 * actualiza el conteo, la retira si baja del umbral (si nadie la atendió) y la
 * reabre si vuelve a subir. Las atendidas solo actualizan el conteo.
 */
create function evaluar_alertas(p_mes date)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_desde date := date_trunc('month', p_mes)::date;
  v_hasta date := (date_trunc('month', p_mes) + interval '1 month')::date;
  v_periodo text := to_char(p_mes, 'YYYY-MM');
begin
  create temp table _conteos on commit drop as select * from conteos_alertas(v_desde, v_hasta);

  insert into alertas (regla_id, empleado_id, periodo, conteo)
  select c.regla_id, c.empleado_id, v_periodo, c.conteo from _conteos c where c.conteo >= c.umbral
  on conflict (regla_id, empleado_id, periodo) do update
  set conteo = excluded.conteo,
      estado = case when alertas.estado = 'retirada' then 'nueva'::estado_alerta else alertas.estado end
  where alertas.conteo <> excluded.conteo or alertas.estado = 'retirada';

  -- Las que ya no llegan al umbral: se actualiza el conteo y, si nadie las atendió, se retiran.
  update alertas a
  set conteo = coalesce(c.conteo, 0),
      estado = case when a.estado in ('nueva', 'vista') then 'retirada'::estado_alerta else a.estado end
  from alertas_reglas r, alertas a2
  left join _conteos c on c.regla_id = a2.regla_id and c.empleado_id = a2.empleado_id
  where a2.id = a.id and r.id = a.regla_id and r.activa and a.periodo = v_periodo and a.estado <> 'retirada'
    and coalesce(c.conteo, 0) < r.umbral
    and (a.estado in ('nueva', 'vista') or a.conteo <> coalesce(c.conteo, 0));

  drop table _conteos;
end;
$$;

create function atender_alerta(p_id uuid, p_nota text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update alertas set estado = 'atendida', nota = nullif(trim(p_nota), ''), atendida_por = p_admin, atendida_en = now()
  where id = p_id and estado in ('nueva', 'vista');
  if not found then
    raise exception 'Solo se atiende una alerta nueva o vista';
  end if;
end;
$$;

-- Llamados emitidos o firmados cuyo hecho ya no aplica (se corrigió el día).
alter table llamados_atencion add column hecho_corregido boolean not null default false;

create or replace function retirar_llamados(p_empleado uuid, p_referencia text, p_vigentes text[])
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update llamados_atencion
  set estado = 'anulado', anulado_en = now(), motivo_anulacion = 'Corregido por el sistema'
  where empleado_id = p_empleado and referencia = p_referencia and origen = 'sistema' and estado = 'pendiente'
    and not (motivo::text = any (p_vigentes));
  update llamados_atencion set hecho_corregido = true
  where empleado_id = p_empleado and referencia = p_referencia and origen = 'sistema' and estado in ('emitido', 'firmado')
    and not hecho_corregido and not (motivo::text = any (p_vigentes));
end;
$$;

create or replace function proponer_llamado(p_empleado uuid, p_fecha date, p_motivo motivo_llamado, p_referencia text, p_descripcion text)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_actualizado boolean;
begin
  update llamados_atencion
  set descripcion = case when editado_por is null then p_descripcion else descripcion end,
      estado = 'pendiente',
      anulado_por = null,
      anulado_en = null,
      motivo_anulacion = null
  where empleado_id = p_empleado and motivo = p_motivo and referencia = p_referencia and origen = 'sistema'
    and (estado = 'pendiente' or (estado = 'anulado' and anulado_por is null));
  v_actualizado := found;
  -- Si el hecho vuelve, un emitido o firmado deja de estar marcado como corregido.
  update llamados_atencion set hecho_corregido = false
  where empleado_id = p_empleado and motivo = p_motivo and referencia = p_referencia and origen = 'sistema'
    and estado in ('emitido', 'firmado') and hecho_corregido;
  if not v_actualizado and not exists (
    select 1 from llamados_atencion where empleado_id = p_empleado and motivo = p_motivo and referencia = p_referencia and origen = 'sistema'
  ) then
    insert into llamados_atencion (empleado_id, fecha, motivo, origen, referencia, descripcion)
    values (p_empleado, p_fecha, p_motivo, 'sistema', p_referencia, p_descripcion);
  end if;
end;
$$;

-- Puntos: valor en pesos de lo liquidado o vencido, y fecha a la que pertenece cada movimiento.
alter table puntos_movimientos add column valor_pesos numeric(14, 2);

create function fecha_contable(p_referencia text, p_creado timestamptz)
returns date
language sql immutable set search_path = public as $$
  select case
    when p_referencia like 'jornada:%' then substr(p_referencia, 9)::date
    when p_referencia like 'vencimiento:%' then make_date(substr(p_referencia, 13, 4)::int, 12, 31)
    else (p_creado at time zone 'America/Bogota')::date
  end;
$$;

-- Liquidación del saldo real (al retiro). Un saldo negativo se cierra en cero sin valor.
create function liquidar_puntos(p_empleado uuid, p_admin uuid)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_saldo int;
begin
  perform 1 from empleados where id = p_empleado for update;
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

/*
 * Vencimiento anual: deja en cero lo acumulado hasta el 31 de diciembre de p_anio
 * (por fecha contable). Se puede correr varias veces: solo vence lo que quede,
 * por ejemplo una corrección de diciembre que llegó en enero.
 */
create function vencer_puntos(p_anio int)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_fin date := make_date(p_anio, 12, 31);
  v_n int;
begin
  insert into puntos_movimientos (empleado_id, cantidad, solicitado, tipo, regla_id, referencia, motivo, valor_pesos)
  select s.empleado_id, -s.saldo, -s.saldo, 'vencimiento', (select id from puntos_reglas where codigo = 'vencimiento_anual'),
         'vencimiento:' || p_anio, format('Vencimiento anual de los puntos de %s', p_anio), valor_puntos(greatest(s.saldo, 0))
  from (
    select empleado_id, sum(cantidad)::int as saldo
    from puntos_movimientos
    where not prueba and fecha_contable(referencia, creado_en) <= v_fin
    group by empleado_id
    having sum(cantidad) <> 0
  ) s;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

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

    -- Una asignación que empezaría después del retiro nunca aplicó.
    delete from asignaciones where empleado_id = p_empleado and desde > p_fecha;
    update asignaciones
    set hasta = least(coalesce(hasta, p_fecha), p_fecha)
    where empleado_id = p_empleado and (hasta is null or hasta > p_fecha);

    -- F3c: el saldo de puntos se liquida (lo paga la última nómina).
    perform liquidar_puntos(p_empleado, null);
  else
    update empleados set estado = p_estado, sesion_version = sesion_version + 1 where id = p_empleado;
  end if;
end;
$$;
