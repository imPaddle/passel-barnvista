-- Add a "for_approval" issue status between "in_review" and "resolved":
-- fixed but not yet client-approved issues sit here. It is an active (not
-- closed) status, so the touch_updated_at trigger already treats it correctly
-- (resolved_at stays null for anything not resolved/wont_fix).
alter table feedback.issues drop constraint if exists issues_status_check;
alter table feedback.issues add constraint issues_status_check
  check (status in ('open', 'in_review', 'for_approval', 'resolved', 'wont_fix'));
