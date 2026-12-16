-- The public forms omit both fields. Keep their database defaults on insert.
-- The existing insert policy still checks content and triage fields.
create policy "Public report inserts preserve metadata defaults"
  on public.question_reports
  as restrictive
  for insert
  to anon, authenticated
  with check (created_at = now() and emailed is null);
