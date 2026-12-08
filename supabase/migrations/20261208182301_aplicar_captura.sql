-- Executive OS v1: aplicar_captura. Aplica, en una sola transacción, las acciones aprobadas de una
-- captura: crea registros, cierra y actualiza los existentes, y deja la trazabilidad en aplicados_json.
--
-- p_acciones: arreglo jsonb de acciones (misma forma que la propuesta, con las personas ya resueltas:
-- { id } o { nueva_ref }). Las que llevan ref { tabla, id, updated_at } se comparan con la fila real.
-- Devuelve { aplicadas: n, conflictos: [{ indice, motivo, accion }] }.
-- SECURITY INVOKER: RLS aplica además del filtro explícito user_id = auth.uid().
-- Errores de datos (ciclo en el organigrama, restricciones) abortan y revierten toda la captura.

create or replace function public.aplicar_captura(p_captura_id uuid, p_acciones jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_estado text;
  v_i integer;
  v_n integer;
  v_a jsonb;
  v_out jsonb;
  v_tipo text;
  v_mapa jsonb := '{}'::jsonb;
  v_aplicados jsonb := '[]'::jsonb;
  v_conflictos jsonb := '[]'::jsonb;
  v_pendientes jsonb := '[]'::jsonb;
  v_motivo text;
  v_pref jsonb;
  v_persona uuid;
  v_ref jsonb;
  v_tabla text;
  v_id uuid;
  v_row jsonb;
  v_nuevo jsonb;
  v_cambios jsonb;
  v_antes jsonb;
  v_despues jsonb;
  v_nid uuid;
  v_txt text;
  v_dc text[];
  v_otra uuid;
  v_nota text;
begin
  if v_user is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;
  if p_acciones is null or jsonb_typeof(p_acciones) <> 'array' or jsonb_array_length(p_acciones) = 0 then
    raise exception 'Sin acciones que aplicar' using errcode = '22023';
  end if;
  v_n := jsonb_array_length(p_acciones);
  if v_n > 20 then
    raise exception 'Demasiadas acciones' using errcode = '22023';
  end if;

  -- Bloquea la captura: dos aprobaciones simultáneas se serializan.
  select c.estado into v_estado
  from public.capturas c
  where c.id = p_captura_id and c.user_id = v_user
  for update;
  if not found then
    raise exception 'La captura no existe' using errcode = 'P0002';
  end if;
  if v_estado = 'aplicada' then
    raise exception 'La captura ya fue aplicada' using errcode = '55000';
  end if;
  if v_estado <> 'pendiente_aprobacion' then
    raise exception 'La captura no está pendiente de aprobación' using errcode = '55000';
  end if;

  -- 1) Personas nuevas primero: nueva_ref -> id.
  for v_i in 0 .. v_n - 1 loop
    v_a := p_acciones -> v_i;
    if v_a ->> 'tipo' = 'persona_nueva' then
      insert into public.personas (user_id, nombre, cargo, area, categoria, apodos_descriptores, datos_clave)
      values (
        v_user,
        coalesce(v_a ->> 'nombre', ''),
        coalesce(v_a ->> 'cargo', ''),
        coalesce(v_a ->> 'area', ''),
        coalesce(nullif(v_a ->> 'categoria', ''), 'Interno'),
        coalesce(v_a ->> 'apodos_descriptores', ''),
        array(select jsonb_array_elements_text(coalesce(v_a -> 'datos_clave', '[]'::jsonb)))
      )
      returning id into v_nid;
      v_mapa := v_mapa || jsonb_build_object(v_a ->> 'ref', v_nid::text);
      v_aplicados := v_aplicados || jsonb_build_object('tipo', 'persona_nueva', 'tabla', 'personas', 'id', v_nid);
    end if;
  end loop;

  -- 2) Resto de acciones, en orden.
  for v_i in 0 .. v_n - 1 loop
    v_a := p_acciones -> v_i;
    v_tipo := v_a ->> 'tipo';
    v_motivo := null;
    v_persona := null;
    continue when v_tipo = 'persona_nueva';

    if v_tipo in ('nota_persona', 'recordatorio', 'pregunta', 'pendiente', 'delegado') then
      -- Persona de la acción: debe ser del usuario (la FK no mira el dueño).
      v_pref := v_a -> 'persona';
      if v_pref is not null and jsonb_typeof(v_pref) = 'object' then
        if v_pref ? 'id' then
          select p.id into v_persona from public.personas p
          where p.id = (v_pref ->> 'id')::uuid and p.user_id = v_user;
          if v_persona is null then v_motivo := 'La persona ya no existe.'; end if;
        elsif v_pref ? 'nueva_ref' then
          v_persona := nullif(v_mapa ->> (v_pref ->> 'nueva_ref'), '')::uuid;
          if v_persona is null then v_motivo := 'La persona nueva no está en la captura.'; end if;
        else
          v_motivo := 'Falta elegir la persona.';
        end if;
      elsif v_tipo in ('nota_persona', 'recordatorio', 'delegado') then
        v_motivo := 'Falta la persona.';
      end if;

      if v_motivo is null then
        if v_tipo = 'nota_persona' then
          insert into public.notas_persona (user_id, persona_id, fecha, tipo, nota, captura_id)
          values (v_user, v_persona, public.hoy_local(), coalesce(v_a ->> 'tipo_nota', 'Nota_Rapida'), coalesce(v_a ->> 'nota', ''), p_captura_id)
          returning id into v_nid;
          v_aplicados := v_aplicados || jsonb_build_object('tipo', v_tipo, 'tabla', 'notas_persona', 'id', v_nid);
        elsif v_tipo = 'recordatorio' then
          insert into public.recordatorios_persona (user_id, persona_id, motivo, fecha_objetivo, dias_anticipacion, recurrencia, captura_id)
          values (
            v_user, v_persona, coalesce(v_a ->> 'motivo', ''), (v_a ->> 'fecha_objetivo')::date,
            -- la tabla solo admite 0, 1 o 3 días: se usa el mayor valor permitido que no exceda lo pedido
            case when coalesce((v_a ->> 'dias_anticipacion')::integer, 0) >= 3 then 3
                 when coalesce((v_a ->> 'dias_anticipacion')::integer, 0) >= 1 then 1
                 else 0 end,
            coalesce(v_a ->> 'recurrencia', 'Unico'), p_captura_id
          )
          returning id into v_nid;
          v_aplicados := v_aplicados || jsonb_build_object('tipo', v_tipo, 'tabla', 'recordatorios_persona', 'id', v_nid);
        elsif v_tipo = 'pregunta' then
          insert into public.preguntas (user_id, tema, pregunta, area, persona_id, es_critica, captura_id)
          values (
            v_user,
            coalesce(nullif(trim(v_a ->> 'tema'), ''), left(coalesce(v_a ->> 'pregunta', ''), 80)),
            coalesce(v_a ->> 'pregunta', ''),
            coalesce(nullif(trim(v_a ->> 'area'), ''), 'General'),
            v_persona, coalesce((v_a ->> 'es_critica')::boolean, false), p_captura_id
          )
          returning id into v_nid;
          v_aplicados := v_aplicados || jsonb_build_object('tipo', v_tipo, 'tabla', 'preguntas', 'id', v_nid);
        elsif v_tipo = 'pendiente' then
          insert into public.pendientes (user_id, titulo, notas, fecha_limite, prioridad, persona_id, captura_id)
          values (
            v_user, coalesce(v_a ->> 'titulo', ''), coalesce(v_a ->> 'notas', ''),
            (v_a ->> 'fecha_limite')::date, coalesce(v_a ->> 'prioridad', 'Media'), v_persona, p_captura_id
          )
          returning id into v_nid;
          v_aplicados := v_aplicados || jsonb_build_object('tipo', v_tipo, 'tabla', 'pendientes', 'id', v_nid);
        else -- delegado
          insert into public.delegados (user_id, tarea, persona_id, fecha_limite, fecha_checkin, captura_id)
          values (
            v_user, coalesce(v_a ->> 'tarea', ''), v_persona, (v_a ->> 'fecha_limite')::date,
            (v_a ->> 'fecha_checkin')::date, p_captura_id
          )
          returning id into v_nid;
          v_aplicados := v_aplicados || jsonb_build_object('tipo', v_tipo, 'tabla', 'delegados', 'id', v_nid);
        end if;
      end if;

    elsif v_tipo in ('cerrar_item', 'responder_pregunta', 'actualizar_persona', 'actualizar_item') then
      v_ref := v_a -> 'ref';
      v_tabla := v_ref ->> 'tabla';
      if not (
        (v_tipo = 'cerrar_item' and v_tabla in ('pendientes', 'delegados', 'recordatorios_persona'))
        or (v_tipo = 'responder_pregunta' and v_tabla = 'preguntas')
        or (v_tipo = 'actualizar_persona' and v_tabla = 'personas')
        or (v_tipo = 'actualizar_item' and v_tabla in ('pendientes', 'delegados', 'preguntas'))
      ) then
        raise exception 'Tabla no válida para %', v_tipo using errcode = '22023';
      end if;
      v_id := (v_ref ->> 'id')::uuid;
      v_cambios := coalesce(v_a -> 'cambios', '{}'::jsonb);

      -- v_tabla ya está en la lista blanca de arriba.
      execute format('select to_jsonb(t) from public.%I t where t.id = $1 and t.user_id = $2 for update', v_tabla)
        into v_row using v_id, v_user;

      if v_row is null then
        v_motivo := 'El registro ya no existe.';
      else
        begin
          if (v_row ->> 'updated_at')::timestamptz is distinct from (v_ref ->> 'updated_at')::timestamptz then
            v_motivo := 'Cambió desde la propuesta.';
          end if;
        exception when invalid_datetime_format or datetime_field_overflow then
          v_motivo := 'Cambió desde la propuesta.';
        end;
        if v_motivo is null and v_row ->> 'estado' is not null
           and v_row ->> 'estado' not in ('Pendiente', 'En progreso', 'Abierto', 'Abierta') then
          v_motivo := 'Ya no está abierto.';
        end if;
      end if;

      -- Personas a las que apunta el cambio: deben ser del usuario.
      if v_motivo is null and v_tipo in ('actualizar_persona', 'actualizar_item') then
        foreach v_txt in array array['jefe_id', 'persona_id'] loop
          if v_cambios ? v_txt and jsonb_typeof(v_cambios -> v_txt) = 'string' then
            select p.id into v_otra from public.personas p
            where p.id = (v_cambios ->> v_txt)::uuid and p.user_id = v_user;
            if v_otra is null then v_motivo := 'La persona indicada ya no existe.'; end if;
          end if;
        end loop;
      end if;

      if v_motivo is null then
        if v_tipo = 'cerrar_item' then
          v_nota := nullif(trim(coalesce(v_a ->> 'nota', '')), '');
          if v_tabla = 'pendientes' then
            update public.pendientes p set
              estado = 'Completado', completado_at = now(),
              notas = case when v_nota is null then p.notas when p.notas = '' then v_nota else p.notas || E'\n' || v_nota end
            where p.id = v_id and p.user_id = v_user returning to_jsonb(p) into v_nuevo;
          elsif v_tabla = 'delegados' then
            update public.delegados d set
              estado = 'Completado', completado_at = now(),
              notas_seguimiento = case when v_nota is null then d.notas_seguimiento when d.notas_seguimiento = '' then v_nota else d.notas_seguimiento || E'\n' || v_nota end
            where d.id = v_id and d.user_id = v_user returning to_jsonb(d) into v_nuevo;
          else
            update public.recordatorios_persona r set estado = 'Hecho', completado_at = now()
            where r.id = v_id and r.user_id = v_user returning to_jsonb(r) into v_nuevo;
          end if;

        elsif v_tipo = 'responder_pregunta' then
          if nullif(trim(coalesce(v_a ->> 'respuesta', '')), '') is null then
            raise exception 'La respuesta no puede estar vacía' using errcode = '22023';
          end if;
          update public.preguntas q set estado = 'Respondida', respuesta = v_a ->> 'respuesta', respondida_at = now()
          where q.id = v_id and q.user_id = v_user returning to_jsonb(q) into v_nuevo;

        elsif v_tipo = 'actualizar_persona' then
          if exists (
            select 1 from jsonb_object_keys(v_cambios) k
            where k <> all (array['cargo', 'area', 'jefe_id', 'cumpleanos_dia', 'cumpleanos_mes', 'apodos_descriptores'])
          ) then
            raise exception 'Campo no permitido en actualizar_persona' using errcode = '22023';
          end if;
          v_dc := array(select jsonb_array_elements_text(v_row -> 'datos_clave'));
          for v_txt in select jsonb_array_elements_text(coalesce(v_a -> 'datos_clave_agregar', '[]'::jsonb)) loop
            v_txt := trim(v_txt);
            if v_txt <> '' and not exists (select 1 from unnest(v_dc) x where lower(x) = lower(v_txt)) then
              v_dc := v_dc || v_txt;
            end if;
          end loop;
          for v_txt in select jsonb_array_elements_text(coalesce(v_a -> 'datos_clave_quitar', '[]'::jsonb)) loop
            v_dc := array(select x from unnest(v_dc) x where lower(x) <> lower(trim(v_txt)));
          end loop;
          update public.personas p set
            cargo = case when v_cambios ? 'cargo' then coalesce(v_cambios ->> 'cargo', '') else p.cargo end,
            area = case when v_cambios ? 'area' then coalesce(v_cambios ->> 'area', '') else p.area end,
            apodos_descriptores = case when v_cambios ? 'apodos_descriptores' then coalesce(v_cambios ->> 'apodos_descriptores', '') else p.apodos_descriptores end,
            jefe_id = case when v_cambios ? 'jefe_id' then (v_cambios ->> 'jefe_id')::uuid else p.jefe_id end,
            cumpleanos_dia = case when v_cambios ? 'cumpleanos_dia' then (v_cambios ->> 'cumpleanos_dia')::integer else p.cumpleanos_dia end,
            cumpleanos_mes = case when v_cambios ? 'cumpleanos_mes' then (v_cambios ->> 'cumpleanos_mes')::integer else p.cumpleanos_mes end,
            datos_clave = v_dc
          where p.id = v_id and p.user_id = v_user returning to_jsonb(p) into v_nuevo;

        else -- actualizar_item
          if v_tabla = 'pendientes' then
            if exists (select 1 from jsonb_object_keys(v_cambios) k where k <> all (array['fecha_limite', 'prioridad', 'persona_id'])) then
              raise exception 'Campo no permitido para pendientes' using errcode = '22023';
            end if;
            update public.pendientes p set
              fecha_limite = case when v_cambios ? 'fecha_limite' then (v_cambios ->> 'fecha_limite')::date else p.fecha_limite end,
              prioridad = case when v_cambios ? 'prioridad' then v_cambios ->> 'prioridad' else p.prioridad end,
              persona_id = case when v_cambios ? 'persona_id' then (v_cambios ->> 'persona_id')::uuid else p.persona_id end
            where p.id = v_id and p.user_id = v_user returning to_jsonb(p) into v_nuevo;
          elsif v_tabla = 'delegados' then
            if exists (select 1 from jsonb_object_keys(v_cambios) k where k <> all (array['fecha_limite', 'fecha_checkin', 'persona_id'])) then
              raise exception 'Campo no permitido para delegados' using errcode = '22023';
            end if;
            update public.delegados d set
              fecha_limite = case when v_cambios ? 'fecha_limite' then (v_cambios ->> 'fecha_limite')::date else d.fecha_limite end,
              fecha_checkin = case when v_cambios ? 'fecha_checkin' then (v_cambios ->> 'fecha_checkin')::date else d.fecha_checkin end,
              persona_id = case when v_cambios ? 'persona_id' then (v_cambios ->> 'persona_id')::uuid else d.persona_id end
            where d.id = v_id and d.user_id = v_user returning to_jsonb(d) into v_nuevo;
          else
            if exists (select 1 from jsonb_object_keys(v_cambios) k where k <> all (array['persona_id'])) then
              raise exception 'Campo no permitido para preguntas' using errcode = '22023';
            end if;
            update public.preguntas q set
              persona_id = case when v_cambios ? 'persona_id' then (v_cambios ->> 'persona_id')::uuid else q.persona_id end
            where q.id = v_id and q.user_id = v_user returning to_jsonb(q) into v_nuevo;
          end if;
        end if;

        -- Solo las columnas que cambiaron.
        select coalesce(jsonb_object_agg(k, v_row -> k), '{}'::jsonb), coalesce(jsonb_object_agg(k, v_nuevo -> k), '{}'::jsonb)
          into v_antes, v_despues
        from jsonb_object_keys(v_nuevo) as k
        where k not in ('updated_at', 'busqueda') and (v_row -> k) is distinct from (v_nuevo -> k);

        v_aplicados := v_aplicados || jsonb_build_object(
          'tipo', v_tipo, 'tabla', v_tabla, 'id', v_id, 'antes', v_antes, 'despues', v_despues
        );
      end if;

    else
      raise exception 'Tipo de acción no válido' using errcode = '22023';
    end if;

    if v_motivo is not null then
      -- Si la persona nueva ya se creó, la acción en conflicto queda apuntando a su id real.
      v_out := v_a;
      if jsonb_typeof(v_a -> 'persona') = 'object' and (v_a -> 'persona') ? 'nueva_ref'
         and v_mapa ? (v_a -> 'persona' ->> 'nueva_ref') then
        v_out := jsonb_set(v_a, '{persona}', jsonb_build_object('id', v_mapa ->> (v_a -> 'persona' ->> 'nueva_ref')));
      end if;
      v_out := v_out || jsonb_build_object('conflicto', v_motivo);
      v_conflictos := v_conflictos || jsonb_build_object('indice', v_i, 'motivo', v_motivo, 'accion', v_out);
      v_pendientes := v_pendientes || v_out;
    end if;
  end loop;

  if jsonb_array_length(v_conflictos) = 0 then
    update public.capturas c
    set estado = 'aplicada', aplicados_json = c.aplicados_json || v_aplicados
    where c.id = p_captura_id and c.user_id = v_user;
  else
    update public.capturas c
    set aplicados_json = c.aplicados_json || v_aplicados,
        propuesta_json = jsonb_set(coalesce(c.propuesta_json, '{}'::jsonb), '{acciones}', v_pendientes)
    where c.id = p_captura_id and c.user_id = v_user;
  end if;

  return jsonb_build_object('aplicadas', jsonb_array_length(v_aplicados), 'conflictos', v_conflictos);
end;
$$;

revoke all on function public.aplicar_captura(uuid, jsonb) from public, anon;
grant execute on function public.aplicar_captura(uuid, jsonb) to authenticated, service_role;
