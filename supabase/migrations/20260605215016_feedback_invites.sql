-- Generalise bootstrap_admins into a full invites table so admins can
-- pre-grant any role (admin, member, viewer) to any email. Also add a
-- security-definer RPC to consume pending invites for an already-signed-
-- in user, since the new-user trigger only fires for first-time signups.

-- Add email to profiles so admins can show it on the team roster.
alter table feedback.profiles add column if not exists email text;

update feedback.profiles p
set email = u.email
from auth.users u
where p.id = u.id and p.email is null;

-- Rename bootstrap_admins → invites with a role column + invited_by.
alter table feedback.bootstrap_admins rename to invites;

alter table feedback.invites
  add column role text not null default 'admin'
    check (role in ('admin', 'member', 'viewer'));

alter table feedback.invites
  add column invited_by uuid references auth.users(id) on delete set null;

alter policy bootstrap_admins_admin_read on feedback.invites
  rename to invites_admin_read;

alter policy bootstrap_admins_admin_write on feedback.invites
  rename to invites_admin_write;

-- Update the new-user trigger: consume any matching invite and grant
-- whatever role it carries, not always admin. Also stamp the email
-- into the profile.
create or replace function feedback.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(coalesce(new.email, ''));
begin
  insert into feedback.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'display_name',
      split_part(new.email, '@', 1)
    ),
    new.email
  )
  on conflict (id) do nothing;

  if v_email <> '' then
    insert into feedback.project_members (project_id, user_id, role)
    select project_id, new.id, role
    from feedback.invites
    where lower(email) = v_email
    on conflict (project_id, user_id) do nothing;

    delete from feedback.invites where lower(email) = v_email;
  end if;

  return new;
end;
$$;

-- Consume invites for an already-existing user on the current session.
-- Safe to call repeatedly. Lets an admin add a teammate who already has
-- a Supabase account in this project from a previous prototype.
create or replace function feedback.consume_invites_for_current_user()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if auth.uid() is null then return; end if;

  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_email is null then return; end if;

  insert into feedback.project_members (project_id, user_id, role)
  select project_id, auth.uid(), role
  from feedback.invites
  where lower(email) = v_email
  on conflict (project_id, user_id) do nothing;

  delete from feedback.invites where lower(email) = v_email;
end;
$$;

grant execute on function feedback.consume_invites_for_current_user() to authenticated;
