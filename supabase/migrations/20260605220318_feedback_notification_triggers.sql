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
