-- Bootstrap admin mechanism (part of the reusable framework).
--
-- Lets us pre-declare "when a user with this email signs in, make them an
-- admin of this project." Solves the chicken-and-egg of needing an admin
-- before any users exist. The row is consumed (deleted) on first match so
-- it cannot be reused.

create table feedback.bootstrap_admins (
  project_id uuid not null references feedback.projects(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  primary key (project_id, email)
);

alter table feedback.bootstrap_admins enable row level security;

-- Only project admins can read or manage bootstrap rows for their project.
create policy bootstrap_admins_admin_read on feedback.bootstrap_admins
  for select to authenticated
  using (feedback.is_project_admin(project_id));

create policy bootstrap_admins_admin_write on feedback.bootstrap_admins
  for all to authenticated
  using (feedback.is_project_admin(project_id))
  with check (feedback.is_project_admin(project_id));

-- Extend the new-user trigger: after creating a profile, consume any
-- matching bootstrap rows and grant admin membership.
create or replace function feedback.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(coalesce(new.email, ''));
begin
  insert into feedback.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'display_name',
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;

  if v_email <> '' then
    insert into feedback.project_members (project_id, user_id, role)
    select project_id, new.id, 'admin'
    from feedback.bootstrap_admins
    where lower(email) = v_email
    on conflict (project_id, user_id) do nothing;

    delete from feedback.bootstrap_admins where lower(email) = v_email;
  end if;

  return new;
end;
$$;
