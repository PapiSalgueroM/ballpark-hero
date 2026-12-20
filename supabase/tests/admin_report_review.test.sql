-- Run only against an isolated Supabase test database.
begin;
select '1..7';
insert into auth.users(id, email) values
 ('10000000-0000-4000-8000-000000000001', 'report-test-admin@example.test'),
 ('20000000-0000-4000-8000-000000000001', 'report-test-user@example.test');
insert into public.user_roles(user_id, role) values ('10000000-0000-4000-8000-000000000001','admin');

set local role anon;
insert into public.question_reports(id,game_type,description)
  values ('30000000-0000-4000-8000-000000000001','test','Report for review');
do $$
begin
  begin
    insert into public.question_reports(game_type,description,reopen_count) values ('test','spoof',1);
    raise exception 'Public insert spoofed reopening';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.question_reports(game_type,description,assigned_to) values ('test','spoof','reviewer');
    raise exception 'Public insert set the assignment';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.question_reports(game_type,description,emailed) values ('test','spoof',true);
    raise exception 'Public insert set relay acceptance';
  exception when insufficient_privilege then null;
  end;
end $$;
select 'ok 1 - Public submissions cannot set review or delivery fields';

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare r constant uuid := '30000000-0000-4000-8000-000000000001';
begin
  update public.question_reports set assigned_to='Match desk',status='fixed',resolved=true,fix_ref='test-1' where id=r;
  update public.question_reports set verified_by='20000000-0000-4000-8000-000000000001',verified_at='2000-01-01' where id=r;
  if not exists (select from public.question_reports where id=r and assigned_to='Match desk'
      and verified_by=auth.uid() and verified_at=now()) then raise exception 'Missing server verification'; end if;
  update public.question_reports set fix_ref='test-2' where id=r;
  if exists(select from public.question_reports where id=r and verified_at is not null) then raise exception 'Stale fix'; end if;
  update public.question_reports set verified_at=now() where id=r;
  update public.question_reports set status='investigating',resolved=false where id=r;
  if exists(select from public.question_reports where id=r and verified_by is not null) then raise exception 'Stale reviewer'; end if;
end $$;
select 'ok 2 - A changed reference or reopened issue requires a fresh review';

insert into public.question_report_comments(id,report_id,body) values
 ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Retest the save');
do $$
begin
  if not exists(select from public.question_report_comments where id='40000000-0000-4000-8000-000000000001' and author_id=auth.uid()) then
    raise exception 'Wrong author';
  end if;
  begin
    delete from public.question_report_comments where id='40000000-0000-4000-8000-000000000001';
    raise exception 'A comment was deleted';
  exception when insufficient_privilege then null;
  end;
end $$;
select 'ok 3 - Comments are attributed and append only';

set local "request.jwt.claims" = '{"sub":"20000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
begin
  if exists(select from public.question_report_comments) then raise exception 'Member could read comments'; end if;
  begin
    insert into public.question_report_comments(id,report_id,body) values
      ('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','Spoof');
    raise exception 'Member could add comments';
  exception when insufficient_privilege then null;
  end;
end $$;
select 'ok 4 - Only admins can read and append comments';
set local "request.jwt.claims" = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';
update public.question_reports set status='fixed',resolved=true where id='30000000-0000-4000-8000-000000000001';
set local "request.jwt.claims" = '{"sub":"20000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
begin
  begin
    perform public.reopen_report('30000000-0000-4000-8000-000000000001','fixed',1,'test-2','confirmed','Not an admin');
    raise exception 'Member could reopen';
  exception when raise_exception then
    if sqlerrm <> 'Report unavailable or changed. Reload before reopening.' then raise; end if;
  end;
end $$;
select 'ok 5 - Members cannot reopen a report';

set local "request.jwt.claims" = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare r constant uuid := '30000000-0000-4000-8000-000000000001';
begin
  update public.question_reports set status='fixed',resolved=true,reopen_count=80,reopened_at=null where id=r;
  update public.question_reports set verified_at=now() where id=r;
  if not exists(select from public.question_reports where id=r and reopen_count=1 and reopened_at=now()) then
    raise exception 'Wrong legacy transition count or time';
  end if;
  begin
    perform public.reopen_report(r,'fixed',1,'test-2','confirmed',E'   \n ');
    raise exception 'No evidence supplied';
  exception when raise_exception then
    if sqlerrm <> 'A closed report, open status and supporting evidence are required.' then raise; end if;
  end;
  begin
    perform public.reopen_report(r,'fixed',1,'test-1','confirmed','Outdated fix');
    raise exception 'Stale fix accepted';
  exception when raise_exception then
    if sqlerrm <> 'Report unavailable or changed. Reload before reopening.' then raise; end if;
  end;
  if not exists(select from public.question_reports where id=r and verified_at is not null and reopen_count=1) then
    raise exception 'Failed reopen changed the report';
  end if;
end $$;
select 'ok 6 - Legacy reopenings count once and invalid requests preserve verification';

do $$
declare r constant uuid := '30000000-0000-4000-8000-000000000001';
begin
  if not exists(select from public.reopen_report(r,'fixed',1,'test-2','confirmed','Failed on reload')
    where reopen_count=2 and reopened_at=now()) then raise exception 'Missing reopen receipt'; end if;
  if not exists(select from public.question_reports where id=r and not resolved and resolved_at is null
      and status='confirmed' and verified_at is null and verified_by is null and fix_ref='test-2') then
    raise exception 'Reopening lost prior reference or retained verification';
  end if;
  update public.question_reports set status='fixed',resolved=true where id=r;
  begin
    perform public.reopen_report(r,'fixed',1,'test-2','confirmed','Failed on reload');
    raise exception 'Replayed a stale reopening';
  exception when raise_exception then
    if sqlerrm <> 'Report unavailable or changed. Reload before reopening.' then raise; end if;
  end;
  if (select count(*) from public.question_report_comments where report_id=r and author_id=auth.uid()
      and body like '%test-2%Failed on reload') <> 1 then raise exception 'Wrong evidence'; end if;
end $$;
select 'ok 7 - Evidence and server timestamps survive reclosure without duplicate comments';
rollback;
