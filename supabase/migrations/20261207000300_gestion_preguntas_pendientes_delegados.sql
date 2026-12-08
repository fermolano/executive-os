-- Executive OS v1 — 0003: M2 preguntas, M4 pendientes, M5 delegados

create table public.preguntas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tema text not null check (char_length(trim(tema)) > 0),
  pregunta text not null default '',
  area text not null default 'General',
  persona_id uuid references public.personas(id) on delete set null,
  es_critica boolean not null default false,
  estado text not null default 'Abierta' check (estado in ('Abierta', 'Respondida', 'Archivada')),
  respuesta text not null default '',
  respondida_at timestamptz,
  captura_id uuid references public.capturas(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_preguntas_user_estado on public.preguntas (user_id, estado);
create index idx_preguntas_persona on public.preguntas (persona_id) where estado = 'Abierta';

create table public.pendientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null check (char_length(trim(titulo)) > 0),
  notas text not null default '',
  fecha_limite date,
  prioridad text not null default 'Media' check (prioridad in ('Alta', 'Media', 'Baja')),
  persona_id uuid references public.personas(id) on delete set null,
  estado text not null default 'Pendiente'
    check (estado in ('Pendiente', 'En progreso', 'Completado', 'Delegado')),
  completado_at timestamptz,
  captura_id uuid references public.capturas(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_pendientes_user_estado on public.pendientes (user_id, estado, fecha_limite);
create index idx_pendientes_persona on public.pendientes (persona_id);

-- Estado guardado: solo Abierto/Completado/Cancelado.
-- El semáforo (A tiempo / Próximo / Vencido) se calcula en la vista delegados_con_semaforo.
create table public.delegados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tarea text not null check (char_length(trim(tarea)) > 0),
  persona_id uuid not null references public.personas(id) on delete restrict,
  fecha_limite date not null,
  fecha_checkin date,
  pendiente_origen_id uuid references public.pendientes(id) on delete set null,
  estado text not null default 'Abierto' check (estado in ('Abierto', 'Completado', 'Cancelado')),
  notas_seguimiento text not null default '',
  completado_at timestamptz,
  captura_id uuid references public.capturas(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_delegados_checkin check (fecha_checkin is null or fecha_checkin <= fecha_limite)
);

create index idx_delegados_user_estado on public.delegados (user_id, estado, fecha_limite);
create index idx_delegados_persona on public.delegados (persona_id);

create trigger trg_preguntas_updated_at before update on public.preguntas
  for each row execute function public.handle_updated_at();
create trigger trg_pendientes_updated_at before update on public.pendientes
  for each row execute function public.handle_updated_at();
create trigger trg_delegados_updated_at before update on public.delegados
  for each row execute function public.handle_updated_at();
