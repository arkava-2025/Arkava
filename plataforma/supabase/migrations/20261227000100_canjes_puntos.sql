-- V2d: canje de puntos por un bono en dinero (se paga en la nómina siguiente) y
-- liquidación de puntos al retiro como devengo de la última nómina.

insert into nomina_conceptos (codigo, nombre, clase, orden) values ('liquidacion_puntos', 'Liquidación de puntos', 'devengo', 85);

-- Reglas del canje (configurables, apagadas hasta que Arkava confirme fechas).
-- ventanas: rangos 'MM-DD' dentro del mismo año; libre_en_tope: con el saldo en
-- 2.400 se canjea en cualquier momento; minimo: puntos mínimos (null = sin mínimo).
insert into parametros (clave, valor) values (
  'canjes',
  '{"habilitados": false, "ventanas": [{"desde": "03-18", "hasta": "03-31"}, {"desde": "06-17", "hasta": "06-30"}, {"desde": "12-01", "hasta": "12-14"}], "libre_en_tope": true, "minimo": null}'
);

create type estado_canje as enum ('solicitado', 'aprobado', 'rechazado', 'cancelado');

create table canjes (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  puntos int not null check (puntos > 0),
  valor numeric(14, 2) not null check (valor > 0),
  estado estado_canje not null default 'solicitado',
  -- El movimiento que reserva los puntos (y su reverso si se rechaza o cancela).
  movimiento_id uuid not null references puntos_movimientos (id),
  comentario_admin text,
  resuelto_por uuid references usuarios_admin (id),
  resuelto_en timestamptz,
  creado_en timestamptz not null default now()
);
create index canjes_empleado on canjes (empleado_id, creado_en desc);
create unique index canjes_un_pendiente on canjes (empleado_id) where estado = 'solicitado';
alter table canjes enable row level security;

-- ¿Se puede canjear hoy? Dentro de una ventana, o en cualquier momento con el saldo en el tope.
create function puede_canjear(p_saldo int, p_hoy date)
returns boolean
language sql stable security invoker set search_path = public as $$
  select coalesce((r->>'habilitados')::boolean, false)
     and p_saldo > 0
     and p_saldo >= coalesce((r->>'minimo')::int, 1)
     and (
       (coalesce((r->>'libre_en_tope')::boolean, false) and p_saldo >= 2400)
       or exists (
         select 1 from jsonb_array_elements(coalesce(r->'ventanas', '[]')) v
         where to_char(p_hoy, 'MM-DD') between v->>'desde' and v->>'hasta'
       )
     )
  from (select coalesce((select valor from parametros where clave = 'canjes'), '{}'::jsonb) as r) x;
$$;

-- El empleado canjea todo su saldo: los puntos quedan reservados hasta que admin responda.
create function solicitar_canje(p_empleado uuid, p_hoy date)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_reglas jsonb := coalesce((select valor from parametros where clave = 'canjes'), '{}');
  v_saldo int;
  v_id uuid := gen_random_uuid();
  v_mov uuid;
begin
  if not coalesce((v_reglas->>'habilitados')::boolean, false) then
    raise exception 'Los canjes de puntos no están habilitados';
  end if;
  perform 1 from empleados where id = p_empleado and estado <> 'retirado' for update;
  if not found then
    raise exception 'Solo un empleado activo puede canjear';
  end if;
  if exists (select 1 from canjes where empleado_id = p_empleado and estado = 'solicitado') then
    raise exception 'Ya tienes un canje en revisión';
  end if;
  select coalesce(sum(cantidad), 0) into v_saldo from puntos_movimientos where empleado_id = p_empleado and not prueba;
  if v_saldo <= 0 then
    raise exception 'No tienes puntos para canjear';
  end if;
  if v_saldo < coalesce((v_reglas->>'minimo')::int, 1) then
    raise exception 'Necesitas al menos % puntos para canjear', v_reglas->>'minimo';
  end if;
  if not puede_canjear(v_saldo, p_hoy) then
    raise exception 'Hoy no hay ventana de canje abierta';
  end if;
  insert into puntos_movimientos (empleado_id, cantidad, solicitado, tipo, referencia, motivo, valor_pesos)
  values (p_empleado, -v_saldo, -v_saldo, 'canje', 'canje:' || v_id, 'Bono en dinero', valor_puntos(v_saldo))
  returning id into v_mov;
  insert into canjes (id, empleado_id, puntos, valor, movimiento_id)
  values (v_id, p_empleado, v_saldo, valor_puntos(v_saldo), v_mov);
  return v_id;
end;
$$;

-- Devuelve los puntos reservados de un canje que no se paga.
create function devolver_canje(p_canje canjes, p_motivo text)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_reverso uuid;
begin
  insert into puntos_movimientos (empleado_id, cantidad, solicitado, tipo, referencia, motivo)
  values (p_canje.empleado_id, p_canje.puntos, 0, 'reverso', 'canje:' || p_canje.id, p_motivo)
  returning id into v_reverso;
  update puntos_movimientos set anulado_por = v_reverso where id = p_canje.movimiento_id;
end;
$$;

create function resolver_canje(p_canje uuid, p_aprobar boolean, p_comentario text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v canjes%rowtype;
begin
  if not p_aprobar and coalesce(trim(p_comentario), '') = '' then
    raise exception 'Escribe por qué se rechaza';
  end if;
  update canjes
  set estado = case when p_aprobar then 'aprobado'::estado_canje else 'rechazado'::estado_canje end,
      resuelto_por = p_admin, resuelto_en = now(), comentario_admin = nullif(trim(p_comentario), '')
  where id = p_canje and estado = 'solicitado'
  returning * into v;
  if not found then
    raise exception 'Este canje ya fue resuelto';
  end if;
  if not p_aprobar then
    perform devolver_canje(v, 'Canje no aprobado');
  end if;
end;
$$;

create function cancelar_canje(p_canje uuid, p_empleado uuid)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v canjes%rowtype;
begin
  update canjes set estado = 'cancelado'
  where id = p_canje and empleado_id = p_empleado and estado = 'solicitado'
  returning * into v;
  if not found then
    raise exception 'Solo puedes cancelar un canje tuyo que siga en revisión';
  end if;
  perform devolver_canje(v, 'Canje cancelado');
end;
$$;
