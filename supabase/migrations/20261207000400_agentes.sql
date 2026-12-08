-- Executive OS v1 — 0004: tokens y registro de accesos de agentes (Instinct)
-- Los endpoints /api/agent/* validan el token con la llave de servicio (sin sesión),
-- por eso el registro lo escribe solo el servidor; el usuario solo lo consulta.

create table public.agent_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null check (char_length(trim(nombre)) > 0),
  permiso text not null check (permiso in ('capture:write', 'briefing:read')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'), -- sha256 en hex
  prefijo text not null,                                               -- p. ej. "eos_capture_ab12" para reconocerlo en la UI
  ultimo_uso_at timestamptz,
  revocado_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_agent_tokens_user on public.agent_tokens (user_id);

-- Solo metadatos: nunca el contenido de capturas ni briefings
create table public.agent_access_log (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade, -- null si el token no se reconoció
  token_id uuid references public.agent_tokens(id) on delete set null,
  ruta text not null,
  metodo text not null,
  estado_http integer not null,
  resultado text not null, -- ok | token_invalido | token_revocado | permiso_insuficiente | limite_excedido | agentes_desactivados | entrada_invalida | error
  ip text,
  user_agent text,
  tamano_cuerpo integer,
  created_at timestamptz not null default now()
);

create index idx_agent_log_user on public.agent_access_log (user_id, created_at desc);
create index idx_agent_log_token on public.agent_access_log (token_id, created_at desc);
