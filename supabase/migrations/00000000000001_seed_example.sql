-- Example project seed for the feedback module.
-- This is the only project-specific migration. Edit the three values below for
-- your prototype, then `supabase db push`:
--   1. the project slug (must match VITE_FEEDBACK_PROJECT_SLUG in your .env)
--   2. the display name + issue prefix (e.g. 'AC' -> AC-001 issue keys)
--   3. the bootstrap admin email (the first account promoted to admin on sign-in)

do $$
declare
  v_project_id uuid;
begin
  insert into feedback.projects (slug, name, issue_prefix)
  values ('prototype', 'Prototype', 'PR')
  on conflict (slug) do update set name = excluded.name
  returning id into v_project_id;

  if v_project_id is null then
    select id into v_project_id from feedback.projects where slug = 'prototype';
  end if;

  insert into feedback.tags (project_id, name, color, description) values
    (v_project_id, 'bug',             '#ef4444', 'Something does not work as intended'),
    (v_project_id, 'copy',            '#a855f7', 'Wording, labels, microcopy'),
    (v_project_id, 'design',          '#3b82f6', 'Layout, visual, interaction'),
    (v_project_id, 'data',            '#0ea5e9', 'Mock data, edge cases, realism'),
    (v_project_id, 'flow',            '#14b8a6', 'Navigation, sequencing, transitions'),
    (v_project_id, 'idea',            '#eab308', 'Feature idea or improvement'),
    (v_project_id, 'question',        '#64748b', 'Clarification needed'),
    (v_project_id, 'client-feedback', '#f97316', 'Raised in a client session')
  on conflict (project_id, name) do nothing;

  insert into feedback.bootstrap_admins (project_id, email)
  values (v_project_id, 'you@example.com')
  on conflict (project_id, email) do nothing;
end
$$;
