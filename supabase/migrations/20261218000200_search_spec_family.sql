-- PM & Implementation Job Board — migration 8: search fixes (2026-12-18)
-- Found during the production smoke test (see SETUP.md):
--  1. compute_text_hits: taxonomy expansion identified the right concept
--     for 'gestionnaire d'implantation' but the specialization bridge only
--     matched jobs carrying that exact key (none live), so the canonical
--     French query returned 0 while its English equivalent returned
--     results via the trigram rescue. Fix: spec_family CTE below widens
--     spec_keys to sibling specializations sharing a substantive key
--     token. Everything else in the function is byte-identical to
--     migration 3.
--  2. Taxonomy: add the missing French alias 'Gestion de projet' to the
--     project-manager concept ('gestion de projet' previously matched
--     no taxonomy row at all).
--
-- The function body below is migration 3's compute_text_hits with only
-- the keys_by_kind CTE changed (plus the spec_family CTE it now reads).

create or replace function public.compute_text_hits(p_q text)
returns table (job_id bigint, score numeric)
language sql
stable
security definer
set search_path = public, extensions
as $$
  with params as (
    select public.pm_normalise(p_q) as nq, p_q as q_raw
  ),
  tsq as (
    select (websearch_to_tsquery('public.pm_en', p_q) ||
            websearch_to_tsquery('public.pm_fr', p_q)) as q
    from params
  ),
  -- Taxonomy expansion: every taxonomy row whose label/alias surface forms
  -- match the normalised query contributes ALL of its surface forms + key.
  matched_terms as (
    select t.kind, t.key
    from public.taxonomy_terms t, params
    where t.is_active
      and t.kind in ('title_equivalence','specialization','technology',
                     'industry','skill')
      and exists (
        select 1
        from unnest(array[t.label_en, coalesce(t.label_fr, '')] || t.aliases) as f0(raw)
        cross join lateral (select public.pm_normalise(f0.raw) as form) f
        where f.form is not null
          and (f.form = params.nq
               or (length(f.form) >= 5 and length(params.nq) >= 5
                   and (f.form like '%' || params.nq || '%'
                        or params.nq like '%' || f.form || '%')))
      )
  ),
  forms as (
    select distinct f.form
    from matched_terms mt
    join public.taxonomy_terms t on t.kind = mt.kind and t.key = mt.key
    cross join lateral (
      select public.pm_normalise(x) as form
      from unnest(array[t.label_en, coalesce(t.label_fr, '')] || t.aliases) as x
    ) f
    where f.form is not null
    union
    select nq from params
  ),
  spec_family as (
    -- Family expansion (migration 20261218000200): a matched specialization
    -- concept also reaches sibling specializations sharing a substantive
    -- key token (>= 6 chars, excluding the generic 'manager'). Without it,
    -- 'gestionnaire d'implantation' identified the implementation-manager
    -- concept yet matched zero jobs, because live postings are classified
    -- implementation-consultant / implementation-specialist.
    select distinct t2.key as key
    from public.taxonomy_terms t2
    where t2.is_active
      and t2.kind = 'specialization'
      and (
        t2.key in (select key from matched_terms
                   where kind in ('specialization', 'title_equivalence'))
        or exists (
          select 1
          from matched_terms mt
          cross join lateral unnest(string_to_array(mt.key, '-')) as mt_tok(tok)
          where mt.kind in ('specialization', 'title_equivalence')
            and length(mt_tok.tok) >= 6
            and mt_tok.tok <> 'manager'
            and mt_tok.tok = any (string_to_array(t2.key, '-'))
        )
      )
  ),
  keys_by_kind as (
    select
      coalesce((select array_agg(key) from spec_family), '{}') as spec_keys,
      coalesce(array_agg(key) filter (where kind = 'technology'), '{}') as tech_keys,
      coalesce(array_agg(key) filter (where kind = 'industry'), '{}') as industry_keys,
      coalesce(array_agg(key) filter (where kind = 'skill'), '{}') as skill_keys
    from matched_terms
  )
  select
    j.id,
    (case when j.title_normalised = (select nq from params) then 100 else 0 end
     + case when exists (
         select 1 from forms f
         where f.form <> (select nq from params)
           and ((length(f.form) >= 4 and j.title_normalised like '%' || f.form || '%')
                or (length(f.form) < 4 and j.title_normalised ~ ('(^| )' || f.form || '( |$)')))
       ) then 80 else 0 end
     + case when j.specializations && (select spec_keys from keys_by_kind) then 50 else 0 end
     + case when j.technologies && (select tech_keys from keys_by_kind)
              or j.skills && (select skill_keys from keys_by_kind) then 30 else 0 end
     + case when j.industries && (select industry_keys from keys_by_kind) then 20 else 0 end
     + case when public.pm_normalise(c.name) like '%' || (select nq from params) || '%' then 15 else 0 end
     + case when public.pm_normalise(coalesce(j.location_city, '')) = (select nq from params)
              or public.pm_normalise(coalesce(j.location_region, '')) = (select nq from params)
             then 10 else 0 end
     + least(10, coalesce(ts_rank_cd(j.search_vector, (select q from tsq)), 0) * 10)
     + coalesce(similarity(j.title_normalised, (select nq from params)), 0) * 10
    )::numeric as score
  from public.jobs j
  join public.companies c on c.id = j.company_id
  where j.status = 'active'
    and (
      j.search_vector @@ (select q from tsq)
      or j.title_normalised = (select nq from params)
      or exists (
        select 1 from forms f
        where (length(f.form) >= 4 and j.title_normalised like '%' || f.form || '%')
           or (length(f.form) < 4 and j.title_normalised ~ ('(^| )' || f.form || '( |$)'))
      )
      or j.specializations && (select spec_keys from keys_by_kind)
      or j.technologies && (select tech_keys from keys_by_kind)
      or j.skills && (select skill_keys from keys_by_kind)
      or j.industries && (select industry_keys from keys_by_kind)
      or coalesce(similarity(j.title_normalised, (select nq from params)), 0) >= 0.3
      or public.pm_normalise(c.name) like '%' || (select nq from params) || '%'
    )
$$;

-- (2) Missing French alias for the project-manager concept.
update public.taxonomy_terms
set aliases = aliases || array['Gestion de projet']
where key = 'project-manager'
  and not ('Gestion de projet' = any (aliases));
