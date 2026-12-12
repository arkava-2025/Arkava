-- F3a: motor de jornada y puntos. Plan: docs/superpowers/plans/2026-12-12-plataforma-f3a-motor.md

-- Hora de salida del sábado, propia de cada obra (decidido 2026-12-11).
alter table proyectos
  add column hora_salida_sabado time not null default '12:00',
  add constraint proyectos_salida_sabado check (hora_salida_sabado > hora_entrada);

-- Permisos (modelo §7). En F3 los registra admin ya aprobados; en F4 el empleado los solicita.
create type tipo_permiso as enum ('dias', 'salida_temprana', 'llegada_tarde');
create type estado_solicitud as enum ('pendiente', 'aprobada', 'rechazada', 'cancelada');

create table permisos (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  tipo tipo_permiso not null,
  fecha_inicio date not null,
  fecha_fin date not null,
  hora time,
  motivo text not null,
  remunerado boolean not null default false,
  estado estado_solicitud not null default 'pendiente',
  origen text not null check (origen in ('admin', 'empleado')),
  resuelta_por uuid references usuarios_admin (id),
  resuelta_en timestamptz,
  comentario_admin text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint permisos_fechas check (fecha_fin >= fecha_inicio)
);
create index permisos_empleado_fechas on permisos (empleado_id, fecha_inicio, fecha_fin);
create trigger permisos_actualizado before update on permisos for each row execute function tocar_actualizado_en();
alter table permisos enable row level security;

-- Parámetros generales (fecha de arranque de los puntos, firmante del memorando…).
create table parametros (
  clave text primary key,
  valor jsonb,
  actualizado_en timestamptz not null default now()
);
insert into parametros (clave, valor) values ('puntos_arranque', 'null'), ('firmante_memorando', '""');
alter table parametros enable row level security;

-- Puntos (modelo §6): una cuenta de movimientos; el saldo es la suma.
create type tipo_regla as enum ('automatica', 'manual');
create type tipo_movimiento as enum ('acumulacion', 'penalizacion', 'canje', 'reverso', 'ajuste', 'vencimiento', 'liquidacion_retiro');

create table puntos_reglas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  descripcion text,
  puntos int not null,
  tope int,
  tipo tipo_regla not null,
  activa boolean not null default true
);
insert into puntos_reglas (codigo, nombre, descripcion, puntos, tope, tipo) values
  ('puntualidad_diaria', 'Llegada a tiempo', 'Entrada hasta el corte de puntos y salida marcada', 10, null, 'automatica'),
  ('tardanza_minuto', 'Tardanza', 'Por minuto después del corte de tardanza', -1, 10, 'automatica'),
  ('salida_temprana_minuto', 'Salida temprana', 'Por minuto antes de la hora de salida, sin permiso', -1, 10, 'automatica'),
  ('ajuste_manual', 'Ajuste de administración', 'Con motivo obligatorio', 0, null, 'manual'),
  ('vencimiento_anual', 'Vencimiento anual', 'El saldo vence el 31 de diciembre', 0, null, 'automatica'),
  ('liquidacion_retiro', 'Liquidación por retiro', 'El saldo se paga en la última nómina', 0, null, 'automatica');

create table puntos_escala (
  id uuid primary key default gen_random_uuid(),
  desde int not null,
  hasta int not null,
  valor_por_punto numeric(14, 2) not null check (valor_por_punto > 0),
  vigente_desde date not null default '2026-01-01',
  constraint escala_rango check (hasta >= desde)
);
insert into puntos_escala (desde, hasta, valor_por_punto) values (1, 800, 150), (801, 1600, 300), (1601, 2400, 500);

create table puntos_movimientos (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  cantidad int not null,
  -- Lo que pidió la regla antes del tope de 2.400 (para no recalcular en vano).
  solicitado int,
  tipo tipo_movimiento not null,
  regla_id uuid references puntos_reglas (id),
  referencia text,
  motivo text,
  prueba boolean not null default false,
  anulado_por uuid references puntos_movimientos (id),
  creado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now()
);
create index puntos_movimientos_empleado on puntos_movimientos (empleado_id, prueba);
-- La misma jornada nunca da (o quita) puntos dos veces por la misma regla.
create unique index puntos_jornada_unica on puntos_movimientos (empleado_id, regla_id, referencia)
  where anulado_por is null and tipo in ('acumulacion', 'penalizacion');

alter table puntos_reglas enable row level security;
alter table puntos_escala enable row level security;
alter table puntos_movimientos enable row level security;

create view puntos_saldos with (security_invoker = true) as
select empleado_id,
       coalesce(sum(cantidad) filter (where not prueba), 0) as saldo,
       coalesce(sum(cantidad) filter (where prueba), 0) as saldo_prueba
from puntos_movimientos
group by empleado_id;

-- Valor en pesos de un saldo con la escala por tramos.
create function valor_puntos(p_puntos int)
returns numeric
language sql stable security invoker set search_path = public as $$
  select coalesce(sum(greatest(0, least(p_puntos, e.hasta) - (e.desde - 1)) * e.valor_por_punto), 0)
  from puntos_escala e
  where p_puntos > 0;
$$;

-- Novedades del sistema: una por empleado, día y tipo.
create unique index novedades_sistema_unica on novedades (empleado_id, fecha, tipo) where origen = 'sistema';

/*
 * Aplica el resultado de varias jornadas (lote del cierre). Idempotente:
 * - Movimientos: si lo vigente coincide con lo pedido, no hace nada; si cambió,
 *   crea un reverso del anterior y el nuevo movimiento. Nunca edita ni borra.
 * - Tope 2.400: una acumulación suma solo lo que cabe en el saldo de ese momento.
 * - Novedades del sistema: crea las que falten (una ausencia que ya reportó el
 *   encargado no se repite) y descarta las abiertas que ya no aplican.
 */
create function aplicar_jornadas(p jsonb)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  d jsonb;
  v_emp uuid;
  v_fecha date;
  v_ref text;
  v_prueba boolean;
  v_regla record;
  v_objetivo int;
  v_actual puntos_movimientos%rowtype;
  v_reverso uuid;
  v_saldo int;
  v_tipos text[];
  t text;
begin
  for d in select * from jsonb_array_elements(p) loop
    v_emp := (d->>'empleado')::uuid;
    v_fecha := (d->>'fecha')::date;
    v_ref := 'jornada:' || v_fecha;
    v_prueba := coalesce((d->>'prueba')::boolean, false);
    perform 1 from empleados where id = v_emp for update;

    for v_regla in select id, codigo from puntos_reglas where codigo in ('puntualidad_diaria', 'tardanza_minuto', 'salida_temprana_minuto') loop
      select coalesce(sum((m->>'cantidad')::int), 0) into v_objetivo
      from jsonb_array_elements(coalesce(d->'movimientos', '[]')) m
      where m->>'regla' = v_regla.codigo;

      select * into v_actual from puntos_movimientos
      where empleado_id = v_emp and regla_id = v_regla.id and referencia = v_ref
        and anulado_por is null and tipo in ('acumulacion', 'penalizacion');

      if found and v_actual.solicitado = v_objetivo and v_actual.prueba = v_prueba then
        continue;
      end if;

      if found then
        insert into puntos_movimientos (empleado_id, cantidad, solicitado, tipo, regla_id, referencia, motivo, prueba)
        values (v_emp, -v_actual.cantidad, 0, 'reverso', v_regla.id, v_ref, 'Recálculo de la jornada', v_actual.prueba)
        returning id into v_reverso;
        update puntos_movimientos set anulado_por = v_reverso where id = v_actual.id;
      end if;

      if v_objetivo <> 0 then
        if v_objetivo > 0 then
          select coalesce(sum(cantidad), 0) into v_saldo from puntos_movimientos where empleado_id = v_emp and prueba = v_prueba;
          insert into puntos_movimientos (empleado_id, cantidad, solicitado, tipo, regla_id, referencia, prueba)
          values (v_emp, least(v_objetivo, greatest(2400 - v_saldo, 0)), v_objetivo, 'acumulacion', v_regla.id, v_ref, v_prueba);
        else
          insert into puntos_movimientos (empleado_id, cantidad, solicitado, tipo, regla_id, referencia, prueba)
          values (v_emp, v_objetivo, v_objetivo, 'penalizacion', v_regla.id, v_ref, v_prueba);
        end if;
      end if;
    end loop;

    select coalesce(array_agg(n->>'tipo'), '{}') into v_tipos from jsonb_array_elements(coalesce(d->'novedades', '[]')) n;

    foreach t in array v_tipos loop
      if exists (select 1 from novedades where empleado_id = v_emp and fecha = v_fecha and tipo = t::tipo_novedad and origen = 'sistema') then
        update novedades set estado = 'abierta', resolucion = null
        where empleado_id = v_emp and fecha = v_fecha and tipo = t::tipo_novedad and origen = 'sistema'
          and estado = 'descartada' and resolucion = 'Corregida por el sistema';
      elsif not (t = 'ausencia' and exists (
        select 1 from novedades where empleado_id = v_emp and fecha = v_fecha and tipo = 'ausencia' and origen <> 'sistema'
      )) then
        insert into novedades (id, proyecto_id, fecha, empleado_id, tipo, origen, descripcion, estado)
        select gen_random_uuid(), (d->>'proyecto')::uuid, v_fecha, v_emp, t::tipo_novedad, 'sistema', n->>'descripcion', 'abierta'
        from jsonb_array_elements(d->'novedades') n where n->>'tipo' = t limit 1;
      end if;
    end loop;

    update novedades set estado = 'descartada', resolucion = 'Corregida por el sistema'
    where empleado_id = v_emp and fecha = v_fecha and origen = 'sistema' and estado = 'abierta'
      and not (tipo::text = any (v_tipos));
  end loop;
end;
$$;

-- Ajuste manual de admin: motivo obligatorio; respeta el tope de 2.400.
create function ajustar_puntos(p_empleado uuid, p_cantidad int, p_motivo text, p_admin uuid)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  v_saldo int;
  v_cantidad int := p_cantidad;
begin
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escribe el motivo del ajuste';
  end if;
  if p_cantidad = 0 then
    raise exception 'El ajuste no puede ser cero';
  end if;
  perform 1 from empleados where id = p_empleado for update;
  if p_cantidad > 0 then
    select coalesce(sum(cantidad), 0) into v_saldo from puntos_movimientos where empleado_id = p_empleado and not prueba;
    v_cantidad := least(p_cantidad, greatest(2400 - v_saldo, 0));
  end if;
  insert into puntos_movimientos (empleado_id, cantidad, solicitado, tipo, regla_id, motivo, creado_por)
  values (p_empleado, v_cantidad, p_cantidad, 'ajuste', (select id from puntos_reglas where codigo = 'ajuste_manual'), trim(p_motivo), p_admin);
  return v_cantidad;
end;
$$;
