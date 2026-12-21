-- Reopening evidence lives in the existing admin-only comment thread. No
-- retrospective inference from resolved_at, which gets cleared on reopen.
alter table public.question_reports
  add column reopened_at timestamptz,
  add column reopen_count integer not null default 0;

create policy "New reports have no reopen history"
  on public.question_reports as restrictive for insert to anon, authenticated
  with check (reopened_at is null and reopen_count = 0);

-- Count transitions from older versions of the admin page too. Preserve
-- history when a report is closed again or an unrelated field is edited.
create function public.stamp_report_reopen()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if old.status in ('fixed', 'not_a_bug', 'duplicate', 'wont_fix')
     and new.status in ('new', 'investigating', 'confirmed') then
    new.reopened_at := now();
    new.reopen_count := old.reopen_count + 1;
  else
    new.reopened_at := old.reopened_at;
    new.reopen_count := old.reopen_count;
  end if;
  return new;
end;
$$;
revoke execute on function public.stamp_report_reopen() from public, anon, authenticated;
create trigger stamp_report_reopen before update of status, reopened_at, reopen_count
  on public.question_reports for each row execute function public.stamp_report_reopen();

-- A stale tab or a retry after a lost response cannot reopen a newer fix.
-- Both writes run under the caller's row policies, in the same transaction.
create function public.reopen_report(
  report_key uuid, previous_status text, previous_count integer, previous_fix text,
  next_status text, evidence text
) returns table (reopened_at timestamptz, reopen_count integer)
language plpgsql security invoker set search_path = '' as $$
declare
  reason text := regexp_replace(evidence, '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if previous_status is null or previous_status not in ('fixed','not_a_bug','duplicate','wont_fix')
     or next_status is null or next_status not in ('new','investigating','confirmed')
     or reason is null or char_length(reason) not between 1 and 1500 then
    raise exception 'A closed report, open status and supporting evidence are required.';
  end if;
  update public.question_reports as q
     set status = next_status, resolved = false, resolved_at = null
   where q.id = report_key and q.status = previous_status
     and q.reopen_count = previous_count and q.fix_ref is not distinct from previous_fix
   returning q.reopened_at, q.reopen_count into reopened_at, reopen_count;
  if not found then
    raise exception 'Report unavailable or changed. Reload before reopening.';
  end if;
  insert into public.question_report_comments (id, report_id, body)
    values (gen_random_uuid(), report_key, 'Reopened from ' || previous_status ||
      coalesce(' (reference ' || previous_fix || ')', '') || ' to ' || next_status || E'\n' || reason);
  return next;
end;
$$;
revoke execute on function public.reopen_report(uuid,text,integer,text,text,text) from public, anon;
grant execute on function public.reopen_report(uuid,text,integer,text,text,text) to authenticated;
