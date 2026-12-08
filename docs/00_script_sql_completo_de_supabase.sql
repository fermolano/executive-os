-- ============================================================================
-- EXECUTIVE OS — SEGUNDO CEREBRO GERENCIAL
-- Script SQL Completo para Supabase (PostgreSQL 15+ con pgvector y pg_trgm)
-- Ejecutar en: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXTENSIONES NECESARIAS
-- ----------------------------------------------------------------------------
create extension if not exists "pgcrypto";
create extension if not exists "vector";
create extension if not exists "pg_trgm";

-- ----------------------------------------------------------------------------
-- 2. FUNCIÓN GENÉRICA PARA updated_at
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3. TABLA: organizaciones (Diseño 100% agnóstico a cualquier empresa)
-- ----------------------------------------------------------------------------
create table if not exists public.organizaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null,
  industria text,
  es_activa boolean not null default true,
  config_json jsonb not null default '{"dias_alerta_revision_estrategica": 30, "dias_alerta_cumpleanos": 3}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_organizaciones_user on public.organizaciones(user_id);

-- ----------------------------------------------------------------------------
-- 4. TABLA: personas (MÓDULO 6 — Quién es Quién + Organigrama Jerárquico)
-- ----------------------------------------------------------------------------
create table if not exists public.personas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organizacion_id uuid references public.organizaciones(id) on delete set null,
  nombre text not null,
  apodos_descriptores text not null default '',
  categoria text not null default 'Equipo/Soporte'
    check (categoria in ('Reporte directo', 'Junta Directiva', 'Equipo/Soporte', 'Proveedor', 'Cliente', 'Aliado/Externo')),
  cargo text not null default '',
  area text not null default '',
  empresa_externa text not null default '',
  -- 0=Junta, 1=Gerencia General/CEO, 2=Dirección, 3=Gerencia, 4=Jefatura, 5=Analista, 99=Externo
  nivel_jerarquico integer not null default 3,
  jefe_id uuid references public.personas(id) on delete set null,
  es_reporte_directo boolean not null default false,
  email text,
  telefono text,
  cumpleanos_mes integer check (cumpleanos_mes between 1 and 12),
  cumpleanos_dia integer check (cumpleanos_dia between 1 and 31),
  cumpleanos_ano integer check (cumpleanos_ano between 1920 and 2030),
  resumen_personal text not null default '',
  datos_clave text[] not null default '{}',
  activo boolean not null default true,
  embedding vector(1536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_no_auto_jefe check (jefe_id is null or jefe_id <> id)
);

create index if not exists idx_personas_user on public.personas(user_id);
create index if not exists idx_personas_org on public.personas(organizacion_id);
create index if not exists idx_personas_jefe on public.personas(jefe_id);
create index if not exists idx_personas_reporte_directo on public.personas(user_id, es_reporte_directo) where es_reporte_directo = true;
create index if not exists idx_personas_cumple on public.personas(user_id, cumpleanos_mes, cumpleanos_dia);
create index if not exists idx_personas_nombre_trgm on public.personas using gin (nombre gin_trgm_ops);
create index if not exists idx_personas_apodos_trgm on public.personas using gin (apodos_descriptores gin_trgm_ops);
create index if not exists idx_personas_embedding on public.personas using hnsw (embedding vector_cosine_ops);

-- ----------------------------------------------------------------------------
-- 5. TABLA: interacciones_persona (MÓDULO 6 — Historial vivo de encuentros)
-- ----------------------------------------------------------------------------
create table if not exists public.interacciones_persona (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  persona_id uuid not null references public.personas(id) on delete cascade,
  fecha date not null default current_date,
  tipo text not null default 'Personal'
    check (tipo in ('Personal', 'Reunion_1a1', 'Reunion_Estrategica', 'Minuta', 'Correo', 'Nota_Rapida')),
  nota text not null,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create index if not exists idx_interacciones_persona on public.interacciones_persona(persona_id, fecha desc);
create index if not exists idx_interacciones_embedding on public.interacciones_persona using hnsw (embedding vector_cosine_ops);

-- ----------------------------------------------------------------------------
-- 6. TABLA: recordatorios_persona (MÓDULO 6 — Recordatorios relacionales)
-- ----------------------------------------------------------------------------
create table if not exists public.recordatorios_persona (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  persona_id uuid not null references public.personas(id) on delete cascade,
  motivo text not null,
  fecha_objetivo date not null,
  dias_anticipacion integer not null default 0 check (dias_anticipacion >= 0 and dias_anticipacion <= 30),
  recurrencia text not null default 'Unico' check (recurrencia in ('Unico', 'Anual')),
  estado text not null default 'Pendiente' check (estado in ('Pendiente', 'Hecho', 'Pospuesto')),
  completado_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recordatorios_user_fecha on public.recordatorios_persona(user_id, estado, fecha_objetivo);
create index if not exists idx_recordatorios_persona on public.recordatorios_persona(persona_id);

-- ----------------------------------------------------------------------------
-- 7. TABLAS MÓDULO 1: documentos, fragmentos_conocimiento (RAG), tablas_excel
-- ----------------------------------------------------------------------------
create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organizacion_id uuid references public.organizaciones(id) on delete set null,
  titulo text not null,
  tipo text not null default 'PDF'
    check (tipo in ('PDF', 'Excel', 'DOCX', 'Minuta', 'Imagen', 'Audio', 'Organigrama', 'Respuesta_M2', 'Texto')),
  categoria text not null default 'General',
  ruta_storage text,
  resumen text not null default '',
  es_tabular boolean not null default false,
  metadatos_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_documentos_user on public.documentos(user_id, created_at desc);
create index if not exists idx_documentos_tipo on public.documentos(user_id, tipo);

create table if not exists public.fragmentos_conocimiento (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  documento_id uuid not null references public.documentos(id) on delete cascade,
  chunk_index integer not null default 0,
  contenido_texto text not null,
  metadatos_json jsonb not null default '{}'::jsonb,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create index if not exists idx_fragmentos_doc on public.fragmentos_conocimiento(documento_id);
create index if not exists idx_fragmentos_user on public.fragmentos_conocimiento(user_id);
create index if not exists idx_fragmentos_embedding on public.fragmentos_conocimiento using hnsw (embedding vector_cosine_ops);

-- Almacena hojas de Excel parseadas para cálculos matemáticos determinísticos exactos
create table if not exists public.tablas_excel (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  documento_id uuid not null references public.documentos(id) on delete cascade,
  nombre_hoja text not null,
  columnas_json jsonb not null default '[]'::jsonb,
  filas_json jsonb not null default '[]'::jsonb,
  resumen_numerico_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_tablas_excel_doc on public.tablas_excel(documento_id);

-- ----------------------------------------------------------------------------
-- 8. TABLAS MÓDULO 3: prioridades_estrategicas + revisiones_estrategicas
--    Soporta prioridades de EMPRESA y prioridades de cada REPORTE DIRECTO
-- ----------------------------------------------------------------------------
create table if not exists public.prioridades_estrategicas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organizacion_id uuid references public.organizaciones(id) on delete set null,
  alcance text not null default 'empresa' check (alcance in ('empresa', 'reporte_directo')),
  persona_id uuid references public.personas(id) on delete cascade,
  prioridad_padre_id uuid references public.prioridades_estrategicas(id) on delete set null,
  titulo text not null,
  descripcion text not null default '',
  impacto text not null default 'H' check (impacto in ('H', 'M', 'L')),
  urgencia text not null default 'M' check (urgencia in ('H', 'M', 'L')),
  orden_posicion integer not null default 1,
  estado_foco text not null default 'En foco'
    check (estado_foco in ('En foco', 'Desviándose', 'En riesgo', 'Completada', 'Pausada')),
  kpi_objetivo text not null default '',
  ultima_revision date,
  notas_alineacion text not null default '',
  origen text not null default 'Manual' check (origen in ('Manual', 'Propuesta_IA_M1', 'Captura_Voz')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_alcance_persona check (
    (alcance = 'empresa' and persona_id is null) or
    (alcance = 'reporte_directo' and persona_id is not null)
  ),
  constraint chk_no_auto_padre check (prioridad_padre_id is null or prioridad_padre_id <> id)
);

create index if not exists idx_prioridades_user_alcance on public.prioridades_estrategicas(user_id, alcance, orden_posicion);
create index if not exists idx_prioridades_persona on public.prioridades_estrategicas(persona_id, orden_posicion);
create index if not exists idx_prioridades_padre on public.prioridades_estrategicas(prioridad_padre_id);

create table if not exists public.revisiones_estrategicas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  persona_id uuid not null references public.personas(id) on delete cascade,
  fecha date not null default current_date,
  estado_general text not null default 'En foco'
    check (estado_general in ('En foco', 'Desviándose', 'En riesgo')),
  resumen_reunion text not null,
  ajustes_acordados text not null default '',
  proxima_revision_sugerida date,
  created_at timestamptz not null default now()
);

create index if not exists idx_revisiones_persona_fecha on public.revisiones_estrategicas(persona_id, fecha desc);

-- ----------------------------------------------------------------------------
-- 9. TABLA MÓDULO 2: preguntas (Con sincronización automática a M1)
-- ----------------------------------------------------------------------------
create table if not exists public.preguntas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organizacion_id uuid references public.organizaciones(id) on delete set null,
  tema text not null,
  pregunta text not null,
  area text not null default 'General',
  persona_id uuid references public.personas(id) on delete set null,
  prioridad_id uuid references public.prioridades_estrategicas(id) on delete set null,
  es_critica boolean not null default false,
  estado text not null default 'Abierta' check (estado in ('Abierta', 'Respondida', 'Archivada')),
  respuesta text not null default '',
  documento_m1_id uuid references public.documentos(id) on delete set null,
  respondida_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_preguntas_user_estado on public.preguntas(user_id, estado);
create index if not exists idx_preguntas_area on public.preguntas(user_id, area);
create index if not exists idx_preguntas_persona on public.preguntas(persona_id);

-- ----------------------------------------------------------------------------
-- 10. TABLA MÓDULO 4: pendientes (Ejecución personal)
-- ----------------------------------------------------------------------------
create table if not exists public.pendientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organizacion_id uuid references public.organizaciones(id) on delete set null,
  titulo text not null,
  notas text not null default '',
  fecha_limite date,
  prioridad text not null default 'Media' check (prioridad in ('Alta', 'Media', 'Baja')),
  persona_id uuid references public.personas(id) on delete set null,
  prioridad_id uuid references public.prioridades_estrategicas(id) on delete set null,
  estado text not null default 'Pendiente' check (estado in ('Pendiente', 'En progreso', 'Completado', 'Delegado')),
  completado_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pendientes_user_estado on public.pendientes(user_id, estado, fecha_limite);
create index if not exists idx_pendientes_persona on public.pendientes(persona_id);
create index if not exists idx_pendientes_prioridad on public.pendientes(prioridad_id);

-- ----------------------------------------------------------------------------
-- 11. TABLA MÓDULO 5: delegados (Seguimiento operativo a terceros)
-- ----------------------------------------------------------------------------
create table if not exists public.delegados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organizacion_id uuid references public.organizaciones(id) on delete set null,
  tarea text not null,
  persona_id uuid not null references public.personas(id) on delete restrict,
  fecha_limite date not null,
  fecha_checkin date,
  prioridad_id uuid references public.prioridades_estrategicas(id) on delete set null,
  pendiente_origen_id uuid references public.pendientes(id) on delete set null,
  estado text not null default 'A tiempo' check (estado in ('A tiempo', 'Próximo', 'Vencido', 'Completado', 'Cancelado')),
  notas_seguimiento text not null default '',
  completado_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_delegados_user_estado on public.delegados(user_id, estado, fecha_limite);
create index if not exists idx_delegados_persona on public.delegados(persona_id);
create index if not exists idx_delegados_prioridad on public.delegados(prioridad_id);

-- ----------------------------------------------------------------------------
-- 12. TABLA DE TRAZABILIDAD Y BANDEJA DE APROBACIÓN: capturas_log
-- ----------------------------------------------------------------------------
create table if not exists public.capturas_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  canal text not null default 'Barra_Hoy'
    check (canal in ('Barra_Hoy', 'Wispr_Flow', 'Instinct', 'Minuta_M1', 'Audio_M1', 'Import_CSV', 'Correo')),
  texto_original text not null,
  propuesta_json jsonb not null default '[]'::jsonb,
  confianza numeric(3,2) not null default 1.00,
  estado text not null default 'aplicado'
    check (estado in ('pendiente_aprobacion', 'aplicado', 'descartado', 'deshecho')),
  registros_creados_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_capturas_user_estado on public.capturas_log(user_id, estado, created_at desc);

-- ----------------------------------------------------------------------------
-- 13. TRIGGERS DE updated_at
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'organizaciones', 'personas', 'recordatorios_persona', 'documentos',
    'prioridades_estrategicas', 'preguntas', 'pendientes', 'delegados'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', t, t);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.handle_updated_at();', t, t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 14. SEGURIDAD: ROW LEVEL SECURITY (RLS) ESTRICTO (SOLO EL DUEÑO)
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'organizaciones', 'personas', 'interacciones_persona', 'recordatorios_persona',
    'documentos', 'fragmentos_conocimiento', 'tablas_excel',
    'prioridades_estrategicas', 'revisiones_estrategicas',
    'preguntas', 'pendientes', 'delegados', 'capturas_log'
  ] loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists "owner_all_%I" on public.%I;', t, t);
    execute format(
      'create policy "owner_all_%I" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id);',
      t, t
    );
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 15. BUCKET PRIVADO EN SUPABASE STORAGE (Módulo 1)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('documentos_privados', 'documentos_privados', false)
on conflict (id) do nothing;

drop policy if exists "storage_owner_all" on storage.objects;
create policy "storage_owner_all"
on storage.objects for all
using (bucket_id = 'documentos_privados' and auth.uid()::text = (storage.foldername(name))[1])
with check (bucket_id = 'documentos_privados' and auth.uid()::text = (storage.foldername(name))[1]);

-- ----------------------------------------------------------------------------
-- 16. FUNCIONES DE UTILIDAD, ORGANIGRAMA RECURSIVO, RAG Y BRECHAS
-- ----------------------------------------------------------------------------

-- 16.1 Días hasta el próximo cumpleaños (maneja cambio de año y 29 de febrero)
create or replace function public.dias_hasta_cumpleanos(p_mes integer, p_dia integer)
returns integer
language plpgsql
immutable
as $$
declare
  v_hoy date := current_date;
  v_ano integer := extract(year from v_hoy)::integer;
  v_dia_seguro integer;
  v_fecha date;
begin
  if p_mes is null or p_dia is null then
    return null;
  end if;
  -- Ajustar 29 de febrero en años no bisiestos al 28 de febrero
  if p_mes = 2 and p_dia = 29 and not ((v_ano % 4 = 0 and v_ano % 100 <> 0) or (v_ano % 400 = 0)) then
    v_dia_seguro := 28;
  else
    v_dia_seguro := p_dia;
  end if;
  v_fecha := make_date(v_ano, p_mes, v_dia_seguro);
  if v_fecha < v_hoy then
    v_ano := v_ano + 1;
    if p_mes = 2 and p_dia = 29 and not ((v_ano % 4 = 0 and v_ano % 100 <> 0) or (v_ano % 400 = 0)) then
      v_dia_seguro := 28;
    else
      v_dia_seguro := p_dia;
    end if;
    v_fecha := make_date(v_ano, p_mes, v_dia_seguro);
  end if;
  return (v_fecha - v_hoy);
end;
$$;

-- 16.2 Árbol recursivo del organigrama desde cualquier líder hacia abajo
create or replace function public.obtener_organigrama_equipo(p_persona_id uuid)
returns table (
  persona_id uuid,
  nombre text,
  cargo text,
  area text,
  categoria text,
  nivel_jerarquico integer,
  jefe_id uuid,
  profundidad integer,
  ruta_nombres text[]
)
language sql
security invoker
stable
as $$
  with recursive arbol as (
    select
      p.id as persona_id,
      p.nombre,
      p.cargo,
      p.area,
      p.categoria,
      p.nivel_jerarquico,
      p.jefe_id,
      0 as profundidad,
      array[p.nombre] as ruta_nombres
    from public.personas p
    where p.id = p_persona_id and p.activo = true

    union all

    select
      hijo.id,
      hijo.nombre,
      hijo.cargo,
      hijo.area,
      hijo.categoria,
      hijo.nivel_jerarquico,
      hijo.jefe_id,
      a.profundidad + 1,
      a.ruta_nombres || hijo.nombre
    from public.personas hijo
    inner join arbol a on hijo.jefe_id = a.persona_id
    where hijo.activo = true
      and not (hijo.nombre = any(a.ruta_nombres)) -- Protección anti-ciclos
      and a.profundidad < 8
  )
  select * from arbol order by profundidad asc, nivel_jerarquico asc, nombre asc;
$$;

-- 16.3 Briefing de Reunión en Cascada (Estratégico + Operativo + Equipo + Personal)
-- Regla de ruido:
--   profundidad = 0 (líder) y 1 (reportes directos): TODOS los temas abiertos + personal
--   profundidad >= 2 (indirectos): SOLO alertas críticas (vencidos, prioridad Alta, cumpleaños <= 7d, recordatorios activos)
create or replace function public.obtener_briefing_cascada(
  p_persona_id uuid,
  p_incluir_equipo boolean default true
)
returns jsonb
language plpgsql
security invoker
stable
as $$
declare
  v_result jsonb;
begin
  with equipo as (
    select * from public.obtener_organigrama_equipo(p_persona_id)
    where p_incluir_equipo or profundidad = 0
  ),
  lider as (
    select
      p.*,
      public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia) as dias_cumple
    from public.personas p
    where p.id = p_persona_id
  )
  select jsonb_build_object(
    'persona', (select to_jsonb(l) - 'embedding' from lider l),
    'prioridades_estrategicas', coalesce((
      select jsonb_agg(to_jsonb(pe) order by pe.orden_posicion asc)
      from public.prioridades_estrategicas pe
      where pe.persona_id = p_persona_id
        and pe.alcance = 'reporte_directo'
        and pe.estado_foco not in ('Completada')
    ), '[]'::jsonb),
    'ultima_revision_estrategica', (
      select to_jsonb(re)
      from public.revisiones_estrategicas re
      where re.persona_id = p_persona_id
      order by re.fecha desc
      limit 1
    ),
    'temas_directos', jsonb_build_object(
      'preguntas_m2', coalesce((
        select jsonb_agg(to_jsonb(q) order by q.es_critica desc, q.created_at desc)
        from public.preguntas q
        where q.persona_id = p_persona_id and q.estado = 'Abierta'
      ), '[]'::jsonb),
      'pendientes_m4', coalesce((
        select jsonb_agg(to_jsonb(t) order by t.fecha_limite asc nulls last)
        from public.pendientes t
        where t.persona_id = p_persona_id and t.estado in ('Pendiente', 'En progreso')
      ), '[]'::jsonb),
      'delegados_m5', coalesce((
        select jsonb_agg(to_jsonb(d) order by d.fecha_limite asc)
        from public.delegados d
        where d.persona_id = p_persona_id and d.estado not in ('Completado', 'Cancelado')
      ), '[]'::jsonb),
      'recordatorios_m6', coalesce((
        select jsonb_agg(to_jsonb(r) order by r.fecha_objetivo asc)
        from public.recordatorios_persona r
        where r.persona_id = p_persona_id and r.estado = 'Pendiente'
      ), '[]'::jsonb),
      'interacciones_recientes', coalesce((
        select jsonb_agg((to_jsonb(i) - 'embedding') order by i.fecha desc)
        from (
          select * from public.interacciones_persona
          where persona_id = p_persona_id
          order by fecha desc limit 5
        ) i
      ), '[]'::jsonb)
    ),
    'equipo_cascada', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'persona_id', e.persona_id,
          'nombre', e.nombre,
          'cargo', e.cargo,
          'area', e.area,
          'profundidad', e.profundidad,
          'dias_cumpleanos', public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia),
          'datos_clave', p.datos_clave,
          'preguntas_m2', coalesce((
            select jsonb_agg(to_jsonb(q))
            from public.preguntas q
            where q.persona_id = e.persona_id
              and q.estado = 'Abierta'
              and (e.profundidad = 1 or q.es_critica = true)
          ), '[]'::jsonb),
          'pendientes_m4', coalesce((
            select jsonb_agg(to_jsonb(t))
            from public.pendientes t
            where t.persona_id = e.persona_id
              and t.estado in ('Pendiente', 'En progreso')
              and (e.profundidad = 1 or t.prioridad = 'Alta' or t.fecha_limite <= current_date)
          ), '[]'::jsonb),
          'delegados_m5', coalesce((
            select jsonb_agg(to_jsonb(d))
            from public.delegados d
            where d.persona_id = e.persona_id
              and d.estado not in ('Completado', 'Cancelado')
              and (e.profundidad = 1 or d.estado = 'Vencido' or d.fecha_limite < current_date)
          ), '[]'::jsonb),
          'recordatorios_m6', coalesce((
            select jsonb_agg(to_jsonb(r))
            from public.recordatorios_persona r
            where r.persona_id = e.persona_id
              and r.estado = 'Pendiente'
          ), '[]'::jsonb),
          'ultima_nota_personal', (
            select nota from public.interacciones_persona ip
            where ip.persona_id = e.persona_id
            order by ip.fecha desc limit 1
          )
        )
        order by e.profundidad asc, e.nombre asc
      )
      from equipo e
      join public.personas p on p.id = e.persona_id
      where e.profundidad >= 1
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

-- 16.4 Búsqueda Semántica en Base de Conocimiento (RAG M1)
create or replace function public.buscar_conocimiento_rag(
  p_query_embedding vector(1536),
  p_match_threshold float default 0.55,
  p_match_count integer default 8
)
returns table (
  fragmento_id uuid,
  documento_id uuid,
  documento_titulo text,
  documento_tipo text,
  contenido_texto text,
  similitud float
)
language sql
security invoker
stable
as $$
  select
    f.id as fragmento_id,
    d.id as documento_id,
    d.titulo as documento_titulo,
    d.tipo as documento_tipo,
    f.contenido_texto,
    1 - (f.embedding <=> p_query_embedding) as similitud
  from public.fragmentos_conocimiento f
  join public.documentos d on d.id = f.documento_id
  where f.embedding is not null
    and (1 - (f.embedding <=> p_query_embedding)) >= p_match_threshold
  order by f.embedding <=> p_query_embedding
  limit p_match_count;
$$;

-- 16.5 Búsqueda Semántica + Descriptores en Quién es Quién (M6)
create or replace function public.buscar_personas_semantico(
  p_query_text text,
  p_query_embedding vector(1536) default null,
  p_limit integer default 6
)
returns table (
  persona_id uuid,
  nombre text,
  cargo text,
  area text,
  apodos_descriptores text,
  datos_clave text[],
  relevancia float
)
language sql
security invoker
stable
as $$
  select
    p.id as persona_id,
    p.nombre,
    p.cargo,
    p.area,
    p.apodos_descriptores,
    p.datos_clave,
    greatest(
      coalesce(similarity(p.nombre, p_query_text), 0),
      coalesce(similarity(p.apodos_descriptores, p_query_text), 0),
      coalesce(similarity(p.resumen_personal, p_query_text), 0),
      case
        when p_query_embedding is not null and p.embedding is not null
        then (1 - (p.embedding <=> p_query_embedding))
        else 0
      end
    )::float as relevancia
  from public.personas p
  where p.activo = true
    and (
      p.nombre ilike '%' || p_query_text || '%'
      or p.apodos_descriptores ilike '%' || p_query_text || '%'
      or p.resumen_personal ilike '%' || p_query_text || '%'
      or array_to_string(p.datos_clave, ' ') ilike '%' || p_query_text || '%'
      or (p_query_embedding is not null and p.embedding is not null and (1 - (p.embedding <=> p_query_embedding)) > 0.50)
    )
  order by relevancia desc
  limit p_limit;
$$;

-- 16.6 Detector de Brechas Estratégicas (M3)
create or replace function public.detectar_brechas_estrategicas(p_dias_cadencia integer default 30)
returns jsonb
language sql
security invoker
stable
as $$
  select jsonb_build_object(
    -- 1) Prioridades de empresa sin ningún reporte directo empujándolas
    'prioridades_huerfanas', coalesce((
      select jsonb_agg(jsonb_build_object('id', pe.id, 'titulo', pe.titulo, 'orden', pe.orden_posicion))
      from public.prioridades_estrategicas pe
      where pe.alcance = 'empresa'
        and pe.estado_foco not in ('Completada', 'Pausada')
        and not exists (
          select 1 from public.prioridades_estrategicas sub
          where sub.prioridad_padre_id = pe.id
            and sub.estado_foco not in ('Completada', 'Pausada')
        )
    ), '[]'::jsonb),

    -- 2) Deriva táctica: reportes directos con >= 3 delegados activos sin vínculo a prioridad estratégica
    'deriva_tactica', coalesce((
      select jsonb_agg(jsonb_build_object(
        'persona_id', p.id,
        'nombre', p.nombre,
        'cargo', p.cargo,
        'delegados_sin_estrategia', cnt.total
      ))
      from public.personas p
      join (
        select persona_id, count(*) as total
        from public.delegados
        where estado not in ('Completado', 'Cancelado')
          and prioridad_id is null
        group by persona_id
        having count(*) >= 3
      ) cnt on cnt.persona_id = p.id
      where p.es_reporte_directo = true and p.activo = true
    ), '[]'::jsonb),

    -- 3) Alerta de cadencia: reportes directos sin revisión estratégica en > p_dias_cadencia días
    'sin_revision_reciente', coalesce((
      select jsonb_agg(jsonb_build_object(
        'persona_id', p.id,
        'nombre', p.nombre,
        'cargo', p.cargo,
        'ultima_revision', ult.fecha_ult,
        'dias_transcurridos', case when ult.fecha_ult is null then null else (current_date - ult.fecha_ult) end
      ))
      from public.personas p
      left join (
        select persona_id, max(fecha) as fecha_ult
        from public.revisiones_estrategicas
        group by persona_id
      ) ult on ult.persona_id = p.id
      where p.es_reporte_directo = true
        and p.activo = true
        and (ult.fecha_ult is null or (current_date - ult.fecha_ult) > p_dias_cadencia)
    ), '[]'::jsonb)
  );
$$;

-- 16.7 Briefing Matutino Consolidado (para /hoy y /briefing-agente 6:30 AM)
create or replace function public.obtener_briefing_matutino(p_dias_cumple integer default 3)
returns jsonb
language sql
security invoker
stable
as $$
  select jsonb_build_object(
    'fecha', current_date,
    'top_prioridades_m3', coalesce((
      select jsonb_agg(to_jsonb(pe) order by pe.orden_posicion asc)
      from (
        select id, titulo, impacto, urgencia, orden_posicion, estado_foco
        from public.prioridades_estrategicas
        where alcance = 'empresa' and estado_foco not in ('Completada', 'Pausada')
        order by orden_posicion asc
        limit 3
      ) pe
    ), '[]'::jsonb),
    'pendientes_criticos_m4', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'titulo', t.titulo, 'fecha_limite', t.fecha_limite,
        'prioridad', t.prioridad, 'persona', p.nombre
      ) order by t.fecha_limite asc nulls last)
      from public.pendientes t
      left join public.personas p on p.id = t.persona_id
      where t.estado in ('Pendiente', 'En progreso')
        and (t.prioridad = 'Alta' or t.fecha_limite <= current_date)
    ), '[]'::jsonb),
    'delegados_alerta_m5', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'tarea', d.tarea, 'responsable', p.nombre,
        'fecha_limite', d.fecha_limite, 'fecha_checkin', d.fecha_checkin, 'estado', d.estado
      ) order by d.fecha_limite asc)
      from public.delegados d
      join public.personas p on p.id = d.persona_id
      where d.estado not in ('Completado', 'Cancelado')
        and (d.estado in ('Vencido', 'Próximo') or d.fecha_limite <= current_date + 2 or d.fecha_checkin = current_date)
    ), '[]'::jsonb),
    'cumpleanos_proximos_m6', coalesce((
      select jsonb_agg(jsonb_build_object(
        'persona_id', p.id, 'nombre', p.nombre, 'cargo', p.cargo, 'area', p.area,
        'dias_faltantes', public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia),
        'datos_clave', p.datos_clave
      ) order by public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia) asc)
      from public.personas p
      where p.activo = true
        and public.dias_hasta_cumpleanos(p.cumpleanos_mes, p.cumpleanos_dia) between 0 and p_dias_cumple
    ), '[]'::jsonb),
    'recordatorios_personas_m6', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'persona_id', p.id, 'persona', p.nombre, 'motivo', r.motivo,
        'fecha_objetivo', r.fecha_objetivo, 'recurrencia', r.recurrencia
      ) order by r.fecha_objetivo asc)
      from public.recordatorios_persona r
      join public.personas p on p.id = r.persona_id
      where r.estado = 'Pendiente'
        and (r.fecha_objetivo - r.dias_anticipacion) <= current_date + 3
    ), '[]'::jsonb),
    'preguntas_criticas_m2', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'tema', q.tema, 'area', q.area, 'persona', p.nombre
      ) order by q.es_critica desc, q.created_at desc)
      from (
        select * from public.preguntas
        where estado = 'Abierta'
        order by es_critica desc, created_at desc
        limit 5
      ) q
      left join public.personas p on p.id = q.persona_id
    ), '[]'::jsonb),
    'alertas_estrategicas_m3', public.detectar_brechas_estrategicas(30)
  );
$$;