-- Project seed for the feedback module: Passel Farms BarnVista prototype.
-- This is the only project-specific migration. It is timestamped to run LAST
-- because it writes to feedback.invites, which an earlier migration creates by
-- renaming feedback.bootstrap_admins.
--
--   slug    passel-barnvista   (must match VITE_FEEDBACK_PROJECT_SLUG)
--   prefix  BV                 (issue keys BV-001, BV-002, ...)
--   admin   the first account promoted to admin on sign-in (invite below)
--
-- BEFORE RUNNING: confirm the admin email's domain ending (.co vs .com). It is
-- recorded as given; see plan/passel-prototype-plan.md > Open decisions.

do $$
declare
  v_project_id uuid;
begin
  insert into feedback.projects (slug, name, issue_prefix)
  values ('passel-barnvista', 'BarnVista for Passel Farms', 'BV')
  on conflict (slug) do update set name = excluded.name
  returning id into v_project_id;

  if v_project_id is null then
    select id into v_project_id from feedback.projects where slug = 'passel-barnvista';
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

  insert into feedback.invites (project_id, email, role)
  values (v_project_id, 'thomas.nathaniel@captiospartners.co', 'admin')
  on conflict (project_id, email) do nothing;
end
$$;
