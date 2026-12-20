-- Préstamos desde Somos encendidos por defecto para todos los empleados: cada uno
-- puede pedir hasta el 18 % de su salario base de la catorcena (tarifa diaria × 12
-- días), menos lo que ya deba o tenga en revisión. Sin configuración manual por persona.

insert into parametros (clave, valor)
values ('adelantos', '{"habilitados": true, "maximo": null, "max_activos": 1, "porcentaje": 18, "dias_catorcena": 12}')
on conflict (clave) do update
  set valor = coalesce(parametros.valor, '{}'::jsonb) || '{"habilitados": true, "maximo": null, "porcentaje": 18, "dias_catorcena": 12}'::jsonb,
      actualizado_en = now();
