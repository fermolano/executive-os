-- Executive OS v1: privilegios explicitos de tablas.
-- Los proyectos Supabase nuevos NO otorgan privilegios a anon/authenticated por defecto
-- (sin esto, PostgREST responde 42501). Minimo privilegio, alineado con las politicas RLS.
-- anon no recibe nada.

grant select, insert, update, delete on
  public.ajustes_usuario,
  public.capturas,
  public.personas,
  public.notas_persona,
  public.recordatorios_persona,
  public.preguntas,
  public.pendientes,
  public.delegados
to authenticated;

-- Tokens: sin delete (no hay politica delete; queda historial, se revocan con update)
grant select, insert, update on public.agent_tokens to authenticated;

-- Registro de accesos: solo lectura para el dueno; lo escribe service_role
grant select on public.agent_access_log to authenticated;

grant select on public.delegados_con_semaforo to authenticated;

-- Secuencias: authenticated no inserta en tablas con identity (agent_access_log es
-- solo lectura para el), asi que no se le concede nada. Las funciones ya tienen
-- sus grants de execute en sus propias migraciones.

-- service_role (agentes, cron, seed)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Futuras tablas/secuencias creadas por el rol que migra: solo service_role.
-- NO se dan default privileges a anon ni authenticated: cada tabla nueva debe
-- conceder sus privilegios de forma explicita en su propia migracion.
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
