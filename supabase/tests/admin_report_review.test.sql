-- Run only against an isolated Supabase test database.
begin;
select '1..4';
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
rollback;
