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
