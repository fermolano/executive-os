-- Executive OS v1 — 0006: funciones y vistas
-- Todas son SECURITY INVOKER: con sesión de usuario heredan RLS.
-- Las que usa el servidor con la llave de servicio (briefing para agentes y cron)
-- reciben p_user_id y filtran explícitamente por él.

-- ---------------------------------------------------------------------------
-- Inicialización idempotente del usuario: ajustes + nodo "yo"
-- La app la llama tras iniciar sesión.
-- ---------------------------------------------------------------------------
create or replace function public.asegurar_inicializacion(p_nombre text default 'Yo')
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_yo uuid;
begin
  if v_user is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;

  insert into public.ajustes_usuario (user_id) values (v_user)
  on conflict (user_id) do nothing;

  select id into v_yo from public.personas where user_id = v_user and es_yo;
  if v_yo is null then
    insert into public.personas (user_id, nombre, es_yo, categoria)
    values (v_user, coalesce(nullif(trim(p_nombre), ''), 'Yo'), true, 'Interno')
    returning id into v_yo;
  end if;

  return v_yo;
end;
$$;

-- ---------------------------------------------------------------------------
-- Fecha de "hoy" en la zona horaria del usuario (por defecto Bogotá)
-- ---------------------------------------------------------------------------
create or replace function public.hoy_local(p_user_id uuid default auth.uid())
returns date
language sql
stable
security invoker
set search_path = ''
as $$
  select (now() at time zone coalesce(
    (select a.zona_horaria from public.ajustes_usuario a where a.user_id = p_user_id),
    'America/Bogota'
  ))::date;
$$;

-- ---------------------------------------------------------------------------
-- Días hasta el próximo cumpleaños, relativo a p_hoy (29/feb → 28/feb en años no bisiestos)
-- ---------------------------------------------------------------------------
create or replace function public.dias_hasta_cumpleanos(p_mes integer, p_dia integer, p_hoy date)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_ano integer;
  v_fecha date;
begin
  if p_mes is null or p_dia is null or p_hoy is null then
    return null;
  end if;
  v_ano := extract(year from p_hoy)::integer;
  for i in 0..1 loop
    if p_mes = 2 and p_dia = 29
       and not (((v_ano + i) % 4 = 0 and (v_ano + i) % 100 <> 0) or (v_ano + i) % 400 = 0) then
      v_fecha := make_date(v_ano + i, 2, 28);
    else
      v_fecha := make_date(v_ano + i, p_mes, p_dia);
    end if;
    if v_fecha >= p_hoy then
      return v_fecha - p_hoy;
    end if;
  end loop;
  return null; -- inalcanzable
end;
$$;

-- ---------------------------------------------------------------------------
-- Delegados con semáforo calculado
-- ---------------------------------------------------------------------------
create or replace view public.delegados_con_semaforo
with (security_invoker = true)
as
select
  d.*,
  case
    when d.estado <> 'Abierto' then d.estado
    when d.fecha_limite < public.hoy_local(d.user_id) then 'Vencido'
    when d.fecha_limite <= public.hoy_local(d.user_id) + 2
      or d.fecha_checkin = public.hoy_local(d.user_id) then 'Próximo'
    else 'A tiempo'
  end as semaforo
from public.delegados d;

-- ---------------------------------------------------------------------------
-- Árbol del organigrama desde una persona hacia abajo (anti-ciclos por id)
-- ---------------------------------------------------------------------------
create or replace function public.obtener_organigrama_equipo(p_persona_id uuid)
returns table (
  persona_id uuid,
  nombre text,
  cargo text,
  area text,
  jefe_id uuid,
  profundidad integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with recursive arbol as (
    select p.id, p.user_id, p.nombre, p.cargo, p.area, p.jefe_id,
           0 as profundidad, array[p.id] as ruta
    from public.personas p
    where p.id = p_persona_id and p.activo

    union all

    select h.id, h.user_id, h.nombre, h.cargo, h.area, h.jefe_id,
           a.profundidad + 1, a.ruta || h.id
    from public.personas h
    join arbol a on h.jefe_id = a.id and h.user_id = a.user_id
    where h.activo
      and not (h.id = any(a.ruta))
      and a.profundidad < 8
  )
  select id, nombre, cargo, area, jefe_id, profundidad
  from arbol
  order by profundidad, nombre;
$$;

-- ---------------------------------------------------------------------------
-- Ficha de reunión en cascada
--   Persona consultada y sus reportes directos (N+1): todos los temas abiertos.
--   Indirectos (N+2+): solo alertas (delegados vencidos, pendientes Alta o vencidos,
--   preguntas críticas, cumpleaños <= 7 días, recordatorios ya en ventana).
-- ---------------------------------------------------------------------------
create or replace function public.obtener_briefing_cascada(
  p_persona_id uuid,
  p_incluir_equipo boolean default true
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user uuid;
  v_hoy date;
  v_result jsonb;
begin
  select p.user_id into v_user from public.personas p where p.id = p_persona_id;
  if v_user is null then
    return null;
  end if;
  v_hoy := public.hoy_local(v_user);

  with equipo as (
    select e.* from public.obtener_organigrama_equipo(p_persona_id) e
    where e.profundidad >= 1 and p_incluir_equipo
  )
  select jsonb_build_object(
    'fecha', v_hoy,
    'persona', (
      select to_jsonb(p) - 'busqueda'
             || jsonb_build_object('dias_cumpleanos',
                  public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia, v_hoy))
      from public.personas p where p.id = p_persona_id
    ),
    'temas_directos', jsonb_build_object(
      'preguntas', coalesce((
        select jsonb_agg(to_jsonb(q) order by q.es_critica desc, q.created_at desc)
        from public.preguntas q
        where q.persona_id = p_persona_id and q.estado = 'Abierta'
      ), '[]'::jsonb),
      'pendientes', coalesce((
        select jsonb_agg(to_jsonb(t) order by t.fecha_limite asc nulls last)
        from public.pendientes t
        where t.persona_id = p_persona_id and t.estado in ('Pendiente', 'En progreso')
      ), '[]'::jsonb),
      'delegados', coalesce((
        select jsonb_agg(to_jsonb(d) order by d.fecha_limite asc)
        from public.delegados_con_semaforo d
        where d.persona_id = p_persona_id and d.estado = 'Abierto'
      ), '[]'::jsonb),
      'recordatorios', coalesce((
        select jsonb_agg(to_jsonb(r) order by r.fecha_objetivo asc)
        from public.recordatorios_persona r
        where r.persona_id = p_persona_id and r.estado = 'Pendiente'
      ), '[]'::jsonb),
      'notas_recientes', coalesce((
        select jsonb_agg(to_jsonb(n) order by n.fecha desc, n.created_at desc)
        from (
          select * from public.notas_persona
          where persona_id = p_persona_id
          order by fecha desc, created_at desc
          limit 5
        ) n
      ), '[]'::jsonb)
    ),
    'equipo', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'persona_id', e.persona_id,
          'nombre', e.nombre,
          'cargo', e.cargo,
          'area', e.area,
          'profundidad', e.profundidad,
          'dias_cumpleanos', case
            when e.profundidad = 1 or public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia, v_hoy) <= 7
            then public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia, v_hoy)
          end,
          'datos_clave', case when e.profundidad = 1 then to_jsonb(p.datos_clave) else '[]'::jsonb end,
          'preguntas', coalesce((
            select jsonb_agg(to_jsonb(q) order by q.es_critica desc, q.created_at desc)
            from public.preguntas q
            where q.persona_id = e.persona_id and q.estado = 'Abierta'
              and (e.profundidad = 1 or q.es_critica)
          ), '[]'::jsonb),
          'pendientes', coalesce((
            select jsonb_agg(to_jsonb(t) order by t.fecha_limite asc nulls last)
            from public.pendientes t
            where t.persona_id = e.persona_id and t.estado in ('Pendiente', 'En progreso')
              and (e.profundidad = 1 or t.prioridad = 'Alta' or t.fecha_limite <= v_hoy)
          ), '[]'::jsonb),
          'delegados', coalesce((
            select jsonb_agg(to_jsonb(d) order by d.fecha_limite asc)
            from public.delegados_con_semaforo d
            where d.persona_id = e.persona_id and d.estado = 'Abierto'
              and (e.profundidad = 1 or d.fecha_limite < v_hoy)
          ), '[]'::jsonb),
          'recordatorios', coalesce((
            select jsonb_agg(to_jsonb(r) order by r.fecha_objetivo asc)
            from public.recordatorios_persona r
            where r.persona_id = e.persona_id and r.estado = 'Pendiente'
              and (e.profundidad = 1 or r.fecha_objetivo - r.dias_anticipacion <= v_hoy)
          ), '[]'::jsonb),
          'ultima_nota', case when e.profundidad = 1 then (
            select n.nota from public.notas_persona n
            where n.persona_id = e.persona_id
            order by n.fecha desc, n.created_at desc
            limit 1
          ) end
        )
        order by e.profundidad, e.nombre
      )
      from equipo e
      join public.personas p on p.id = e.persona_id
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Briefing del día (Hoy, /api/agent/briefing y correo).
-- Devuelve datos completos; la capa de presentación decide qué mostrar
-- (p. ej. omite datos_clave si briefing_incluye_detalle_personal = false).
-- ---------------------------------------------------------------------------
create or replace function public.obtener_briefing(p_user_id uuid default auth.uid())
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_hoy date := public.hoy_local(p_user_id);
  v_dias_cumple integer;
begin
  select coalesce(
    (select a.dias_alerta_cumpleanos from public.ajustes_usuario a where a.user_id = p_user_id), 3
  ) into v_dias_cumple;

  return jsonb_build_object(
    'fecha', v_hoy,
    'pendientes_criticos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'titulo', t.titulo, 'fecha_limite', t.fecha_limite,
        'prioridad', t.prioridad, 'persona', p.nombre,
        'vencido', t.fecha_limite < v_hoy
      ) order by t.fecha_limite asc nulls last, t.created_at)
      from public.pendientes t
      left join public.personas p on p.id = t.persona_id
      where t.user_id = p_user_id
        and t.estado in ('Pendiente', 'En progreso')
        and (t.prioridad = 'Alta' or t.fecha_limite <= v_hoy)
    ), '[]'::jsonb),
    'delegados_alerta', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'tarea', d.tarea, 'responsable', p.nombre,
        'fecha_limite', d.fecha_limite, 'fecha_checkin', d.fecha_checkin, 'semaforo', d.semaforo
      ) order by d.fecha_limite asc)
      from public.delegados_con_semaforo d
      join public.personas p on p.id = d.persona_id
      where d.user_id = p_user_id
        and d.semaforo in ('Vencido', 'Próximo')
    ), '[]'::jsonb),
    'cumpleanos', coalesce((
      select jsonb_agg(c.obj order by c.dias)
      from (
        select public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia, v_hoy) as dias,
               jsonb_build_object(
                 'persona_id', p.id, 'nombre', p.nombre, 'cargo', p.cargo, 'area', p.area,
                 'dias_faltantes', public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia, v_hoy),
                 'datos_clave', p.datos_clave
               ) as obj
        from public.personas p
        where p.user_id = p_user_id and p.activo and not p.es_yo
      ) c
      where c.dias between 0 and v_dias_cumple
    ), '[]'::jsonb),
    'recordatorios', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'persona_id', p.id, 'persona', p.nombre, 'motivo', r.motivo,
        'fecha_objetivo', r.fecha_objetivo, 'recurrencia', r.recurrencia
      ) order by r.fecha_objetivo asc)
      from public.recordatorios_persona r
      join public.personas p on p.id = r.persona_id
      where r.user_id = p_user_id
        and r.estado = 'Pendiente'
        and r.fecha_objetivo - r.dias_anticipacion <= v_hoy
    ), '[]'::jsonb),
    'preguntas_criticas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'tema', q.tema, 'area', q.area, 'persona', p.nombre
      ) order by q.created_at desc)
      from public.preguntas q
      left join public.personas p on p.id = q.persona_id
      where q.user_id = p_user_id and q.estado = 'Abierta' and q.es_critica
    ), '[]'::jsonb),
    'capturas_por_aprobar', (
      select count(*) from public.capturas c
      where c.user_id = p_user_id and c.estado = 'pendiente_aprobacion'
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Búsqueda de personas por nombre o rasgos sueltos ("señora del cafe")
-- ---------------------------------------------------------------------------
create or replace function public.buscar_personas(
  p_texto text,
  p_limite integer default 8,
  p_user_id uuid default auth.uid()
)
returns table (
  persona_id uuid,
  nombre text,
  cargo text,
  area text,
  apodos_descriptores text,
  datos_clave text[],
  relevancia real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select public.normalizar(p_texto) as t)
  select p.id, p.nombre, p.cargo, p.area, p.apodos_descriptores, p.datos_clave,
         greatest(
           extensions.similarity(p.busqueda, q.t),
           extensions.word_similarity(q.t, p.busqueda)
         ) as relevancia
  from public.personas p, q
  where p.user_id = p_user_id
    and p.activo
    and not p.es_yo
    and char_length(q.t) > 0
    and (
      p.busqueda like '%' || q.t || '%'
      or extensions.word_similarity(q.t, p.busqueda) >= 0.3
    )
  order by relevancia desc, p.nombre
  limit least(greatest(p_limite, 1), 50);
$$;

-- ---------------------------------------------------------------------------
-- Delegar un pendiente (M4 → M5) en una transacción
-- ---------------------------------------------------------------------------
create or replace function public.delegar_pendiente(
  p_pendiente_id uuid,
  p_persona_id uuid,
  p_fecha_limite date,
  p_fecha_checkin date default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_pend public.pendientes%rowtype;
  v_delegado uuid;
begin
  select * into v_pend from public.pendientes
  where id = p_pendiente_id
  for update;

  if not found then
    raise exception 'Pendiente no encontrado' using errcode = 'P0002';
  end if;
  if v_pend.estado not in ('Pendiente', 'En progreso') then
    raise exception 'El pendiente ya está %', v_pend.estado using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.personas p
    where p.id = p_persona_id and p.user_id = v_pend.user_id and p.activo and not p.es_yo
  ) then
    raise exception 'Responsable no válido' using errcode = '22023';
  end if;

  insert into public.delegados (user_id, tarea, persona_id, fecha_limite, fecha_checkin, pendiente_origen_id, notas_seguimiento)
  values (v_pend.user_id, v_pend.titulo, p_persona_id, p_fecha_limite, p_fecha_checkin, v_pend.id, v_pend.notas)
  returning id into v_delegado;

  update public.pendientes set estado = 'Delegado' where id = v_pend.id;

  return v_delegado;
end;
$$;

-- El rol anónimo no ejecuta nada de esto
revoke execute on function
  public.asegurar_inicializacion(text),
  public.hoy_local(uuid),
  public.dias_hasta_cumpleanos(integer, integer, date),
  public.obtener_organigrama_equipo(uuid),
  public.obtener_briefing_cascada(uuid, boolean),
  public.obtener_briefing(uuid),
  public.buscar_personas(text, integer, uuid),
  public.delegar_pendiente(uuid, uuid, date, date)
from public, anon;

grant execute on function
  public.asegurar_inicializacion(text),
  public.hoy_local(uuid),
  public.dias_hasta_cumpleanos(integer, integer, date),
  public.obtener_organigrama_equipo(uuid),
  public.obtener_briefing_cascada(uuid, boolean),
  public.obtener_briefing(uuid),
  public.buscar_personas(text, integer, uuid),
  public.delegar_pendiente(uuid, uuid, date, date)
to authenticated, service_role;

revoke select on public.delegados_con_semaforo from anon;
