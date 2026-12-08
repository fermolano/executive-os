-- Executive OS v1 — 0001: extensiones y utilidades
-- Diseño: docs/superpowers/specs/2026-12-07-executive-os-v1-design.md

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Mantiene updated_at en cada UPDATE
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Texto normalizado para búsqueda: minúsculas y sin acentos.
-- Se usa la forma con diccionario explícito para que sea inmutable de verdad.
create or replace function public.normalizar(p_texto text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p_texto, '')));
$$;
