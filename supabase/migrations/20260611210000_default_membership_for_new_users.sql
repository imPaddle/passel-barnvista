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
