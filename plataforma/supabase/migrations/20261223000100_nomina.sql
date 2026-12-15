-- V2a: nómina — periodos catorcenales, liquidaciones (colillas) y líneas.
-- Plan: docs/superpowers/plans/2026-12-15-plataforma-v2a-nomina.md

-- Parámetros legales y de la empresa por vigencia. Los legales se siembran
-- "por confirmar": admin los valida con el contador y marca confirmado.
create table parametros_nomina (
  id uuid primary key default gen_random_uuid(),
  vigente_desde date not null unique,
  smmlv numeric(14, 2) not null check (smmlv > 0),
  auxilio_transporte_mes numeric(14, 2) not null check (auxilio_transporte_mes >= 0),
  -- Descuento de seguridad social por catorcena; vacío = no se descuenta.
  seguridad_social_periodo numeric(14, 2) check (seguridad_social_periodo >= 0),
  recargo_dominical numeric(5, 4) not null check (recargo_dominical >= 0),
  recargo_festivo numeric(5, 4) not null check (recargo_festivo >= 0),
  recargo_extra_diurna numeric(5, 4) not null check (recargo_extra_diurna >= 0),
  porcentaje_retenido numeric(5, 4) not null check (porcentaje_retenido between 0 and 1),
  tolerancia_extra_min int not null default 30 check (tolerancia_extra_min between 0 and 240),
  confirmado boolean not null default false,
  nota text,
  creado_en timestamptz not null default now()
);
-- Referencias por etapas (Ley 2466 de 2025 para dominical/festivo); validar con el contador.
insert into parametros_nomina (vigente_desde, smmlv, auxilio_transporte_mes, seguridad_social_periodo, recargo_dominical, recargo_festivo, recargo_extra_diurna, porcentaje_retenido, nota) values
  ('2025-07-01', 1423500, 200000, null, 0.80, 0.80, 0.25, 0.05, 'Referencia 2025. Por confirmar con el contador.'),
  ('2026-07-01', 1423500, 200000, null, 0.90, 0.90, 0.25, 0.05, 'Recargo dominical/festivo 90 %. SMMLV y auxilio por actualizar al vigente. Por confirmar.'),
  ('2027-07-01', 1423500, 200000, null, 1.00, 1.00, 0.25, 0.05, 'Recargo dominical/festivo 100 %. Por confirmar.');
alter table parametros_nomina enable row level security;

create type clase_linea as enum ('devengo', 'deduccion');

create table nomina_conceptos (
  codigo text primary key,
  nombre text not null,
  clase clase_linea not null,
  orden int not null
);
insert into nomina_conceptos (codigo, nombre, clase, orden) values
  ('basico', 'Básico (días)', 'devengo', 10),
  ('dominical', 'Dominical trabajado', 'devengo', 20),
  ('festivo', 'Festivo trabajado', 'devengo', 30),
  ('hora_extra', 'Horas extra', 'devengo', 40),
  ('auxilio_transporte', 'Auxilio de transporte', 'devengo', 50),
  ('permiso_remunerado', 'Permiso remunerado', 'devengo', 60),
  ('destajo', 'Destajo', 'devengo', 70),
  ('bono_puntos', 'Bono por puntos', 'devengo', 80),
  ('devolucion_retenido', 'Devolución de retenido', 'devengo', 90),
  ('seguridad_social', 'Seguridad social', 'deduccion', 110),
  ('retenido', 'Retenido mano de obra', 'deduccion', 120),
  ('prestamo', 'Préstamo / adelanto', 'deduccion', 130),
  ('arriendo', 'Arriendo', 'deduccion', 140),
  ('caspete', 'Caspete', 'deduccion', 150),
  ('otro', 'Otro', 'devengo', 900),
  ('otro_descuento', 'Otro descuento', 'deduccion', 910);
alter table nomina_conceptos enable row level security;

create type estado_periodo as enum ('abierto', 'en_revision', 'cerrado', 'pagado');
create type estado_liquidacion as enum ('borrador', 'aprobada', 'cerrada');
create type origen_linea as enum ('auto', 'manual');

create table nomina_periodos (
  id uuid primary key default gen_random_uuid(),
  inicio date not null unique,
  fin date not null,
  estado estado_periodo not null default 'abierto',
  devengado numeric(16, 2) not null default 0,
  deducciones numeric(16, 2) not null default 0,
  neto numeric(16, 2) not null default 0,
  personas int not null default 0,
  calculado_en timestamptz,
  creado_por uuid references usuarios_admin (id),
  cerrado_por uuid references usuarios_admin (id),
  cerrado_en timestamptz,
  pagado_en timestamptz,
  creado_en timestamptz not null default now(),
  constraint periodo_catorcena check (fin = inicio + 13 and extract(isodow from inicio) = 1)
);
alter table nomina_periodos enable row level security;

create table nomina_liquidaciones (
  id uuid primary key default gen_random_uuid(),
  periodo_id uuid not null references nomina_periodos (id),
  empleado_id uuid not null references empleados (id),
  tipo_pago tipo_pago not null,
  tipo_contrato tipo_contrato,
  devengado numeric(14, 2) not null default 0,
  deducciones numeric(14, 2) not null default 0,
  neto numeric(14, 2) not null default 0,
  estado estado_liquidacion not null default 'borrador',
  avisos jsonb not null default '[]',
  aprobada_por uuid references usuarios_admin (id),
  aprobada_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (periodo_id, empleado_id)
);
create trigger nomina_liquidaciones_actualizado before update on nomina_liquidaciones for each row execute function tocar_actualizado_en();
alter table nomina_liquidaciones enable row level security;

create table nomina_lineas (
  id uuid primary key default gen_random_uuid(),
  liquidacion_id uuid not null references nomina_liquidaciones (id) on delete cascade,
  clase clase_linea not null,
  concepto text not null references nomina_conceptos (codigo),
  proyecto_id uuid references proyectos (id),
  detalle text not null,
  unidad text not null default 'UND',
  cantidad numeric(14, 3) not null check (cantidad >= 0),
  valor_unitario numeric(14, 2) not null check (valor_unitario >= 0),
  total numeric(14, 2) not null,
  origen origen_linea not null,
  referencia text,
  creado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now()
);
create index nomina_lineas_liquidacion on nomina_lineas (liquidacion_id);
alter table nomina_lineas enable row level security;

-- Descuentos fijos por persona (seguridad social propia, etc.). V2b agrega su pantalla.
create table deducciones_recurrentes (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  concepto text not null references nomina_conceptos (codigo),
  monto numeric(14, 2) not null check (monto >= 0),
  desde date not null,
  hasta date,
  creado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now(),
  constraint recurrente_fechas check (hasta is null or hasta >= desde)
);
alter table deducciones_recurrentes enable row level security;

-- Paralelo con el Excel: el neto que dio allá para comparar.
create table nomina_paralelo (
  periodo_id uuid not null references nomina_periodos (id),
  empleado_id uuid not null references empleados (id),
  neto_excel numeric(14, 2) not null,
  nota text,
  actualizado_en timestamptz not null default now(),
  primary key (periodo_id, empleado_id)
);
alter table nomina_paralelo enable row level security;

-- Recalcula los totales de una colilla y de su periodo (siempre una suma, nunca una fórmula a mano).
create function nomina_totales(p_liquidacion uuid)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_periodo uuid;
begin
  update nomina_liquidaciones l set
    devengado = coalesce((select sum(total) from nomina_lineas where liquidacion_id = l.id and clase = 'devengo'), 0),
    deducciones = coalesce((select sum(total) from nomina_lineas where liquidacion_id = l.id and clase = 'deduccion'), 0),
    neto = coalesce((select sum(case when clase = 'devengo' then total else -total end) from nomina_lineas where liquidacion_id = l.id), 0)
  where l.id = p_liquidacion
  returning periodo_id into v_periodo;
  update nomina_periodos p set
    devengado = coalesce((select sum(devengado) from nomina_liquidaciones where periodo_id = p.id), 0),
    deducciones = coalesce((select sum(deducciones) from nomina_liquidaciones where periodo_id = p.id), 0),
    neto = coalesce((select sum(neto) from nomina_liquidaciones where periodo_id = p.id), 0),
    personas = (select count(*) from nomina_liquidaciones where periodo_id = p.id)
  where p.id = v_periodo;
end;
$$;

create function abrir_periodo(p_inicio date, p_admin uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  if extract(isodow from p_inicio) <> 1 then
    raise exception 'El periodo empieza un lunes';
  end if;
  if exists (select 1 from nomina_periodos where inicio <= p_inicio + 13 and fin >= p_inicio) then
    raise exception 'Ese periodo se cruza con uno que ya existe';
  end if;
  insert into nomina_periodos (inicio, fin, creado_por) values (p_inicio, p_inicio + 13, p_admin) returning id into v_id;
  return v_id;
end;
$$;

/*
 * Guarda el cálculo automático de una colilla: crea la liquidación si no existe y
 * reemplaza SOLO sus líneas automáticas. Si ya está aprobada o el periodo no está
 * abierto, no la toca. Devuelve true si la guardó.
 */
create function guardar_liquidacion(p_periodo uuid, p_empleado uuid, p_meta jsonb, p_lineas jsonb)
returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  v_liq nomina_liquidaciones%rowtype;
begin
  if not exists (select 1 from nomina_periodos where id = p_periodo and estado = 'abierto') then
    raise exception 'El periodo no está abierto';
  end if;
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
         (l->>'cantidad')::numeric, (l->>'valor_unitario')::numeric,
         round((l->>'cantidad')::numeric * (l->>'valor_unitario')::numeric, 0), 'auto', l->>'referencia'
  from jsonb_array_elements(p_lineas) l;
  perform nomina_totales(v_liq.id);
  return true;
end;
$$;

-- Quita liquidaciones en borrador que ya no tienen nada (sin líneas manuales) tras recalcular.
create function limpiar_liquidaciones_vacias(p_periodo uuid, p_empleados uuid[])
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  for v_id in
    select l.id from nomina_liquidaciones l
    where l.periodo_id = p_periodo and l.estado = 'borrador' and not (l.empleado_id = any (p_empleados))
      and not exists (select 1 from nomina_lineas where liquidacion_id = l.id and origen = 'manual')
  loop
    delete from nomina_liquidaciones where id = v_id;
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

create function agregar_linea_manual(p_liquidacion uuid, p_clase clase_linea, p_concepto text, p_detalle text, p_unidad text, p_cantidad numeric, p_valor numeric, p_admin uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  if not exists (
    select 1 from nomina_liquidaciones l join nomina_periodos p on p.id = l.periodo_id
    where l.id = p_liquidacion and l.estado = 'borrador' and p.estado = 'abierto'
  ) then
    raise exception 'Solo se agregan líneas a una colilla en borrador';
  end if;
  if coalesce(trim(p_detalle), '') = '' then
    raise exception 'Escribe el detalle';
  end if;
  insert into nomina_lineas (liquidacion_id, clase, concepto, detalle, unidad, cantidad, valor_unitario, total, origen, creado_por)
  values (p_liquidacion, p_clase, p_concepto, trim(p_detalle), coalesce(nullif(trim(p_unidad), ''), 'UND'), p_cantidad, p_valor, round(p_cantidad * p_valor, 0), 'manual', p_admin)
  returning id into v_id;
  perform nomina_totales(p_liquidacion);
  return v_id;
end;
$$;

create function borrar_linea_manual(p_linea uuid)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  v_liq uuid;
begin
  delete from nomina_lineas n
  using nomina_liquidaciones l, nomina_periodos p
  where n.id = p_linea and n.origen = 'manual' and l.id = n.liquidacion_id and l.estado = 'borrador' and p.id = l.periodo_id and p.estado = 'abierto'
  returning n.liquidacion_id into v_liq;
  if v_liq is null then
    raise exception 'Solo se borran líneas manuales de una colilla en borrador';
  end if;
  perform nomina_totales(v_liq);
end;
$$;

create function aprobar_liquidacion(p_liquidacion uuid, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update nomina_liquidaciones l set estado = 'aprobada', aprobada_por = p_admin, aprobada_en = now()
  from nomina_periodos p
  where l.id = p_liquidacion and l.estado = 'borrador' and p.id = l.periodo_id and p.estado = 'abierto';
  if not found then
    raise exception 'Solo se aprueba una colilla en borrador de un periodo abierto';
  end if;
end;
$$;

create function desaprobar_liquidacion(p_liquidacion uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update nomina_liquidaciones l set estado = 'borrador', aprobada_por = null, aprobada_en = null
  from nomina_periodos p
  where l.id = p_liquidacion and l.estado = 'aprobada' and p.id = l.periodo_id and p.estado = 'abierto';
  if not found then
    raise exception 'Solo se devuelve a borrador una colilla aprobada de un periodo abierto';
  end if;
end;
$$;
