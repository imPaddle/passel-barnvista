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
