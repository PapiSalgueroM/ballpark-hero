/* Run with PGLITE_DIR pointing to the existing local PGlite install.
 * REPORT_INSERT_CONTROL=unprotected must exit 1 after the metadata checks fail.
 * All inputs, users and transactions belong to the in-memory database.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const control = process.env.REPORT_INSERT_CONTROL || '';
assert(!control || control === 'unprotected', 'Unknown report insert control.');
assert(process.env.PGLITE_DIR, 'Set PGLITE_DIR to a local PGlite installation.');
const entry = path.resolve(process.env.PGLITE_DIR, 'node_modules/@electric-sql/pglite/dist/index.js');
const { PGlite } = await import(pathToFileURL(entry).href);

const migration = name => readFileSync(new URL('../../supabase/migrations/' + name, import.meta.url), 'utf8');
const guard = '20261212235900_protect_question_report_insert_metadata.sql';
const admin = { role: 'authenticated', id: '11111111-1111-1111-1111-111111111111' };
const member = { role: 'authenticated', id: '22222222-2222-2222-2222-222222222222' };
const guest = { role: 'anon', id: '' };
const relay = { role: 'service_role', id: '' };
const publicWriters = [guest, member];
const db = new PGlite();

function asActor(actor, action) {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [actor.id]);
    await tx.exec('set local role ' + actor.role);
    return action(tx);
  });
}
const queryAs = (actor, statement, values) => asActor(actor, tx => tx.query(statement, values));
const deniedByPolicy = error => error.code === '42501' && /row-level security policy/i.test(error.message);
const reports = 'select id, created_at::text, emailed, status, priority, admin_note, fix_ref, resolved, resolved_at from public.question_reports';
const getReport = async label => (await queryAs(admin, reports + ' where description = $1', [label])).rows[0];
const policyRows = async () => (await db.query(`select policyname, permissive, roles, cmd, qual, with_check from pg_policies
  where schemaname = 'public' and tablename = 'question_reports' order by policyname`)).rows;

try {
  // Supply the host auth roles, identity claim and table grants. The migrations own RLS and their functions.
  await db.exec(`
    set time zone 'UTC';
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
  `);
  await db.exec(migration('20260305025128_c523697b-65a9-44ba-8988-328cf52962e3.sql'));
  await db.exec(migration('20260309021338_148e6d61-bb8e-498f-8500-df65411632cb.sql'));
  await db.exec(migration('20260901_has_role_not_anon_executable.sql'));
  await db.query('insert into auth.users(id) values ($1), ($2)', [admin.id, member.id]);
  await db.query("insert into public.user_roles(user_id,role) values ($1,'admin'), ($2,'user')", [admin.id, member.id]);
  await db.exec(`insert into public.question_reports(game_type, description, created_at, resolved)
    values ('site','Historic unknown','2026-06-01T00:00:00Z',true)`);
  await db.exec(migration('20260904_round_446_report_email_status.sql'));
  await db.exec(migration('20260930_round_713_report_triage.sql'));
  await db.exec(`
    grant select, insert, update, delete on public.question_reports to anon, authenticated, service_role;
    grant select on public.user_roles to anon, authenticated;
    insert into public.question_reports(game_type, description, created_at, emailed)
      values ('site','Historic sent','2026-10-01T00:00:00Z',true), ('site','Historic failed','2026-10-02T00:00:00Z',false);
  `);

  const priorRows = (await db.query(reports + ' order by id')).rows;
  const priorPolicies = await policyRows();
  assert.equal(priorRows.length, 3);
  assert.deepEqual(new Set(priorRows.map(row => row.emailed)), new Set([false, true, null]));
  assert.equal(priorRows.find(row => row.emailed === null).status, 'fixed');
  if (!control) await db.exec(migration(guard));
  assert.deepEqual((await db.query(reports + ' order by id')).rows, priorRows);
  const newPolicies = await policyRows();
  assert.deepEqual(newPolicies.filter(row => row.policyname !== 'Public report inserts preserve metadata defaults'), priorPolicies);
  const guardRow = newPolicies.find(row => row.policyname === 'Public report inserts preserve metadata defaults');
  if (control) assert.equal(guardRow, undefined, 'The control must omit the new restrictive policy.');
  else {
    assert.equal(guardRow.permissive, 'RESTRICTIVE');
    assert.equal(guardRow.cmd, 'INSERT');
    assert.deepEqual([...guardRow.roles].sort(), ['anon', 'authenticated']);
  }
  console.log('ok the older reports and their legacy null/true/false delivery states stayed exact');

  const publicInsert = 'insert into public.question_reports(game_type, game_context, description) values ($1, $2, $3)';
  for (const actor of publicWriters) {
    const payload = actor === guest ? ['site', '{"source":"footer-report-button"}', 'Guest footer'] : ['trivia', '{"question":1}', 'Signed-in question'];
    const dbTime = await asActor(actor, async tx => {
      const { rows: [{ now }] } = await tx.query('select now()::text as now');
      assert.equal((await tx.query(publicInsert, payload)).affectedRows, 1);
      return now;
    });
    const saved = await getReport(payload[2]);
    assert.equal(saved.created_at, dbTime);
    assert.equal(saved.emailed, null);
    assert.equal(saved.status, 'new');
    assert.deepEqual((await queryAs(actor, reports)).rows, []);
    assert.deepEqual((await queryAs(actor, "update public.question_reports set admin_note='No' where id=$1 returning id", [saved.id])).rows, []);
    await assert.rejects(queryAs(actor, publicInsert + ' returning id', [payload[0], payload[1], 'No readback']), deniedByPolicy);
    assert.equal(await getReport('No readback'), undefined);
    for (const [column, value] of [
      ['status', 'fixed'], ['priority', 'high'], ['admin_note', 'No'], ['fix_ref', 'No'], ['resolved', true],
      ['resolved_at', '2026-12-12T00:00:00Z'],
    ]) {
      await assert.rejects(queryAs(actor, `insert into public.question_reports(game_type, description, ${column}) values ('site','Triage refused',$1)`, [value]), deniedByPolicy);
    }
    for (const [game, text] of [['', 'Missing game'], ['g'.repeat(51), 'Long game'], ['site', ''], ['site', 'x'.repeat(2001)]]) {
      await assert.rejects(queryAs(actor, publicInsert, [game, '{}', text]), deniedByPolicy);
    }
  }
  console.log('ok both form fallback roles kept exact creation time, unknown delivery, existing bounds and read/update denial');

  const legacy = await getReport('Historic unknown');
  assert.deepEqual((await queryAs(admin, "select role::text from public.user_roles where user_id=$1 and role='admin'", [admin.id])).rows, [{ role: 'admin' }]);
  assert.deepEqual((await queryAs(admin, "update public.question_reports set status='investigating', priority='high', admin_note='Reviewing', fix_ref='test-only', resolved=false, resolved_at=null where id=$1 returning id", [legacy.id])).rows, [{ id: legacy.id }]);
  assert.equal((await getReport('Historic unknown')).emailed, null);

  const sent = (await queryAs(relay, publicInsert + ' returning id, emailed', ['site', '{}', 'Relay receipt'])).rows[0];
  assert.equal(sent.emailed, null);
  for (const emailed of [false, true]) {
    assert.deepEqual((await queryAs(relay, 'update public.question_reports set emailed=$2 where id=$1 returning emailed', [sent.id, emailed])).rows, [{ emailed }]);
    assert.equal((await getReport('Relay receipt')).emailed, emailed);
  }
  assert.equal((await queryAs(relay, publicInsert, ['site', '{"source":"ticker-watchdog"}', 'Watchdog row'])).affectedRows, 1);
  assert.equal((await getReport('Watchdog row')).emailed, null);
  console.log('ok the admin triage write, service receipt and service delivery updates survived');

  const slipped = [];
  for (const actor of publicWriters) for (const [label, column, value, expected] of [
    ['false delivery claim', 'emailed', false, false],
    ['successful delivery claim', 'emailed', true, true],
    ['past creation time', 'created_at', '2000-01-01T00:00:00Z', '2000-01-01 00:00:00+00'],
    ['future creation time', 'created_at', '2099-01-01T00:00:00Z', '2099-01-01 00:00:00+00'],
  ]) {
    const description = actor.role + ' ' + label;
    try {
      const result = await queryAs(actor, `insert into public.question_reports(game_type, description, ${column}) values ('site',$1,$2)`, [description, value]);
      assert.equal(result.affectedRows, 1);
      assert.equal((await getReport(description))[column], expected);
      slipped.push(description);
    } catch (error) {
      if (!deniedByPolicy(error)) throw error;
      assert.equal(await getReport(description), undefined);
    }
  }
  if (control) {
    assert.equal(slipped.length, 8, 'All eight metadata probes must show why the omitted guard matters.');
    for (const label of slipped) console.error('CONTROL FIRED: accepted ' + label);
    process.exitCode = 1;
  } else {
    assert.deepEqual(slipped, []);
    console.log('PASS question report insert metadata, eight altered metadata submissions denied with no row persisted.');
  }
} finally {
  await db.close();
}
