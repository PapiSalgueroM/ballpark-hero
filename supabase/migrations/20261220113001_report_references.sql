-- Preserve each submission and keep existing unlinked duplicates and reviews.
-- No inferred build labels for fixes verified before this migration.
alter table public.question_reports
  add column duplicate_of uuid references public.question_reports(id),
  add column verified_build text,
  add constraint report_duplicate_target check (
    duplicate_of is null or (duplicate_of <> id and status = 'duplicate' and resolved)
  ),
  add constraint report_verified_build check (
    verified_build is null or (verified_at is not null
      and char_length(verified_build) between 1 and 96
      and verified_build = btrim(verified_build)
      and verified_build ~ '[[:alnum:]]' and verified_build !~ '[[:cntrl:]]')
  );

create index question_reports_duplicate_of on public.question_reports(duplicate_of)
  where duplicate_of is not null;

create policy "No private references on submission"
  on public.question_reports as restrictive for insert to anon, authenticated
  with check (duplicate_of is null and verified_build is null);

-- Run after stamp_report_verification has set or revoked the server timestamp.
-- Lock the original while checking it. A competing change to its status must
-- also check its incoming links. A group always has one non-duplicate root.
create function public.sync_report_references()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.verified_at is null then
    new.verified_build := null;
  elsif new.verified_at is distinct from old.verified_at then
    if new.verified_build is null then
      raise exception 'Enter the release or commit you tested.';
    end if;
  elsif new.verified_build is distinct from old.verified_build then
    raise exception 'Remove verification before changing the build.';
  end if;

  if new.status <> 'duplicate' then
    if new.duplicate_of is not null and new.duplicate_of is distinct from old.duplicate_of then
      raise exception 'Only duplicate reports can be linked.';
    end if;
    new.duplicate_of := null;
  elsif new.status is distinct from old.status or new.duplicate_of is distinct from old.duplicate_of then
    if exists (select from public.question_reports where duplicate_of = old.id) then
      raise exception 'Move the linked reports before marking their original as a duplicate.';
    end if;
    if new.duplicate_of is not null then
      perform 1 from public.question_reports
        where id = new.duplicate_of and id <> old.id and status <> 'duplicate' for update;
      if not found then
        raise exception 'Choose another original report. This one is unavailable or already a duplicate.';
      end if;
    end if;
  end if;

  if new.duplicate_of is distinct from old.duplicate_of then
    insert into public.question_report_comments(id, report_id, body)
    values (gen_random_uuid(), old.id, concat_ws(E'\n',
      'Removed link to ' || old.duplicate_of, 'Linked as a duplicate of ' || new.duplicate_of));
  end if;
  if new.verified_build is not null and new.verified_at is distinct from old.verified_at then
    insert into public.question_report_comments(id, report_id, body)
    values (gen_random_uuid(), old.id, 'Verified ' || new.fix_ref || ' on build ' || new.verified_build);
  end if;
  return new;
end;
$$;
revoke execute on function public.sync_report_references() from public, anon, authenticated;
create trigger sync_report_references
  before update of status, resolved, fix_ref, verified_at, verified_by, verified_build, duplicate_of
  on public.question_reports for each row execute function public.sync_report_references();
