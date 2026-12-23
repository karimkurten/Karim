-- Taxonomy scope expansion (owner-approved 2026-12-23).
-- Widens the specialization taxonomy that gates board scope
-- (ingest rejects postings whose title matches no specialization).
-- Adds the approved title families: project/program coordination,
-- analysis and scheduling; delivery leadership, engagement, release,
-- value stream; deployment, rollout, migration, cutover, go-live;
-- product owner; solutions architecture/consulting; customer success;
-- technical account management; integration; CRM implementation;
-- adoption, enablement, launch and activation.
-- Patterns are normalised substrings matched against the title only,
-- so seniority prefixes (Senior / Sr. / Principal / Staff / Lead)
-- keep matching the base family. Bare acronym aliases that would
-- substring-match unrelated words ("RTE", "TAM", "CSM") are
-- deliberately NOT used.

-- ---------------------------------------------------------------------
-- Existing terms: extend aliases / patterns
-- ---------------------------------------------------------------------

update taxonomy_terms
set aliases = aliases || array['Head of PMO'],
    patterns = patterns || array['head of pmo'],
    updated_at = now()
where kind = 'specialization' and key = 'pmo-manager';

update taxonomy_terms
set aliases = aliases || array['Services Delivery Manager'],
    patterns = patterns || array['services delivery manager'],
    updated_at = now()
where kind = 'specialization' and key = 'service-delivery-manager';

update taxonomy_terms
set aliases = aliases || array['Onboarding Specialist', 'Customer Onboarding Lead'],
    patterns = patterns || array['onboarding specialist', 'customer onboarding lead', 'onboarding lead'],
    updated_at = now()
where kind = 'specialization' and key = 'customer-onboarding-manager';

update taxonomy_terms
set aliases = aliases || array['Director of Professional Services', 'Professional Services Consultant'],
    patterns = patterns || array['director of professional services', 'professional services consultant', 'professional services director'],
    updated_at = now()
where kind = 'specialization' and key = 'professional-services-manager';

update taxonomy_terms
set aliases = aliases || array['Transformation Manager', 'Business Transformation Manager', 'Director of Transformation'],
    patterns = patterns || array['transformation manager', 'business transformation', 'director of transformation'],
    updated_at = now()
where kind = 'specialization' and key = 'transformation-program-manager';

-- ---------------------------------------------------------------------
-- New terms
-- ---------------------------------------------------------------------

insert into taxonomy_terms (kind, key, label_en, label_fr, aliases, patterns)
select 'specialization', v.key, v.label_en, v.label_fr, v.aliases, v.patterns
from (values
  ('project-coordinator', 'Project Coordinator', 'Coordonnateur de projet',
   array['Program Coordinator', 'Project Administrator'],
   array['project coordinator', 'program coordinator', 'project administrator', 'coordonnateur de projet', 'coordinateur de projet']),
  ('project-analyst', 'Project Analyst', 'Analyste de projet',
   array['Program Analyst'],
   array['project analyst', 'program analyst', 'analyste de projet']),
  ('project-scheduler', 'Project Scheduler / Planner', 'Planificateur de projet',
   array['Project Planner', 'Project Scheduler/Planner'],
   array['project scheduler', 'project planner', 'planificateur de projet']),
  ('director-of-project-management', 'Director of Project Management', 'Directeur de la gestion de projet',
   array['VP Project Delivery', 'VP of Project Delivery', 'Vice President of Project Delivery', 'Head of Project Management'],
   array['director of project management', 'director project management', 'vp project delivery', 'vice president of project delivery', 'head of project management']),
  ('director-of-delivery', 'Director of Delivery', 'Directeur de la livraison',
   array['Delivery Director', 'VP Delivery', 'VP of Delivery', 'Vice President of Delivery', 'Head of Delivery'],
   array['director of delivery', 'delivery director', 'vp delivery', 'vice president of delivery', 'head of delivery']),
  ('engagement-manager', 'Engagement Manager', 'Gestionnaire d''engagement',
   array['Engagement Lead'],
   array['engagement manager', 'engagement lead']),
  ('release-manager', 'Release Manager', 'Gestionnaire des mises en production',
   array['Release Lead'],
   array['release manager', 'release lead']),
  ('release-train-engineer', 'Release Train Engineer', 'Ingénieur de train de livraison',
   array[]::text[],
   array['release train engineer']),
  ('value-stream-lead', 'Value Stream Lead', 'Responsable de chaîne de valeur',
   array['Value Stream Manager'],
   array['value stream lead', 'value stream manager']),
  ('deployment-manager', 'Deployment Manager', 'Gestionnaire de déploiement',
   array['Deployment Lead'],
   array['deployment manager', 'deployment lead', 'gestionnaire de deploiement']),
  ('rollout-manager', 'Rollout Manager', 'Gestionnaire de déploiement',
   array['Rollout Lead'],
   array['rollout manager', 'rollout lead']),
  ('migration-manager', 'Migration Manager', 'Gestionnaire de migration',
   array['Data Migration Lead', 'Migration Lead'],
   array['migration manager', 'migration lead', 'data migration lead']),
  ('cutover-manager', 'Cutover Manager', 'Gestionnaire de bascule',
   array['Cutover Lead'],
   array['cutover manager', 'cutover lead']),
  ('go-live-manager', 'Go-Live Manager', 'Gestionnaire de mise en production',
   array['Go-Live Lead', 'Go Live Lead'],
   array['go live manager', 'go live lead', 'golive manager']),
  ('implementation-engineer', 'Implementation Engineer', 'Ingénieur d''implantation',
   array[]::text[],
   array['implementation engineer']),
  ('product-owner', 'Product Owner', 'Propriétaire de produit',
   array['Delivery Product Owner'],
   array['product owner', 'proprietaire de produit']),
  ('solutions-architect', 'Solutions Architect', 'Architecte de solutions',
   array['Solution Architect'],
   array['solutions architect', 'solution architect', 'architecte de solutions']),
  ('solutions-consultant', 'Solutions Consultant', 'Consultant en solutions',
   array['Solution Consultant'],
   array['solutions consultant', 'solution consultant', 'consultant en solutions']),
  ('customer-success-manager', 'Customer Success Manager', 'Gestionnaire de la réussite client',
   array['Customer Success Lead'],
   array['customer success manager', 'customer success lead']),
  ('technical-account-manager', 'Technical Account Manager', 'Gestionnaire de compte technique',
   array[]::text[],
   array['technical account manager']),
  ('integration-manager', 'Integration Manager', 'Gestionnaire d''intégration',
   array['Integration Lead'],
   array['integration manager', 'integration lead']),
  ('crm-implementation-consultant', 'CRM Implementation Consultant', 'Consultant en implantation CRM',
   array['CRM Consultant', 'Consultant CRM'],
   array['crm implementation', 'crm consultant']),
  ('adoption-manager', 'Adoption Manager', 'Gestionnaire d''adoption',
   array['Adoption Lead'],
   array['adoption manager', 'adoption lead']),
  ('enablement-manager', 'Enablement Manager', 'Gestionnaire d''habilitation',
   array['Enablement Lead'],
   array['enablement manager', 'enablement lead']),
  ('launch-manager', 'Launch Manager', 'Gestionnaire de lancement',
   array['Launch Lead'],
   array['launch manager', 'launch lead']),
  ('activation-manager', 'Activation Manager', 'Gestionnaire d''activation',
   array['Activation Lead'],
   array['activation manager', 'activation lead'])
) as v(key, label_en, label_fr, aliases, patterns)
where not exists (
  select 1 from taxonomy_terms t
  where t.kind = 'specialization' and t.key = v.key
);
