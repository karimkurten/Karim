-- PM & Implementation Job Board — migration 1: extensions + text-search config
-- Target: Supabase Free Postgres (also runs on vanilla PostgreSQL 14+).
-- Run order: this file first. See SETUP.md.

-- pg_trgm: typo tolerance / similarity. unaccent: accent-insensitive search.
create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- ---------------------------------------------------------------------------
-- pm_unaccent: deterministic wrapper around unaccent().
-- unaccent() alone is only STABLE (it resolves its dictionary via
-- search_path); this wrapper pins search_path so it can be used in
-- triggers and expression indexes, and is marked IMMUTABLE per the
-- standard unaccent recipe (the dictionary itself never changes).
-- ---------------------------------------------------------------------------
create or replace function public.pm_unaccent(input text)
returns text
language sql
immutable
parallel safe
set search_path = public, extensions
as $$ select unaccent(coalesce(input, '')) $$;

-- ---------------------------------------------------------------------------
-- pm_normalise: canonical form for titles / query terms / taxonomy forms.
-- lowercase -> unaccent -> punctuation to spaces -> collapse whitespace.
-- Used for jobs.title_normalised, taxonomy matching and query expansion so
-- "Gestionnaire d'Implémentation" and "gestionnaire d implantation"
-- compare equal.
-- ---------------------------------------------------------------------------
create or replace function public.pm_normalise(input text)
returns text
language sql
immutable
parallel safe
set search_path = public, extensions
as $$
  select nullif(
    regexp_replace(
      regexp_replace(
        regexp_replace(public.pm_unaccent(lower(coalesce(input, ''))), '[^a-z0-9]+', ' ', 'g'),
        '\s+', ' ', 'g'),
      '^\s+|\s+$', '', 'g'),
    '')
$$;

-- ---------------------------------------------------------------------------
-- Bilingual text-search configurations: unaccent + the language stemmer.
-- "implantation" then matches "implémentation", and accents never affect
-- matching in either direction. jobs.search_vector is built from BOTH
-- configurations (lexemes unioned), so a query in either configuration
-- matches the same document.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_ts_config where cfgname = 'pm_en') then
    create text search configuration public.pm_en (copy = pg_catalog.english);
    alter text search configuration public.pm_en
      alter mapping for asciiword, word, numword, asciihword, hword, numhword,
                        hword_part, hword_asciipart
      with unaccent, english_stem;
  end if;
  if not exists (select 1 from pg_ts_config where cfgname = 'pm_fr') then
    create text search configuration public.pm_fr (copy = pg_catalog.french);
    alter text search configuration public.pm_fr
      alter mapping for asciiword, word, numword, asciihword, hword, numhword,
                        hword_part, hword_asciipart
      with unaccent, french_stem;
  end if;
end $$;
