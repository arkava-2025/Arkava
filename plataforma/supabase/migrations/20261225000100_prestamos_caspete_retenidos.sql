-- V2b: préstamos, adelantos y arriendos con saldo; caspete por periodo; retenidos con devolución.
-- Plan: docs/superpowers/plans/2026-12-16-plataforma-v2b-nomina.md

-- Las líneas de la colilla apuntan a lo que las originó ("prestamo:<id>", "caspete:<id>"…).
create index nomina_lineas_referencia on nomina_lineas (referencia) where referencia is not null;

-- Una colilla se puede tocar si el periodo está abierto y la de esa persona no está aprobada.
create function colilla_editable(p_periodo uuid, p_empleado uuid)
returns boolean
language sql stable security invoker set search_path = public as $$
  select exists (select 1 from nomina_periodos where id = p_periodo and estado = 'abierto')
     and not exists (select 1 from nomina_liquidaciones where periodo_id = p_periodo and empleado_id = p_empleado and estado <> 'borrador');
$$;

-- Préstamos, adelantos y arriendos: una cuenta por cobrar con saldo.
create type tipo_prestamo as enum ('adelanto', 'prestamo', 'arriendo');
create type estado_prestamo as enum ('solicitado', 'activo', 'rechazado', 'cancelado', 'anulado');
create type origen_prestamo as enum ('admin', 'somos', 'saldo_inicial');

create table prestamos (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  tipo tipo_prestamo not null,
  monto numeric(14, 2) not null check (monto > 0),
  -- Vacía = se cobra todo el saldo en la siguiente nómina; con valor = cuota fija por catorcena.
  cuota numeric(14, 2) check (cuota > 0),
  -- Se descuenta en los periodos que terminan desde esta fecha.
  cobrar_desde date not null,
  motivo text not null,
  origen origen_prestamo not null default 'admin',
  estado estado_prestamo not null default 'activo',
  creado_por uuid references usuarios_admin (id),
  resuelto_por uuid references usuarios_admin (id),
  resuelto_en timestamptz,
  comentario_admin text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index prestamos_empleado on prestamos (empleado_id, cobrar_desde);
create index prestamos_estado on prestamos (estado, creado_en);
create trigger prestamos_actualizado before update on prestamos for each row execute function tocar_actualizado_en();
alter table prestamos enable row level security;

-- Abonos por fuera de la nómina: pago aparte o condonación (siempre con motivo).
create type tipo_abono as enum ('pago', 'condonacion');

create table prestamo_abonos (
  id uuid primary key default gen_random_uuid(),
  prestamo_id uuid not null references prestamos (id),
  tipo tipo_abono not null,
  monto numeric(14, 2) not null check (monto > 0),
  fecha date not null,
  motivo text not null,
  creado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now()
);
create index prestamo_abonos_prestamo on prestamo_abonos (prestamo_id);
alter table prestamo_abonos enable row level security;

-- Saldo = monto − descuentos en colillas − abonos aparte.
create view prestamos_saldos with (security_invoker = true) as
select
  p.id,
  coalesce(d.descontado, 0) as descontado,
  coalesce(a.abonado, 0) as abonado,
  p.monto - coalesce(d.descontado, 0) - coalesce(a.abonado, 0) as saldo
from prestamos p
left join (select referencia, sum(total) as descontado from nomina_lineas where referencia like 'prestamo:%' group by referencia) d on d.referencia = 'prestamo:' || p.id
left join (select prestamo_id, sum(monto) as abonado from prestamo_abonos group by prestamo_id) a on a.prestamo_id = p.id;

create function saldo_prestamo(p_prestamo uuid)
returns numeric
language sql stable security invoker set search_path = public as $$
  select saldo from prestamos_saldos where id = p_prestamo;
$$;

create function abonar_prestamo(p_prestamo uuid, p_tipo tipo_abono, p_monto numeric, p_fecha date, p_motivo text, p_admin uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  perform 1 from prestamos where id = p_prestamo and estado = 'activo' for update;
  if not found then
    raise exception 'Solo se abona a un préstamo activo';
  end if;
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escribe el motivo';
  end if;
  if p_monto <= 0 or p_monto > saldo_prestamo(p_prestamo) then
    raise exception 'El abono debe ser mayor que cero y no pasar del saldo';
  end if;
  insert into prestamo_abonos (prestamo_id, tipo, monto, fecha, motivo, creado_por)
  values (p_prestamo, p_tipo, p_monto, p_fecha, trim(p_motivo), p_admin)
  returning id into v_id;
  return v_id;
end;
$$;

-- Anular solo si no se ha descontado en una colilla aprobada o cerrada ni tiene abonos.
create function anular_prestamo(p_prestamo uuid, p_motivo text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escribe el motivo';
  end if;
  if exists (
    select 1 from nomina_lineas n join nomina_liquidaciones l on l.id = n.liquidacion_id
    where n.referencia = 'prestamo:' || p_prestamo and l.estado <> 'borrador'
  ) or exists (select 1 from prestamo_abonos where prestamo_id = p_prestamo) then
    raise exception 'Ya tiene descuentos o abonos: condona el saldo en vez de anularlo';
  end if;
  update prestamos set estado = 'anulado', resuelto_por = p_admin, resuelto_en = now(), comentario_admin = trim(p_motivo)
  where id = p_prestamo and estado = 'activo';
  if not found then
    raise exception 'Solo se anula un préstamo activo';
  end if;
end;
$$;

-- Reglas de los adelantos que se piden desde Somos (pregunta N10: configurables).
insert into parametros (clave, valor) values ('adelantos', '{"habilitados": false, "maximo": null, "max_activos": 1}');

/*
 * El empleado pide un adelanto. Valida las reglas vigentes: habilitados, monto máximo y
 * cuántos adelantos puede tener a la vez (solicitados + activos con saldo).
 */
create function pedir_adelanto(p_empleado uuid, p_monto numeric, p_motivo text, p_hoy date)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_reglas jsonb := coalesce((select valor from parametros where clave = 'adelantos'), '{}');
  v_id uuid;
begin
  if not coalesce((v_reglas->>'habilitados')::boolean, false) then
    raise exception 'Los adelantos desde Somos no están habilitados';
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
    raise exception 'Ya tienes un adelanto en revisión o por descontar';
  end if;
  insert into prestamos (empleado_id, tipo, monto, cobrar_desde, motivo, origen, estado)
  values (p_empleado, 'adelanto', p_monto, p_hoy, trim(p_motivo), 'somos', 'solicitado')
  returning id into v_id;
  return v_id;
end;
$$;

-- Aprobar deja el adelanto activo: se cobra en la nómina que termina desde ese día.
create function resolver_adelanto(p_prestamo uuid, p_aprobar boolean, p_comentario text, p_hoy date, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not p_aprobar and coalesce(trim(p_comentario), '') = '' then
    raise exception 'Escribe por qué se rechaza';
  end if;
  update prestamos
  set estado = case when p_aprobar then 'activo'::estado_prestamo else 'rechazado'::estado_prestamo end,
      cobrar_desde = case when p_aprobar then p_hoy else cobrar_desde end,
      resuelto_por = p_admin, resuelto_en = now(), comentario_admin = nullif(trim(p_comentario), '')
  where id = p_prestamo and estado = 'solicitado';
  if not found then
    raise exception 'Esta solicitud ya fue resuelta';
  end if;
end;
$$;

create function cancelar_adelanto(p_prestamo uuid, p_empleado uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update prestamos set estado = 'cancelado' where id = p_prestamo and empleado_id = p_empleado and estado = 'solicitado';
  if not found then
    raise exception 'Solo puedes cancelar un adelanto tuyo que siga en revisión';
  end if;
end;
$$;

-- Caspete: la lista que envía la tienda, por periodo.
create table caspete_cargos (
  id uuid primary key default gen_random_uuid(),
  periodo_id uuid not null references nomina_periodos (id),
  empleado_id uuid not null references empleados (id),
  monto numeric(14, 2) not null check (monto > 0),
  detalle text not null default 'Caspete',
  cargado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now()
);
create index caspete_cargos_periodo on caspete_cargos (periodo_id, empleado_id);
alter table caspete_cargos enable row level security;

-- Carga varios cargos a la vez; si alguno es de una colilla aprobada no carga ninguno.
create function cargar_caspete(p_periodo uuid, p_filas jsonb, p_admin uuid)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_bloqueados text;
begin
  if not exists (select 1 from nomina_periodos where id = p_periodo and estado = 'abierto') then
    raise exception 'El periodo no está abierto';
  end if;
  select string_agg(distinct e.nombres || ' ' || e.apellidos, ', ') into v_bloqueados
  from jsonb_array_elements(p_filas) f join empleados e on e.id = (f->>'empleado_id')::uuid
  where not colilla_editable(p_periodo, e.id);
  if v_bloqueados is not null then
    raise exception 'Devuelve a borrador la colilla de % antes de cargarle caspete', v_bloqueados;
  end if;
  insert into caspete_cargos (periodo_id, empleado_id, monto, detalle, cargado_por)
  select p_periodo, (f->>'empleado_id')::uuid, (f->>'monto')::numeric, coalesce(nullif(trim(f->>'detalle'), ''), 'Caspete'), p_admin
  from jsonb_array_elements(p_filas) f;
  return jsonb_array_length(p_filas);
end;
$$;

create function borrar_caspete(p_cargo uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_cargo caspete_cargos%rowtype;
begin
  select * into v_cargo from caspete_cargos where id = p_cargo;
  if not found then
    raise exception 'Ese cargo ya no existe';
  end if;
  if not colilla_editable(v_cargo.periodo_id, v_cargo.empleado_id) then
    raise exception 'Solo se borra con el periodo abierto y la colilla en borrador';
  end if;
  delete from caspete_cargos where id = p_cargo;
  return v_cargo.empleado_id;
end;
$$;

-- Retenidos: lo retenido sale de las colillas; aquí van el saldo inicial y las devoluciones.
create type tipo_movimiento_retenido as enum ('saldo_inicial', 'devolucion');

create table retenidos_movimientos (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  -- Vacío = saldo sin obra identificada (viene del Excel).
  proyecto_id uuid references proyectos (id),
  tipo tipo_movimiento_retenido not null,
  monto numeric(14, 2) not null check (monto > 0),
  -- La devolución se paga como devengo en este periodo.
  periodo_id uuid references nomina_periodos (id),
  detalle text,
  creado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now(),
  constraint devolucion_con_periodo check (tipo <> 'devolucion' or periodo_id is not null)
);
create index retenidos_empleado on retenidos_movimientos (empleado_id, proyecto_id);
create index retenidos_periodo on retenidos_movimientos (periodo_id) where periodo_id is not null;
alter table retenidos_movimientos enable row level security;

-- Saldo retenido por empleado y obra (incluye lo retenido en periodos aún abiertos).
create view retenidos_saldos with (security_invoker = true) as
select empleado_id, proyecto_id, sum(retenido) as retenido, sum(inicial) as inicial, sum(devuelto) as devuelto, sum(retenido + inicial - devuelto) as saldo
from (
  select l.empleado_id, n.proyecto_id, n.total as retenido, 0::numeric as inicial, 0::numeric as devuelto
  from nomina_lineas n join nomina_liquidaciones l on l.id = n.liquidacion_id
  where n.concepto = 'retenido'
  union all
  select empleado_id, proyecto_id, 0, case when tipo = 'saldo_inicial' then monto else 0 end, case when tipo = 'devolucion' then monto else 0 end
  from retenidos_movimientos
) m
group by empleado_id, proyecto_id;

create function programar_devolucion(p_empleado uuid, p_proyecto uuid, p_periodo uuid, p_monto numeric, p_detalle text, p_admin uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  if not colilla_editable(p_periodo, p_empleado) then
    raise exception 'El periodo debe estar abierto y la colilla de la persona en borrador';
  end if;
  perform pg_advisory_xact_lock(hashtext('retenido:' || p_empleado::text));
  if p_monto <= 0 or p_monto > coalesce((select saldo from retenidos_saldos where empleado_id = p_empleado and proyecto_id is not distinct from p_proyecto), 0) then
    raise exception 'La devolución debe ser mayor que cero y no pasar del saldo retenido de esa obra';
  end if;
  insert into retenidos_movimientos (empleado_id, proyecto_id, tipo, monto, periodo_id, detalle, creado_por)
  values (p_empleado, p_proyecto, 'devolucion', p_monto, p_periodo, nullif(trim(p_detalle), ''), p_admin)
  returning id into v_id;
  return v_id;
end;
$$;

create function borrar_devolucion(p_movimiento uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_mov retenidos_movimientos%rowtype;
begin
  select * into v_mov from retenidos_movimientos where id = p_movimiento and tipo = 'devolucion';
  if not found then
    raise exception 'Esa devolución ya no existe';
  end if;
  if not colilla_editable(v_mov.periodo_id, v_mov.empleado_id) then
    raise exception 'Solo se borra con el periodo abierto y la colilla en borrador';
  end if;
  delete from retenidos_movimientos where id = p_movimiento;
  return v_mov.empleado_id;
end;
$$;
