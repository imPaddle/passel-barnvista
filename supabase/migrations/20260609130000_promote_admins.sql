-- Promote doug@ossia.ai and peter@amplifytechlabs.com to feedback admins
-- on the field-partner project. Both already exist in auth.users.

do $$
declare
  v_project_id uuid;
  v_emails text[] := array['doug@ossia.ai', 'peter@amplifytechlabs.com'];
  v_email text;
  v_user_id uuid;
begin
  select id into v_project_id from feedback.projects where slug = 'field-partner';
  if v_project_id is null then
    raise exception 'field-partner project not found';
  end if;

  foreach v_email in array v_emails loop
    select id into v_user_id from auth.users where lower(email) = lower(v_email);
    if v_user_id is null then
      raise exception 'auth user not found for %', v_email;
    end if;

    insert into feedback.project_members (project_id, user_id, role)
    values (v_project_id, v_user_id, 'admin')
    on conflict (project_id, user_id) do update set role = 'admin';
  end loop;
end
$$;
