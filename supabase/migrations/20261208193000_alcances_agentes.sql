-- Alcances por token: un token puede tener varios alcances del catálogo.
-- permiso queda como el alcance con el que se creó (legado); la autorización usa alcances.

alter table public.agent_tokens add column alcances text[];

update public.agent_tokens set alcances = array[permiso] where alcances is null;

-- Inserciones que solo traen el permiso legado reciben ese alcance.
create or replace function public.alcances_desde_permiso()
returns trigger
language plpgsql
as $$
begin
  if new.alcances is null then
    new.alcances := array[new.permiso];
  end if;
  return new;
end;
$$;

create trigger agent_tokens_alcances_desde_permiso
  before insert or update on public.agent_tokens
  for each row execute function public.alcances_desde_permiso();

alter table public.agent_tokens alter column alcances set not null;

alter table public.agent_tokens add constraint agent_tokens_alcances_validos check (
  cardinality(alcances) between 1 and 9
  and alcances <@ array[
    'briefing:read',
    'capture:write',
    'consulta:read',
    'personas:read',
    'modulos:read',
    'pendientes:write',
    'delegados:write',
    'preguntas:write',
    'recordatorios:write'
  ]::text[]
);
