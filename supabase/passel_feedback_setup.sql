-- =============================================================================
-- BarnVista for Passel Farms: feedback tracker setup (one paste).
--
-- Paste this whole file into the Supabase SQL Editor of the project
-- `passel-barnvista-feedback` and press Run. It is every file in
-- supabase/migrations/, in filename order, followed by the grants that the
-- later migrations need. Safe to run once on a new project.
--
-- Project slug: passel-barnvista    Issue prefix: BV
-- The admin invite is in the last migration (the seed).
--
-- GENERATED FILE. Do not edit by hand: change a migration, then rebuild this
-- file from supabase/migrations/ (same order, same trailing grants).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 20260605201010_feedback_init.sql
-- -----------------------------------------------------------------------------
-- Prototype feedback system: initial schema.
-- All objects live in the `feedback` schema so this module is portable.
-- To extract: copy this file into a new repo's supabase/migrations/, run
-- supabase db push, then seed a project row and an admin member.

create schema if not exists feedback;
grant usage on schema feedback to authenticated, service_role;

-- =============================================================================
-- Profiles (extends auth.users with display_name + avatar)
-- =============================================================================

create table feedback.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function feedback.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function feedback.handle_new_user();

-- =============================================================================
-- Projects
-- =============================================================================

create table feedback.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  issue_prefix text not null,
  created_at timestamptz not null default now()
);

create table feedback.project_members (
  project_id uuid not null references feedback.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'member', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index project_members_user_idx on feedback.project_members(user_id);

-- =============================================================================
-- Authorization helpers (stable, security definer so policies can reuse)
-- =============================================================================

create or replace function feedback.is_project_member(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from feedback.project_members
    where project_id = p_project_id and user_id = auth.uid()
  );
$$;

create or replace function feedback.is_project_admin(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from feedback.project_members
    where project_id = p_project_id
      and user_id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function feedback.can_write_in_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from feedback.project_members
    where project_id = p_project_id
      and user_id = auth.uid()
      and role in ('admin', 'member')
  );
$$;

-- =============================================================================
-- Tags (project-scoped)
-- =============================================================================

create table feedback.tags (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references feedback.projects(id) on delete cascade,
  name text not null,
  color text not null,
  description text,
  created_at timestamptz not null default now(),
  unique (project_id, name)
);

-- =============================================================================
-- Issues (with per-project sequential number + display key like BV-001)
-- =============================================================================

create table feedback.project_counters (
  project_id uuid primary key references feedback.projects(id) on delete cascade,
  last_issue_number int not null default 0
);

create or replace function feedback.next_issue_number(p_project_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number int;
begin
  insert into feedback.project_counters (project_id, last_issue_number)
  values (p_project_id, 1)
  on conflict (project_id)
    do update set last_issue_number = feedback.project_counters.last_issue_number + 1
  returning last_issue_number into v_number;
  return v_number;
end;
$$;

create table feedback.issues (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references feedback.projects(id) on delete cascade,
  number int not null,
  display_key text not null,
  title text not null,
  body text,
  status text not null default 'open'
    check (status in ('open', 'in_review', 'resolved', 'wont_fix')),
  severity text not null default 'medium'
    check (severity in ('low', 'medium', 'high')),
  author_id uuid references auth.users(id) on delete set null,
  assignee_id uuid references auth.users(id) on delete set null,
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (project_id, number)
);

create index issues_project_status_idx on feedback.issues(project_id, status);
create index issues_assignee_idx on feedback.issues(assignee_id);
create index issues_display_key_idx on feedback.issues(display_key);

create or replace function feedback.set_issue_number_and_key()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text;
begin
  if new.number is null then
    new.number := feedback.next_issue_number(new.project_id);
  end if;
  select issue_prefix into v_prefix from feedback.projects where id = new.project_id;
  new.display_key := v_prefix || '-' || lpad(new.number::text, 3, '0');
  return new;
end;
$$;

create trigger issues_set_number
  before insert on feedback.issues
  for each row execute function feedback.set_issue_number_and_key();

create or replace function feedback.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if (tg_table_name = 'issues') then
    if new.status in ('resolved', 'wont_fix') and (old.status not in ('resolved', 'wont_fix')) then
      new.resolved_at := now();
    elsif new.status not in ('resolved', 'wont_fix') then
      new.resolved_at := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger issues_touch
  before update on feedback.issues
  for each row execute function feedback.touch_updated_at();

-- =============================================================================
-- Issue tags (many-to-many)
-- =============================================================================

create table feedback.issue_tags (
  issue_id uuid not null references feedback.issues(id) on delete cascade,
  tag_id uuid not null references feedback.tags(id) on delete cascade,
  primary key (issue_id, tag_id)
);

-- =============================================================================
-- Comments
-- =============================================================================

create table feedback.comments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references feedback.issues(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  body text not null,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index comments_issue_idx on feedback.comments(issue_id, created_at);

create trigger comments_touch
  before update on feedback.comments
  for each row execute function feedback.touch_updated_at();

-- =============================================================================
-- Attachments (point to a Supabase Storage object, scoped to issue or comment)
-- =============================================================================

create table feedback.attachments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid references feedback.issues(id) on delete cascade,
  comment_id uuid references feedback.comments(id) on delete cascade,
  uploader_id uuid references auth.users(id) on delete set null,
  storage_path text not null,
  mime_type text not null,
  bytes int not null,
  created_at timestamptz not null default now(),
  check (issue_id is not null or comment_id is not null)
);

create index attachments_issue_idx on feedback.attachments(issue_id);
create index attachments_comment_idx on feedback.attachments(comment_id);

-- Single shared bucket, path-prefixed per project (set in app code).
insert into storage.buckets (id, name, public)
values ('feedback-attachments', 'feedback-attachments', false)
on conflict (id) do nothing;

-- =============================================================================
-- Notifications (in-app unread badge: mentions + assignments)
-- =============================================================================

create table feedback.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references feedback.projects(id) on delete cascade,
  issue_id uuid not null references feedback.issues(id) on delete cascade,
  comment_id uuid references feedback.comments(id) on delete cascade,
  kind text not null check (kind in ('mention', 'assignment')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_unread_idx
  on feedback.notifications(user_id)
  where read_at is null;

-- =============================================================================
-- Row level security
-- =============================================================================

alter table feedback.profiles          enable row level security;
alter table feedback.projects          enable row level security;
alter table feedback.project_members   enable row level security;
alter table feedback.tags              enable row level security;
alter table feedback.issues            enable row level security;
alter table feedback.issue_tags        enable row level security;
alter table feedback.comments          enable row level security;
alter table feedback.attachments       enable row level security;
alter table feedback.notifications     enable row level security;
alter table feedback.project_counters  enable row level security;

-- profiles: any authenticated user can read all profiles (display names
-- need to render across mentions, assignees, etc.). Users edit only their own.
create policy profiles_read on feedback.profiles
  for select to authenticated using (true);

create policy profiles_update_self on feedback.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- projects: visible to members; admins can mutate.
create policy projects_select on feedback.projects
  for select to authenticated
  using (feedback.is_project_member(id));

create policy projects_admin_write on feedback.projects
  for all to authenticated
  using (feedback.is_project_admin(id))
  with check (feedback.is_project_admin(id));

-- project_members: visible to members of the same project; admins manage.
create policy project_members_select on feedback.project_members
  for select to authenticated
  using (feedback.is_project_member(project_id));

create policy project_members_admin_write on feedback.project_members
  for all to authenticated
  using (feedback.is_project_admin(project_id))
  with check (feedback.is_project_admin(project_id));

-- tags: visible to members; admins manage.
create policy tags_select on feedback.tags
  for select to authenticated
  using (feedback.is_project_member(project_id));

create policy tags_admin_write on feedback.tags
  for all to authenticated
  using (feedback.is_project_admin(project_id))
  with check (feedback.is_project_admin(project_id));

-- issues: members read; members and admins write; viewers read only.
create policy issues_select on feedback.issues
  for select to authenticated
  using (feedback.is_project_member(project_id));

create policy issues_insert on feedback.issues
  for insert to authenticated
  with check (feedback.can_write_in_project(project_id) and author_id = auth.uid());

create policy issues_update on feedback.issues
  for update to authenticated
  using (feedback.can_write_in_project(project_id))
  with check (feedback.can_write_in_project(project_id));

create policy issues_delete on feedback.issues
  for delete to authenticated
  using (author_id = auth.uid() or feedback.is_project_admin(project_id));

-- issue_tags: members read; members and admins write.
create policy issue_tags_select on feedback.issue_tags
  for select to authenticated
  using (
    exists (
      select 1 from feedback.issues i
      where i.id = issue_id and feedback.is_project_member(i.project_id)
    )
  );

create policy issue_tags_write on feedback.issue_tags
  for all to authenticated
  using (
    exists (
      select 1 from feedback.issues i
      where i.id = issue_id and feedback.can_write_in_project(i.project_id)
    )
  )
  with check (
    exists (
      select 1 from feedback.issues i
      where i.id = issue_id and feedback.can_write_in_project(i.project_id)
    )
  );

-- comments: members read; members write own; admins moderate.
create policy comments_select on feedback.comments
  for select to authenticated
  using (
    exists (
      select 1 from feedback.issues i
      where i.id = issue_id and feedback.is_project_member(i.project_id)
    )
  );

create policy comments_insert on feedback.comments
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from feedback.issues i
      where i.id = issue_id and feedback.can_write_in_project(i.project_id)
    )
  );

create policy comments_update_own on feedback.comments
  for update to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

create policy comments_delete on feedback.comments
  for delete to authenticated
  using (
    author_id = auth.uid()
    or exists (
      select 1 from feedback.issues i
      where i.id = issue_id and feedback.is_project_admin(i.project_id)
    )
  );

-- attachments: members read; uploaders or admins delete; members upload.
create policy attachments_select on feedback.attachments
  for select to authenticated
  using (
    case
      when issue_id is not null then exists (
        select 1 from feedback.issues i
        where i.id = issue_id and feedback.is_project_member(i.project_id)
      )
      when comment_id is not null then exists (
        select 1 from feedback.comments c
        join feedback.issues i on i.id = c.issue_id
        where c.id = comment_id and feedback.is_project_member(i.project_id)
      )
      else false
    end
  );

create policy attachments_insert on feedback.attachments
  for insert to authenticated
  with check (
    uploader_id = auth.uid()
    and case
      when issue_id is not null then exists (
        select 1 from feedback.issues i
        where i.id = issue_id and feedback.can_write_in_project(i.project_id)
      )
      when comment_id is not null then exists (
        select 1 from feedback.comments c
        join feedback.issues i on i.id = c.issue_id
        where c.id = comment_id and feedback.can_write_in_project(i.project_id)
      )
      else false
    end
  );

create policy attachments_delete on feedback.attachments
  for delete to authenticated
  using (
    uploader_id = auth.uid()
    or case
      when issue_id is not null then exists (
        select 1 from feedback.issues i
        where i.id = issue_id and feedback.is_project_admin(i.project_id)
      )
      when comment_id is not null then exists (
        select 1 from feedback.comments c
        join feedback.issues i on i.id = c.issue_id
        where c.id = comment_id and feedback.is_project_admin(i.project_id)
      )
      else false
    end
  );

-- notifications: own only; inserts happen via SECURITY DEFINER functions.
create policy notifications_select_own on feedback.notifications
  for select to authenticated
  using (user_id = auth.uid());

create policy notifications_update_own on feedback.notifications
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy notifications_delete_own on feedback.notifications
  for delete to authenticated
  using (user_id = auth.uid());

-- project_counters: no policies. Access is via feedback.next_issue_number
-- which runs as security definer.

-- =============================================================================
-- Storage policies for feedback-attachments bucket.
-- Path convention: <project_slug>/<issue_id>/<filename>
-- =============================================================================

create policy "feedback attachments read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'feedback-attachments'
    and exists (
      select 1
      from feedback.projects p
      join feedback.project_members pm on pm.project_id = p.id
      where pm.user_id = auth.uid()
        and split_part(name, '/', 1) = p.slug
    )
  );

create policy "feedback attachments insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'feedback-attachments'
    and exists (
      select 1
      from feedback.projects p
      join feedback.project_members pm on pm.project_id = p.id
      where pm.user_id = auth.uid()
        and pm.role in ('admin', 'member')
        and split_part(name, '/', 1) = p.slug
    )
  );

create policy "feedback attachments delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'feedback-attachments'
    and exists (
      select 1
      from feedback.projects p
      join feedback.project_members pm on pm.project_id = p.id
      where pm.user_id = auth.uid()
        and pm.role = 'admin'
        and split_part(name, '/', 1) = p.slug
    )
  );

-- =============================================================================
-- Grants (RLS does the real work; these unlock table access for the role)
-- =============================================================================

grant select, insert, update, delete on all tables in schema feedback to authenticated;
grant usage, select on all sequences in schema feedback to authenticated;
grant execute on all functions in schema feedback to authenticated;

-- -----------------------------------------------------------------------------
-- 20260605210157_feedback_bootstrap_admin.sql
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 20260605215016_feedback_invites.sql
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 20260605220318_feedback_notification_triggers.sql
-- -----------------------------------------------------------------------------
-- Auto-fan-out notifications for @mentions in comments and for issue
-- assignment changes. The /feedback nav shows an unread badge sourced
-- from the feedback.notifications table.

-- @mention in a comment body: notify the mentioned user (display_name
-- match, case-insensitive). Skips the comment author.
create or replace function feedback.notify_comment_mentions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_id uuid;
  v_mention text;
begin
  if new.is_system then return new; end if;

  select i.project_id into v_project_id
  from feedback.issues i where i.id = new.issue_id;

  for v_mention in
    select distinct lower(m[1])
    from regexp_matches(new.body, '@([a-zA-Z0-9_.-]+)', 'g') as m
  loop
    insert into feedback.notifications (user_id, project_id, issue_id, comment_id, kind)
    select p.id, v_project_id, new.issue_id, new.id, 'mention'
    from feedback.profiles p
    join feedback.project_members pm
      on pm.user_id = p.id and pm.project_id = v_project_id
    where lower(p.display_name) = v_mention
      and (new.author_id is null or p.id <> new.author_id);
  end loop;
  return new;
end;
$$;

create trigger comments_notify_mentions
  after insert on feedback.comments
  for each row execute function feedback.notify_comment_mentions();

-- Assignment change: notify the new assignee, skip if they are the
-- person doing the assigning.
create or replace function feedback.notify_assignment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assignee_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.assignee_id is not distinct from old.assignee_id then
    return new;
  end if;
  if new.assignee_id = coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid) then
    return new;
  end if;

  insert into feedback.notifications (user_id, project_id, issue_id, kind)
  values (new.assignee_id, new.project_id, new.id, 'assignment');
  return new;
end;
$$;

create trigger issues_notify_assignment
  after insert or update of assignee_id on feedback.issues
  for each row execute function feedback.notify_assignment();

-- Helper: mark every notification for an issue as read for the current
-- user. Called from the UI when opening issue detail.
create or replace function feedback.mark_issue_notifications_read(p_issue_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update feedback.notifications
     set read_at = now()
   where user_id = auth.uid()
     and issue_id = p_issue_id
     and read_at is null;
$$;

grant execute on function feedback.mark_issue_notifications_read(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 20260609120000_feedback_screenshots_bucket.sql
-- -----------------------------------------------------------------------------
-- Storage bucket for pinned-issue screenshots.
-- Object paths follow: {project_id}/{uuid}.jpg
-- Public read: paths use unguessable UUIDs, simpler than signed URLs and
-- screenshots are prototype UI (no sensitive data). Writes/deletes are
-- restricted to project members via the leading folder = project_id.

insert into storage.buckets (id, name, public)
values ('feedback-screenshots', 'feedback-screenshots', true)
on conflict (id) do update set public = true;

drop policy if exists "feedback screenshots: members can read" on storage.objects;
drop policy if exists "feedback screenshots: members can write" on storage.objects;
drop policy if exists "feedback screenshots: members can delete" on storage.objects;

create policy "feedback screenshots: members can write"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'feedback-screenshots'
    and feedback.is_project_member((storage.foldername(name))[1]::uuid)
  );

create policy "feedback screenshots: members can delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'feedback-screenshots'
    and feedback.is_project_member((storage.foldername(name))[1]::uuid)
  );

-- -----------------------------------------------------------------------------
-- 20260611210000_default_membership_for_new_users.sql
-- -----------------------------------------------------------------------------
-- Every new auth user is auto-added as a 'member' of the
-- passel-barnvista project. Pending rows in feedback.invites still take precedence (an
-- admin can pre-stage a non-default role before the user signs up).
-- Promote to admin manually in the Supabase dashboard when needed.

create or replace function feedback.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_email text := lower(coalesce(new.email, ''));
  v_default_project_id uuid;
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

  select id into v_default_project_id from feedback.projects where slug = 'passel-barnvista';
  if v_default_project_id is not null then
    insert into feedback.project_members (project_id, user_id, role)
    values (v_default_project_id, new.id, 'member')
    on conflict (project_id, user_id) do nothing;
  end if;

  return new;
end;
$function$;

-- -----------------------------------------------------------------------------
-- 20260629134035_issue_status_for_approval.sql
-- -----------------------------------------------------------------------------
-- Add a "for_approval" issue status between "in_review" and "resolved":
-- fixed but not yet client-approved issues sit here. It is an active (not
-- closed) status, so the touch_updated_at trigger already treats it correctly
-- (resolved_at stays null for anything not resolved/wont_fix).
alter table feedback.issues drop constraint if exists issues_status_check;
alter table feedback.issues add constraint issues_status_check
  check (status in ('open', 'in_review', 'for_approval', 'resolved', 'wont_fix'));

-- -----------------------------------------------------------------------------
-- 20261211000000_seed_passel_barnvista.sql
-- -----------------------------------------------------------------------------
-- Project seed for the feedback module: Passel Farms BarnVista prototype.
-- This is the only project-specific migration. It is timestamped to run LAST
-- because it writes to feedback.invites, which an earlier migration creates by
-- renaming feedback.bootstrap_admins.
--
--   slug    passel-barnvista   (must match VITE_FEEDBACK_PROJECT_SLUG)
--   prefix  BV                 (issue keys BV-001, BV-002, ...)
--   admin   the first account promoted to admin on sign-in (invite below)
--
-- The admin email's domain ending (.co) was confirmed on 2026-12-11; see
-- plan/passel-prototype-plan.md > Open decisions.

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

-- -----------------------------------------------------------------------------
-- Trailing grants. The first migration grants on everything that existed at that
-- point; tables and functions added by the later migrations need the same.
-- (Row-level security does the real work; these unlock access for the role.)
-- -----------------------------------------------------------------------------
grant usage on schema feedback to authenticated, service_role;
grant select, insert, update, delete on all tables in schema feedback to authenticated;
grant usage, select on all sequences in schema feedback to authenticated;
grant execute on all functions in schema feedback to authenticated;
