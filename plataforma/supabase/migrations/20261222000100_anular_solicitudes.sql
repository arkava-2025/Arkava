-- Revisión F4b: admin puede anular un permiso o una incapacidad ya aprobados
-- (aprobado por error, soporte falso). Queda cancelada con su comentario y
-- quién la anuló (resuelta_por), para distinguirla de la que cancela el empleado.
create function anular_solicitud(p_tipo text, p_id uuid, p_comentario text, p_admin uuid)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if coalesce(trim(p_comentario), '') = '' then
    raise exception 'Escribe por qué se anula';
  end if;
  if p_tipo = 'permiso' then
    update permisos set estado = 'cancelada', comentario_admin = trim(p_comentario), resuelta_por = p_admin, resuelta_en = now()
    where id = p_id and estado = 'aprobada';
  elsif p_tipo = 'incapacidad' then
    update incapacidades set estado = 'cancelada', comentario_admin = trim(p_comentario), resuelta_por = p_admin, resuelta_en = now()
    where id = p_id and estado = 'aprobada';
  else
    raise exception 'Tipo inválido';
  end if;
  if not found then
    raise exception 'Solo se anula una solicitud aprobada';
  end if;
end;
$$;
