import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const ref = process.env.NBA_CONNECT4_DRAFT_REF;
const read = path => ref
  ? execFileSync('git', ['show', `${ref}:${path}`], { cwd: fileURLToPath(root), encoding: 'utf8' })
  : readFileSync(new URL(path, root), 'utf8');
const compile = code => ts.transpileModule(code, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const boards = { exports: {} };
runInNewContext(compile(read('src/data/nbaConnect4Boards.ts')), boards);
const source = compile(read('supabase/functions/nba-connect4-validate/index.ts'));

const kyrie = 'Kyrie Irving';
const pick = '#1 Overall Pick';
const firstPick = { first_name: 'Kyrie', last_name: 'Irving', draft_round: 1, draft_number: 1 };
const draftRows = [
  firstPick,
  { first_name: 'Karl-Anthony', last_name: 'Towns', draft_round: 1, draft_number: 1 },
  { first_name: 'Lauri', last_name: 'Markkanen', draft_round: 1, draft_number: 7 },
  { first_name: 'Fred', last_name: 'VanVleet', draft_round: null, draft_number: null },
];
const teamRows = [
  { player_name: kyrie, teams: 'CLE,BOS,BRK,DAL' },
  { player_name: 'Karl-Anthony Towns', teams: 'MIN,NYK' },
  { player_name: 'Lauri Markkanen', teams: 'CHI,CLE,UTA' },
  { player_name: 'Fred VanVleet', teams: 'HOU,TOR' },
];
const folded = text => text.toLowerCase();
const pair = (name, row, column) => folded(`${name}|${row}|${column}`);
const attr = (name, clue) => `attr|${folded(name)}|${folded(clue)}`;
const cache = (cache_key, verdict) => ({ game: 'nba-connect4', cache_key, verdict });
const fact = (name, clue, match) => cache(attr(name, clue), { match, fullName: name });

// Run the real Edge Function with a local Supabase query stub. The report's
// mixed-2 board delivers the draft clue as a column. Other boards use a row.
function fixture({ cached = [], drafts = draftRows, draftUnavailable = false } = {}) {
  const tables = {
    ai_validation_cache: cached,
    nba_player_stats: teamRows,
    nba_players_extended_v2: drafts,
  };
  const writes = [];
  const reads = [];
  let handler;
  const createClient = () => ({
    from(table) {
      assert.ok(table in tables, `Unexpected table ${table}`);
      let rows = tables[table];
      const unavailable = table === 'nba_players_extended_v2' && draftUnavailable;
      const query = {
        select() { reads.push(table); return query; },
        eq(key, value) { rows = rows.filter(row => row[key] === value); return query; },
        in(key, values) { rows = rows.filter(row => values.includes(row[key])); return query; },
        filter(key, operation, pattern) {
          assert.equal(operation, 'imatch');
          rows = rows.filter(row => new RegExp(pattern, 'i').test(row[key] ?? ''));
          return query;
        },
        limit(count) { rows = rows.slice(0, count); return query; },
        maybeSingle() { return Promise.resolve({ data: rows[0] ?? null }); },
        then(resolve) {
          return Promise.resolve(unavailable ? { data: null, error: { message: 'Unavailable' } } : { data: rows }).then(resolve);
        },
        upsert(entries) { writes.push(...entries); return Promise.resolve({ error: null }); },
      };
      return query;
    },
  });
  runInNewContext(source, {
    exports: {}, Request, Response, console: { error() {} }, setInterval() {},
    Deno: { env: { get: () => undefined } },
    require(id) {
      if (id.startsWith('https://deno.land/')) return { serve: fn => { handler = fn; } };
      if (id.startsWith('https://esm.sh/')) return { createClient };
      assert.fail(`Unexpected module ${id}`);
    },
    fetch() { assert.fail('The offline fixture must never call an AI provider'); },
  });
  const ask = async (playerName, rowAttribute, columnAttribute) => {
    const request = new Request('https://offline.invalid/nba-connect4-validate', {
      method: 'POST', body: JSON.stringify({ playerName, rowAttribute, columnAttribute }),
    });
    return (await handler(request)).json();
  };
  return { ask, writes, reads };
}

for (const [id, row, column] of [
  ['mixed-2', 'Cavaliers', pick],
  ['mixed-2', 'Celtics', pick],
  ['modern-1', pick, 'Mavericks'],
]) {
  const board = boards.exports.curatedBoards.find(board => board.id === id);
  assert.ok(board.rowAttributes.includes(row) && board.columnAttributes.includes(column));
  const pairRefusal = cache(pair(kyrie, row, column), {
    valid: false, matchesRow: row !== pick, matchesColumn: column !== pick,
  });
  const f = fixture({ cached: [pairRefusal, fact(kyrie, pick, false)] });
  const result = await f.ask(kyrie, row, column);
  assert.equal(result.valid, true, `${id}: ${row} + ${column} must accept the verified first pick`);
  assert.equal(result.source, 'records');
  assert.equal(result.fullName, kyrie);
  assert.ok(f.reads.includes('nba_players_extended_v2'));
  assert.ok(f.writes.some(entry => entry.cache_key === attr(kyrie, pick) && entry.verdict.match === true));
}

{
  const f = fixture({ cached: [fact(kyrie, 'Bulls', false), fact(kyrie, pick, false)] });
  const wrongTeam = await f.ask(kyrie, 'Bulls', pick);
  assert.equal(wrongTeam.valid, false);
  assert.equal(wrongTeam.reason[pick], 'Verified from our own records.');
  const compound = await f.ask('Karl Anthony Towns', pick, 'Timberwolves');
  assert.equal(compound.valid, true);
  assert.equal(compound.fullName, 'Karl-Anthony Towns');
}

for (const [name, drafts, draftUnavailable] of [
  ['Lauri Markkanen', draftRows, false],
  ['Fred VanVleet', draftRows, false],
  [kyrie, [firstPick, { ...firstPick, draft_number: 2 }], false],
  [kyrie, [firstPick], true],
]) {
  const f = fixture({ drafts, draftUnavailable });
  const unverified = await f.ask(name, 'Champion', pick);
  assert.equal(unverified.valid, false);
  assert.equal(unverified.unverified, true);
  assert.ok(!f.writes.some(entry => entry.cache_key === attr(name, pick)), `Unproved first pick for ${name}`);
}

console.log('NBA Connect 4 first-pick records passed on both clue sides, with the other clue, ambiguous names and fallbacks held.');
