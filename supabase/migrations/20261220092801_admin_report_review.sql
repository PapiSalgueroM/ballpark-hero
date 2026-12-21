-- Keep the existing report relay, public insert defaults and admin policies.
-- Only the admin detail view loads private discussion.
alter table public.question_reports
  add column assigned_to text check (assigned_to is null or
    (char_length(btrim(assigned_to)) between 1 and 60 and assigned_to = btrim(assigned_to))),
  add column verified_at timestamptz,
  add column verified_by uuid,
  add constraint report_verification_matches_fix check (
    (verified_at is null and verified_by is null) or
    (verified_at is not null and verified_by is not null and status = 'fixed' and resolved
      and fix_ref is not null and length(btrim(fix_ref)) > 0)
  );

-- Restrictive so this also protects inserts when there is more than one
-- permissive policy. Old clients omit all three fields.
create policy "No review metadata on a new report"
  on public.question_reports as restrictive for insert to anon, authenticated
  with check (assigned_to is null and verified_at is null and verified_by is null and emailed is null);

create function public.stamp_report_verification()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.status is distinct from old.status or new.fix_ref is distinct from old.fix_ref
    or new.verified_at is null or not new.resolved then
    new.verified_at := null;
    new.verified_by := null;
  elsif new.verified_at is distinct from old.verified_at then
    if new.status <> 'fixed' or nullif(btrim(new.fix_ref), '') is null then
      raise exception 'Save a fix reference on a fixed report before verifying.';
    end if;
    new.verified_at := now();
    new.verified_by := auth.uid();
  else
    new.verified_by := old.verified_by;
  end if;
  return new;
end;
$$;

revoke execute on function public.stamp_report_verification() from public, anon, authenticated;
create trigger stamp_report_verification before update of status, resolved, fix_ref, verified_at, verified_by
  on public.question_reports for each row execute function public.stamp_report_verification();

create table public.question_report_comments (
  id uuid primary key,
  report_id uuid not null references public.question_reports(id) on delete cascade,
  author_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  body text not null check (char_length(btrim(body)) between 1 and 2000 and body = btrim(body))
);
create index question_report_comments_report_date on public.question_report_comments (report_id, created_at, id);
alter table public.question_report_comments enable row level security;
revoke all on public.question_report_comments from public, anon, authenticated;
grant select, insert (id, report_id, body) on public.question_report_comments to authenticated;
create policy "Admins read report comments"
  on public.question_report_comments for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role));
create policy "Admins append their own comments"
  on public.question_report_comments for insert to authenticated
  with check (author_id = auth.uid() and public.has_role(auth.uid(), 'admin'::public.app_role));
