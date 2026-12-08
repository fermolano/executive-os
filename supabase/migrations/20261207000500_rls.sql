-- Executive OS v1 — 0005: Row Level Security
-- Regla general: cada usuario solo ve y modifica sus filas.

do $$
declare
  t text;
begin
  foreach t in array array[
    'ajustes_usuario', 'capturas', 'personas', 'notas_persona', 'recordatorios_persona',
    'preguntas', 'pendientes', 'delegados'
  ] loop
    execute format('alter table public.%I enable row level security;', t);
    execute format(
      'create policy %I on public.%I for all to authenticated '
      'using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);',
      'owner_all_' || t, t
    );
  end loop;
end $$;

-- Tokens: el dueño los ve, los crea y los revoca (update); no hay delete (queda historial)
alter table public.agent_tokens enable row level security;
create policy owner_select_agent_tokens on public.agent_tokens for select to authenticated
  using ((select auth.uid()) = user_id);
create policy owner_insert_agent_tokens on public.agent_tokens for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy owner_update_agent_tokens on public.agent_tokens for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Registro: solo lectura para el dueño; lo escribe el servidor con la llave de servicio
alter table public.agent_access_log enable row level security;
create policy owner_select_agent_access_log on public.agent_access_log for select to authenticated
  using ((select auth.uid()) = user_id);

-- El rol anónimo no necesita nada de este esquema
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
