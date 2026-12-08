-- Executive OS v1 — 0002: ajustes, capturas y M6 (personas, notas, recordatorios)

-- ---------------------------------------------------------------------------
-- ajustes_usuario: una fila por usuario
-- ---------------------------------------------------------------------------
create table public.ajustes_usuario (
  user_id uuid primary key references auth.users(id) on delete cascade,
  zona_horaria text not null default 'America/Bogota',
  correo_briefing text,
  hora_briefing time not null default '06:30',
  briefing_incluye_detalle_personal boolean not null default false,
  dias_alerta_cumpleanos integer not null default 3 check (dias_alerta_cumpleanos between 0 and 30),
  acceso_agentes_activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- capturas: bandeja de aprobación y trazabilidad (se crea antes porque
-- los registros de dominio guardan captura_id)
-- ---------------------------------------------------------------------------
create table public.capturas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  canal text not null default 'App' check (canal in ('App', 'Instinct')),
  texto_original text not null check (char_length(texto_original) between 1 and 5000),
  estado text not null default 'procesando'
    check (estado in ('procesando', 'pendiente_aprobacion', 'aplicada', 'descartada', 'error')),
  propuesta_json jsonb,
  aplicados_json jsonb not null default '[]'::jsonb,
  error_detalle text,
  modelo text,
  tokens_entrada integer,
  tokens_salida integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_capturas_user_estado on public.capturas (user_id, estado, created_at desc);

-- ---------------------------------------------------------------------------
-- personas (M6): directorio y organigrama. Una fila es_yo = true por usuario.
-- Reportes directos = personas con jefe_id = id del nodo "yo".
-- ---------------------------------------------------------------------------
create table public.personas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null check (char_length(trim(nombre)) > 0),
  apodos_descriptores text not null default '',
  categoria text not null default 'Interno'
    check (categoria in ('Interno', 'Junta Directiva', 'Proveedor', 'Cliente', 'Aliado/Externo')),
  cargo text not null default '',
  area text not null default '',
  empresa_externa text not null default '',
  jefe_id uuid references public.personas(id) on delete set null,
  es_yo boolean not null default false,
  email text,
  telefono text,
  cumpleanos_dia integer,
  cumpleanos_mes integer,
  cumpleanos_ano integer check (cumpleanos_ano between 1900 and 2100),
  resumen_personal text not null default '',
  datos_clave text[] not null default '{}',
  activo boolean not null default true,
  busqueda text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_personas_no_auto_jefe check (jefe_id is null or jefe_id <> id),
  constraint chk_personas_yo_sin_jefe check (not es_yo or jefe_id is null),
  constraint chk_personas_cumple_completo check ((cumpleanos_dia is null) = (cumpleanos_mes is null)),
  constraint chk_personas_cumple_valido check (
    cumpleanos_mes is null or (
      cumpleanos_mes between 1 and 12
      and cumpleanos_dia between 1 and (
        case when cumpleanos_mes in (4, 6, 9, 11) then 30
             when cumpleanos_mes = 2 then 29
             else 31 end
      )
    )
  )
);

create unique index uq_personas_un_yo on public.personas (user_id) where es_yo;
create index idx_personas_user on public.personas (user_id) where activo;
create index idx_personas_jefe on public.personas (jefe_id);
create index idx_personas_cumple on public.personas (user_id, cumpleanos_mes, cumpleanos_dia);
create index idx_personas_busqueda_trgm on public.personas using gin (busqueda extensions.gin_trgm_ops);

-- Mantiene la columna de búsqueda normalizada
create or replace function public.personas_set_busqueda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.busqueda := public.normalizar(concat_ws(' ',
    new.nombre, new.apodos_descriptores, new.cargo, new.area,
    new.empresa_externa, new.resumen_personal, array_to_string(new.datos_clave, ' ')
  ));
  return new;
end;
$$;

create trigger trg_personas_busqueda
before insert or update of nombre, apodos_descriptores, cargo, area, empresa_externa, resumen_personal, datos_clave
on public.personas
for each row execute function public.personas_set_busqueda();

-- Impide ciclos en el organigrama y jefes de otro usuario
create or replace function public.personas_validar_jefe()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actual uuid := new.jefe_id;
  v_pasos integer := 0;
begin
  if new.jefe_id is null then
    return new;
  end if;

  if not exists (
    select 1 from public.personas p where p.id = new.jefe_id and p.user_id = new.user_id
  ) then
    raise exception 'El jefe indicado no existe' using errcode = '23503';
  end if;

  while v_actual is not null loop
    if v_actual = new.id then
      raise exception 'El cambio crearía un ciclo en el organigrama' using errcode = '23514';
    end if;
    v_pasos := v_pasos + 1;
    if v_pasos > 50 then
      raise exception 'Organigrama demasiado profundo o con ciclo existente' using errcode = '23514';
    end if;
    select p.jefe_id into v_actual from public.personas p where p.id = v_actual;
  end loop;

  return new;
end;
$$;

create trigger trg_personas_validar_jefe
before insert or update of jefe_id on public.personas
for each row execute function public.personas_validar_jefe();

-- ---------------------------------------------------------------------------
-- notas_persona (M6): historial de interacciones y datos puntuales
-- ---------------------------------------------------------------------------
create table public.notas_persona (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  persona_id uuid not null references public.personas(id) on delete cascade,
  fecha date not null default current_date,
  tipo text not null default 'Nota_Rapida' check (tipo in ('Personal', 'Reunion_1a1', 'Nota_Rapida')),
  nota text not null check (char_length(trim(nota)) > 0),
  captura_id uuid references public.capturas(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_notas_persona on public.notas_persona (persona_id, fecha desc);

-- ---------------------------------------------------------------------------
-- recordatorios_persona (M6)
-- ---------------------------------------------------------------------------
create table public.recordatorios_persona (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  persona_id uuid not null references public.personas(id) on delete cascade,
  motivo text not null check (char_length(trim(motivo)) > 0),
  fecha_objetivo date not null,
  dias_anticipacion integer not null default 0 check (dias_anticipacion in (0, 1, 3)),
  recurrencia text not null default 'Unico' check (recurrencia in ('Unico', 'Anual')),
  estado text not null default 'Pendiente' check (estado in ('Pendiente', 'Hecho')),
  completado_at timestamptz,
  captura_id uuid references public.capturas(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_recordatorios_user on public.recordatorios_persona (user_id, estado, fecha_objetivo);
create index idx_recordatorios_persona on public.recordatorios_persona (persona_id);

-- updated_at
create trigger trg_ajustes_updated_at before update on public.ajustes_usuario
  for each row execute function public.handle_updated_at();
create trigger trg_capturas_updated_at before update on public.capturas
  for each row execute function public.handle_updated_at();
create trigger trg_personas_updated_at before update on public.personas
  for each row execute function public.handle_updated_at();
create trigger trg_recordatorios_updated_at before update on public.recordatorios_persona
  for each row execute function public.handle_updated_at();
