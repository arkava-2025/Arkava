-- F3b: llamados de atención. Plan: docs/superpowers/plans/2026-12-13-plataforma-f3b-llamados.md

create type motivo_llamado as enum ('tardanza_grave', 'sin_salida', 'salida_temprana', 'ausencia', 'avance_inflado', 'otro');
create type origen_llamado as enum ('sistema', 'admin');
create type estado_llamado as enum ('pendiente', 'emitido', 'firmado', 'anulado');

create table llamados_atencion (
  id uuid primary key default gen_random_uuid(),
  empleado_id uuid not null references empleados (id),
  fecha date not null,
  motivo motivo_llamado not null,
  origen origen_llamado not null,
  -- Del sistema: 'jornada:<fecha>' o 'avance:<id>', para no duplicar.
  referencia text,
  descripcion text not null,
  estado estado_llamado not null default 'pendiente',
  documento_path text,
  firma_path text,
  emitido_por uuid references usuarios_admin (id),
  emitido_en timestamptz,
  firmado_en timestamptz,
  anulado_por uuid references usuarios_admin (id),
  anulado_en timestamptz,
  motivo_anulacion text,
  creado_por uuid references usuarios_admin (id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint llamados_referencia check ((origen = 'sistema') = (referencia is not null))
);
create unique index llamados_sistema_unico on llamados_atencion (empleado_id, motivo, referencia) where origen = 'sistema';
create index llamados_empleado on llamados_atencion (empleado_id, fecha desc);
create index llamados_estado on llamados_atencion (estado, fecha desc);
create trigger llamados_actualizado before update on llamados_atencion for each row execute function tocar_actualizado_en();
alter table llamados_atencion enable row level security;

/*
 * Propone un llamado del sistema. Si ya existe: un pendiente actualiza su
 * descripción; uno que el sistema anuló (el hecho se había corregido) se reabre;
 * los que admin emitió, firmó o anuló a mano no se tocan.
 */
create function proponer_llamado(p_empleado uuid, p_fecha date, p_motivo motivo_llamado, p_referencia text, p_descripcion text)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update llamados_atencion
  set descripcion = p_descripcion,
      estado = 'pendiente',
      anulado_por = null,
      anulado_en = null,
      motivo_anulacion = null
  where empleado_id = p_empleado and motivo = p_motivo and referencia = p_referencia and origen = 'sistema'
    and (estado = 'pendiente' or (estado = 'anulado' and anulado_por is null));
  if not found and not exists (
    select 1 from llamados_atencion where empleado_id = p_empleado and motivo = p_motivo and referencia = p_referencia and origen = 'sistema'
  ) then
    insert into llamados_atencion (empleado_id, fecha, motivo, origen, referencia, descripcion)
    values (p_empleado, p_fecha, p_motivo, 'sistema', p_referencia, p_descripcion);
  end if;
end;
$$;

-- Anula los pendientes del sistema de esa referencia cuyo motivo ya no aplica.
create function retirar_llamados(p_empleado uuid, p_referencia text, p_vigentes text[])
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update llamados_atencion
  set estado = 'anulado', anulado_en = now(), motivo_anulacion = 'Corregido por el sistema'
  where empleado_id = p_empleado and referencia = p_referencia and origen = 'sistema' and estado = 'pendiente'
    and not (motivo::text = any (p_vigentes));
end;
$$;

create or replace function aplicar_jornadas(p jsonb)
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
  v_motivos text[];
  t text;
  l jsonb;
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

    -- Llamados propuestos (F3b).
    v_motivos := '{}';
    for l in select * from jsonb_array_elements(coalesce(d->'llamados', '[]')) loop
      perform proponer_llamado(v_emp, v_fecha, (l->>'motivo')::motivo_llamado, v_ref, l->>'descripcion');
      v_motivos := v_motivos || (l->>'motivo');
    end loop;
    perform retirar_llamados(v_emp, v_ref, v_motivos);
  end loop;
end;
$$;


-- Medir un avance (nueva versión): si se midió menos de lo reportado, propone
-- un llamado 'avance_inflado' al encargado que lo reportó.
create or replace function medir_avance(p_id uuid, p_cantidad numeric, p_nota text, p_admin uuid)
returns estado_avance
language plpgsql security invoker set search_path = public as $$
declare
  v_estado estado_avance;
  v_reportada numeric;
  v_encargado uuid;
  v_fecha date;
  v_ref text := 'avance:' || p_id;
begin
  select estado, cantidad_reportada, reportado_por, fecha into v_estado, v_reportada, v_encargado, v_fecha from avances where id = p_id for update;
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

  if round(p_cantidad, 2) < v_reportada then
    perform proponer_llamado(v_encargado, v_fecha, 'avance_inflado', v_ref,
      format('Reportó %s y se midieron %s (%s de más).', trim_scale(v_reportada), trim_scale(round(p_cantidad, 2)), trim_scale(v_reportada - round(p_cantidad, 2))));
    perform retirar_llamados(v_encargado, v_ref, array['avance_inflado']);
  else
    perform retirar_llamados(v_encargado, v_ref, '{}');
  end if;
  return v_estado;
end;
$$;

-- Llamado creado a mano por admin.
create function crear_llamado(p_empleado uuid, p_fecha date, p_motivo motivo_llamado, p_descripcion text, p_admin uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
begin
  if coalesce(trim(p_descripcion), '') = '' then
    raise exception 'Describe el hecho';
  end if;
  insert into llamados_atencion (empleado_id, fecha, motivo, origen, descripcion, creado_por)
  values (p_empleado, p_fecha, p_motivo, 'admin', trim(p_descripcion), p_admin)
  returning id into v_id;
  return v_id;
end;
$$;

create function emitir_llamado(p_id uuid, p_documento text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update llamados_atencion
  set estado = 'emitido', documento_path = p_documento, emitido_por = p_admin, emitido_en = now()
  where id = p_id and estado = 'pendiente';
  if not found then
    raise exception 'Solo se emite un llamado pendiente';
  end if;
end;
$$;

create function firmar_llamado(p_id uuid, p_firma text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  update llamados_atencion
  set estado = 'firmado', firma_path = coalesce(p_firma, firma_path), firmado_en = now()
  where id = p_id and estado = 'emitido';
  if not found then
    raise exception 'Solo se marca firmado un llamado emitido';
  end if;
end;
$$;

create function anular_llamado(p_id uuid, p_motivo text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escribe por qué se anula';
  end if;
  update llamados_atencion
  set estado = 'anulado', anulado_por = p_admin, anulado_en = now(), motivo_anulacion = trim(p_motivo)
  where id = p_id and estado in ('pendiente', 'emitido');
  if not found then
    raise exception 'Solo se anula un llamado pendiente o emitido';
  end if;
end;
$$;

-- Bucket privado para memorandos y firmas (no existe en PGlite: solo se crea en Supabase).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('documentos', 'documentos', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png'])
    on conflict (id) do nothing;
  end if;
end;
$$;
