-- Bloqueos por intentos fallidos. Se hacen en SQL para que el conteo sea
-- atómico aunque haya varias instancias del servidor. Reglas en
-- docs/plataforma/acceso.md. `p_ahora` existe para poder probarlas.

create function registrar_intento_admin(p_usuario uuid, p_ok boolean, p_ahora timestamptz default now())
returns timestamptz
language plpgsql security invoker set search_path = public as $$
declare
  v_bloqueado timestamptz;
begin
  if p_ok then
    update usuarios_admin set intentos_fallidos = 0, bloqueado_hasta = null where id = p_usuario;
    return null;
  end if;

  update usuarios_admin
  set intentos_fallidos = case when intentos_fallidos + 1 >= 5 then 0 else intentos_fallidos + 1 end,
      bloqueado_hasta = case when intentos_fallidos + 1 >= 5 then p_ahora + interval '15 minutes' else bloqueado_hasta end
  where id = p_usuario
  returning bloqueado_hasta into v_bloqueado;
  return v_bloqueado;
end;
$$;

create function registrar_intento_pin(p_empleado uuid, p_ok boolean, p_ahora timestamptz default now())
returns timestamptz
language plpgsql security invoker set search_path = public as $$
declare
  v_hoy date := (p_ahora at time zone 'America/Bogota')::date;
  v_bloqueado timestamptz;
begin
  if p_ok then
    update empleados set pin_intentos_fallidos = 0 where id = p_empleado;
    return null;
  end if;

  update empleados
  set pin_fallos_dia = case when pin_fallos_fecha is distinct from v_hoy then 1 else pin_fallos_dia + 1 end,
      pin_fallos_fecha = v_hoy,
      pin_intentos_fallidos = pin_intentos_fallidos + 1
  where id = p_empleado;

  update empleados
  set pin_bloqueado_hasta = case
        when pin_fallos_dia >= 10 then 'infinity'::timestamptz
        when pin_intentos_fallidos >= 5 then p_ahora + interval '15 minutes'
        else pin_bloqueado_hasta
      end,
      pin_intentos_fallidos = case when pin_fallos_dia < 10 and pin_intentos_fallidos >= 5 then 0 else pin_intentos_fallidos end
  where id = p_empleado
  returning pin_bloqueado_hasta into v_bloqueado;
  return v_bloqueado;
end;
$$;

create function ip_permitida(p_ip text, p_ahora timestamptz default now())
returns boolean
language sql stable security invoker set search_path = public as $$
  select not exists (
    select 1 from limites_ip
    where ip = p_ip and fallos >= 20 and ventana_inicio > p_ahora - interval '15 minutes'
  );
$$;

create function registrar_fallo_ip(p_ip text, p_ahora timestamptz default now())
returns void
language sql security invoker set search_path = public as $$
  insert into limites_ip (ip, ventana_inicio, fallos) values (p_ip, p_ahora, 1)
  on conflict (ip) do update set
    fallos = case when limites_ip.ventana_inicio <= p_ahora - interval '15 minutes' then 1 else limites_ip.fallos + 1 end,
    ventana_inicio = case when limites_ip.ventana_inicio <= p_ahora - interval '15 minutes' then p_ahora else limites_ip.ventana_inicio end;
$$;

-- Permisos. Supabase expone por la Data API toda tabla y función de `public`
-- a la llave anónima; aquí solo service_role (el servidor) puede tocarlas.
revoke all on all tables in schema public from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Lo mismo para lo que creen migraciones futuras.
alter default privileges in schema public revoke all on tables from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant execute on functions to service_role;
