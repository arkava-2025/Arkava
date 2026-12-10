-- Bloqueos por intentos de login. Reglas en docs/plataforma/acceso.md.
--
-- Modelo "reservar antes de verificar": cada intento se cuenta ANTES de
-- comparar el PIN o la contraseña, en un solo UPDATE atómico que además
-- comprueba el bloqueo. Así, aunque lleguen 1.000 peticiones a la vez, solo
-- pasan las que caben en el tope; las demás se rechazan sin llegar a bcrypt.
-- Un acierto se "confirma" después y devuelve el intento.
-- `p_ahora` existe para poder probar las reglas.

-- Admin: 5 intentos → bloqueo 15 minutos.
create function reservar_intento_admin(p_usuario uuid, p_ahora timestamptz default now())
returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  v_ok boolean;
begin
  update usuarios_admin
  set intentos_fallidos = case when intentos_fallidos + 1 >= 5 then 0 else intentos_fallidos + 1 end,
      bloqueado_hasta = case when intentos_fallidos + 1 >= 5 then p_ahora + interval '15 minutes' else null end
  where id = p_usuario and (bloqueado_hasta is null or bloqueado_hasta <= p_ahora)
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;

create function confirmar_intento_admin(p_usuario uuid)
returns void
language sql security invoker set search_path = public as $$
  update usuarios_admin set intentos_fallidos = 0, bloqueado_hasta = null where id = p_usuario;
$$;

-- PIN: 5 intentos → 15 minutos; 10 en el día de Bogotá → 'infinity' (hasta que admin lo restablezca).
create function reservar_intento_pin(p_empleado uuid, p_ahora timestamptz default now())
returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  v_hoy date := (p_ahora at time zone 'America/Bogota')::date;
  v_ok boolean;
begin
  with nuevo as (
    select id,
           case when pin_fallos_fecha is distinct from v_hoy then 1 else pin_fallos_dia + 1 end as dia,
           pin_intentos_fallidos + 1 as seguidos
    from empleados
    where id = p_empleado
  )
  update empleados e
  set pin_fallos_dia = n.dia,
      pin_fallos_fecha = v_hoy,
      pin_intentos_fallidos = case when n.dia < 10 and n.seguidos >= 5 then 0 else n.seguidos end,
      pin_bloqueado_hasta = case
        when n.dia >= 10 then 'infinity'::timestamptz
        when n.seguidos >= 5 then p_ahora + interval '15 minutes'
        else null
      end
  from nuevo n
  where e.id = n.id and (e.pin_bloqueado_hasta is null or e.pin_bloqueado_hasta <= p_ahora)
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;

-- Un acierto no cuenta como fallo del día ni de la racha, y levanta el
-- bloqueo que haya puesto su propia reserva (ej. el 10.º intento era el correcto).
create function confirmar_intento_pin(p_empleado uuid)
returns void
language sql security invoker set search_path = public as $$
  update empleados
  set pin_intentos_fallidos = 0,
      pin_fallos_dia = greatest(pin_fallos_dia - 1, 0),
      pin_bloqueado_hasta = null
  where id = p_empleado;
$$;

-- IP: 20 intentos en una ventana de 15 minutos. Si la ventana está llena el
-- WHERE del ON CONFLICT no actualiza nada y la reserva se niega.
create function reservar_intento_ip(p_ip text, p_ahora timestamptz default now())
returns boolean
language plpgsql security invoker set search_path = public as $$
declare
  v_ok boolean;
begin
  insert into limites_ip as l (ip, ventana_inicio, fallos) values (p_ip, p_ahora, 1)
  on conflict (ip) do update set
    fallos = case when l.ventana_inicio <= p_ahora - interval '15 minutes' then 1 else l.fallos + 1 end,
    ventana_inicio = case when l.ventana_inicio <= p_ahora - interval '15 minutes' then p_ahora else l.ventana_inicio end
  where l.ventana_inicio <= p_ahora - interval '15 minutes' or l.fallos < 20
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;

-- Un acierto devuelve su intento: el límite cuenta solo fallos.
create function liberar_intento_ip(p_ip text)
returns void
language sql security invoker set search_path = public as $$
  update limites_ip set fallos = greatest(fallos - 1, 0) where ip = p_ip;
$$;

-- Permisos. Supabase expone por la Data API toda tabla y función de `public`
-- a la llave anónima; aquí solo service_role (el servidor) puede tocarlas.
revoke all on all tables in schema public from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Lo mismo para lo que creen migraciones futuras. El EXECUTE a PUBLIC de las
-- funciones es un default global de Postgres: un revoke "in schema" no lo
-- quita, por eso va también sin schema.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke all on tables from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant execute on functions to service_role;
