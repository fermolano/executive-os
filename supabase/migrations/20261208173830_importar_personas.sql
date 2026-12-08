-- Executive OS v1 — importar_personas: importación transaccional de organigrama (CSV)
--
-- Forma de p_plan (jsonb):
-- {
--   "personas": [
--     {
--       "clave": "c1",                 -- clave temporal única dentro del plan (texto, obligatoria)
--       "id": "<uuid>" | null,         -- persona existente que se actualiza; null = crear
--       "nombre": "Ana Gómez",         -- obligatorio
--       "cargo": "", "area": "", "categoria": "",        -- texto; "" = no cambia (al crear: categoria 'Interno')
--       "apodos_descriptores": "", "email": "", "telefono": "",  -- texto; "" = no cambia
--       "cumpleanos_dia": 9 | null, "cumpleanos_mes": 12 | null, -- null = no cambia
--       "datos_clave": ["a", "b"],     -- lista vacía = no cambia
--       "jefe_tipo": "yo" | "ninguno" | "clave" | "id" | "mantener",  -- mantener = no toca jefe_id
--       "jefe_ref": "c2" | "<uuid>" | null  -- clave de otra entrada del plan, o id existente
--     }
--   ]
-- }
-- Primera pasada: crea o actualiza cada persona. Segunda pasada: resuelve jefe_id.
-- Todo corre en una sola transacción (una llamada): cualquier error, incluido el
-- trigger anticiclos en la segunda pasada, deshace todo.
-- Devuelve {"creadas": n, "actualizadas": n}.
create or replace function public.importar_personas(p_plan jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_yo uuid;
  v_item jsonb;
  v_id uuid;
  v_ids jsonb := '{}'::jsonb;
  v_creadas integer := 0;
  v_actualizadas integer := 0;
  v_jefe uuid;
  v_dia integer;
  v_mes integer;
  v_datos text[];
begin
  if v_uid is null then
    raise exception 'Sesión no válida' using errcode = '42501';
  end if;
  if p_plan is null or jsonb_typeof(p_plan -> 'personas') is distinct from 'array' then
    raise exception 'Plan de importación no válido' using errcode = '22023';
  end if;
  if jsonb_array_length(p_plan -> 'personas') > 2000 then
    raise exception 'El plan supera el máximo de 2000 filas' using errcode = '22023';
  end if;

  select p.id into v_yo from public.personas p where p.user_id = v_uid and p.es_yo;

  -- Primera pasada: crear o actualizar
  for v_item in select value from jsonb_array_elements(p_plan -> 'personas') loop
    if coalesce(v_item ->> 'clave', '') = '' or v_ids ? (v_item ->> 'clave') then
      raise exception 'Clave temporal ausente o repetida en el plan' using errcode = '22023';
    end if;

    v_dia := (v_item ->> 'cumpleanos_dia')::integer;
    v_mes := (v_item ->> 'cumpleanos_mes')::integer;
    v_datos := coalesce(
      (select array_agg(d) from jsonb_array_elements_text(coalesce(v_item -> 'datos_clave', '[]'::jsonb)) as d),
      '{}'::text[]
    );

    if nullif(v_item ->> 'id', '') is not null then
      update public.personas p set
        -- Si solo cambian acentos, mayúsculas o espacios, se conserva la grafía guardada
        nombre = case
          when public.normalizar(regexp_replace(btrim(p.nombre), '\s+', ' ', 'g'))
             = public.normalizar(regexp_replace(btrim(v_item ->> 'nombre'), '\s+', ' ', 'g'))
          then p.nombre else v_item ->> 'nombre' end,
        cargo = coalesce(nullif(v_item ->> 'cargo', ''), p.cargo),
        area = coalesce(nullif(v_item ->> 'area', ''), p.area),
        categoria = coalesce(nullif(v_item ->> 'categoria', ''), p.categoria),
        apodos_descriptores = coalesce(nullif(v_item ->> 'apodos_descriptores', ''), p.apodos_descriptores),
        email = coalesce(nullif(v_item ->> 'email', ''), p.email),
        telefono = coalesce(nullif(v_item ->> 'telefono', ''), p.telefono),
        cumpleanos_dia = coalesce(v_dia, p.cumpleanos_dia),
        cumpleanos_mes = coalesce(v_mes, p.cumpleanos_mes),
        datos_clave = case when cardinality(v_datos) > 0 then v_datos else p.datos_clave end
      where p.id = (v_item ->> 'id')::uuid and p.user_id = v_uid and not p.es_yo
      returning p.id into v_id;
      if v_id is null then
        raise exception 'Persona a actualizar no encontrada' using errcode = 'P0002';
      end if;
      v_actualizadas := v_actualizadas + 1;
    else
      insert into public.personas (
        user_id, nombre, cargo, area, categoria, apodos_descriptores,
        email, telefono, cumpleanos_dia, cumpleanos_mes, datos_clave
      ) values (
        v_uid,
        v_item ->> 'nombre',
        coalesce(v_item ->> 'cargo', ''),
        coalesce(v_item ->> 'area', ''),
        coalesce(nullif(v_item ->> 'categoria', ''), 'Interno'),
        coalesce(v_item ->> 'apodos_descriptores', ''),
        nullif(v_item ->> 'email', ''),
        nullif(v_item ->> 'telefono', ''),
        v_dia, v_mes, v_datos
      ) returning id into v_id;
      v_creadas := v_creadas + 1;
    end if;

    v_ids := v_ids || jsonb_build_object(v_item ->> 'clave', v_id);
  end loop;

  -- Segunda pasada: resolver jefe_id (el trigger anticiclos se dispara aquí)
  for v_item in select value from jsonb_array_elements(p_plan -> 'personas') loop
    v_id := (v_ids ->> (v_item ->> 'clave'))::uuid;
    v_jefe := case v_item ->> 'jefe_tipo'
      when 'yo' then v_yo
      when 'ninguno' then null
      when 'clave' then (v_ids ->> (v_item ->> 'jefe_ref'))::uuid
      when 'id' then (v_item ->> 'jefe_ref')::uuid
      else null
    end;

    if (v_item ->> 'jefe_tipo') = 'yo' and v_yo is null then
      raise exception 'No existe el nodo raíz del organigrama' using errcode = 'P0002';
    end if;
    if (v_item ->> 'jefe_tipo') = 'clave' and v_jefe is null then
      raise exception 'Jefe no encontrado en el plan' using errcode = 'P0002';
    end if;
    if (v_item ->> 'jefe_tipo') not in ('yo', 'ninguno', 'clave', 'id', 'mantener') then
      raise exception 'Tipo de jefe no válido' using errcode = '22023';
    end if;
    continue when (v_item ->> 'jefe_tipo') = 'mantener';

    update public.personas p set jefe_id = v_jefe
    where p.id = v_id and p.user_id = v_uid and p.jefe_id is distinct from v_jefe;
  end loop;

  return jsonb_build_object('creadas', v_creadas, 'actualizadas', v_actualizadas);
end;
$$;

revoke execute on function public.importar_personas(jsonb) from public, anon;
grant execute on function public.importar_personas(jsonb) to authenticated, service_role;
