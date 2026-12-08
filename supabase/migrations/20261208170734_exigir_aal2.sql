-- Executive OS v1: exigir AAL2 (MFA completado) a nivel de datos.
-- Las politicas RESTRICTIVE se combinan con AND con las permisivas del dueno,
-- de modo que un JWT aal1 (solo contrasena) no lee ni escribe nada.
-- service_role omite RLS, asi que los agentes y el cron no se ven afectados.

do $$
declare
  t text;
begin
  foreach t in array array[
    'ajustes_usuario', 'capturas', 'personas', 'notas_persona', 'recordatorios_persona',
    'preguntas', 'pendientes', 'delegados', 'agent_tokens'
  ] loop
    execute format(
      'create policy exigir_aal2 on public.%I as restrictive for all to authenticated '
      'using ((select auth.jwt()->>''aal'') = ''aal2'') '
      'with check ((select auth.jwt()->>''aal'') = ''aal2'');',
      t
    );
  end loop;
end $$;

create policy exigir_aal2 on public.agent_access_log as restrictive for select to authenticated
  using ((select auth.jwt()->>'aal') = 'aal2');
