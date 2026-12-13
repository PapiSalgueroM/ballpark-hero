/**
 * Exercise the deployed regression gate's 11 request bodies on the local edge
 * handlers with simulated tables. The deployed verdicts and REST data checks
 * remain the responsibility of scripts/simAnswerFromRecords.mjs.
 *
 * Run: node scripts/qa/checkAnswerFromRecordsOffline.mjs
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const root = new URL('../../', import.meta.url);
const inputs = new Map();
function read(file) {
  if (!inputs.has(file)) {
    const source = readFileSync(new URL(file, root), 'utf8').replace(/\r\n/g, '\n');
    inputs.set(file, source);
  }
  return inputs.get(file);
}

const original = 'scripts/simAnswerFromRecords.mjs';
const source = ts.createSourceFile(original, read(original), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const requests = [];
function visit(node) {
  if (ts.isAwaitExpression(node) && ts.isCallExpression(node.expression) && node.expression.expression.getText(source) === 'call') {
    const [route, payload] = node.expression.arguments;
    assert.equal(node.expression.arguments.length, 2);
    assert(ts.isStringLiteral(route) && ts.isObjectLiteralExpression(payload));
    const request = Object.fromEntries(payload.properties.map(field => {
      assert(ts.isPropertyAssignment(field) && ts.isIdentifier(field.name));
      const value = field.initializer;
      assert(ts.isStringLiteral(value) || value.kind === ts.SyntaxKind.TrueKeyword || value.kind === ts.SyntaxKind.FalseKeyword);
      return [field.name.text, ts.isStringLiteral(value) ? value.text : value.kind === ts.SyntaxKind.TrueKeyword];
    }));
    requests.push({ route: route.text, request });
  }
  ts.forEachChild(node, visit);
}
visit(source);
assert.deepEqual(requests.map(r => r.route), [
  'validate-player', 'validate-player', 'validate-player',
  'nba-chain-validate', 'nba-chain-validate',
  'tennis-chain-validate', 'tennis-chain-validate',
  'nascar-chain-validate', 'nascar-chain-validate',
  'soccer-grid-validate', 'soccer-grid-validate',
]);

// The two audited champion ledgers are tracked source inputs. Insert test-only
// sentinels before 2019 so Andreescu must be found through the second page.
const tennisAudit = JSON.parse(read('scripts/data/tennisSlamsVerified2026-09.json'));
const realTennisRows = tennisAudit.rows.filter(row => row.champion && row.status !== 'dropped')
  .map(({ champion, tournament, year }) => ({ champion, tournament, year }));
assert(realTennisRows.some(row => row.champion === 'Bianca Andreescu' && row.year === 2019 && row.tournament === 'US Open'));
const tennisPadding = 1000 - realTennisRows.filter(row => row.year < 2019).length;
assert(tennisPadding > 0);
const paddedTennisRows = [...realTennisRows, ...Array.from({ length: tennisPadding }, (_, index) => ({
  champion: '[pagination sentinel ' + (index + 1) + ']', tournament: '[fixture only]', year: 1900,
}))];
const nascarAudit = JSON.parse(read('scripts/data/nascarChampionsVerified2026-09.json'));
const champions = nascarAudit.rows.map(({ driver_name, year }) => ({ driver_name, year }));
assert(!champions.some(row => row.driver_name === 'Denny Hamlin'));

// Narrow samples of the records verified in
// docs/audits/OFFLINE-REGRESSION-BATCHES-2026-12-12.md. NBA overlap windows
// cover one season each. Hamlin's observed span is documented in the NASCAR
// handler. Petty's local span uses only the audited title entries.
const localTables = {
  ai_validation_cache: [],
  player_market_values: [
    { name_folded: 'erling haaland', player_name: 'Erling Haaland', club: 'Manchester City', position: 'Centre-Forward', nationality: 'Norway' },
    { name_folded: 'lionel messi', player_name: 'Lionel Messi', club: 'Paris Saint-Germain', position: 'Right Winger', nationality: 'Argentina' },
  ],
  national_team_squads: [{ country: 'Argentina', player_name: 'Lionel Messi' }],
  nba_player_team_stints: [
    { name_folded: 'jamal murray', player_name: 'Jamal Murray', team: 'DEN', first_season: 2023, last_season: 2023 },
    { name_folded: 'nikola jokic', player_name: 'Nikola Jokić', team: 'DEN', first_season: 2023, last_season: 2023 },
    { name_folded: 'kyrie irving', player_name: 'Kyrie Irving', team: 'DAL', first_season: 2023, last_season: 2023 },
    { name_folded: 'luka doncic', player_name: 'Luka Dončić', team: 'DAL', first_season: 2023, last_season: 2023 },
  ],
  nba_team_codes: [
    { team_code: 'DEN', team_name: 'Denver Nuggets' }, { team_code: 'DAL', team_name: 'Dallas Mavericks' },
  ],
  tennis_grand_slam_winners: paddedTennisRows,
  nascar_champions: champions,
  nascar_drivers: ['Denny Hamlin', 'Richard Petty'].map(driver_name => ({ driver_name, first_year: null, last_year: null })),
  nascar_race_results: [{ winner: 'Denny Hamlin', year: 2006 }],
  nascar_cup_races: [{ winning_driver: 'Denny Hamlin', pole_winner: null, year: 2025 }],
  soccer_player_club_stints: [
    { name_folded: 'lionel messi', player_name: 'Lionel Messi', club: 'Paris Saint-Germain', nationality: 'Argentina', position: 'Forward', first_year: 2021, last_year: 2023, debut_year: null, debut_age: null },
    { name_folded: 'iago aspas', player_name: 'Iago Aspas', club: 'Celta de Vigo', nationality: 'Spain', position: 'Forward', first_year: 2015, last_year: 2015, debut_year: null, debut_age: null },
  ],
};

function database(tables, reads, writes, violations) {
  function forbidden(message) {
    violations.push(message);
    throw new Error(message);
  }
  return { from(table) {
    if (!Object.hasOwn(tables, table)) forbidden('Unexpected table ' + table);
    const query = { table, filters: [], order: [] };
    return {
      select(columns) { query.columns = columns.split(',').map(column => column.trim()); return this; },
      eq(...args) { query.filters.push(['eq', ...args]); return this; },
      in(...args) { query.filters.push(['in', ...args]); return this; },
      like(...args) { query.filters.push(['like', ...args]); return this; },
      ilike(...args) { query.filters.push(['ilike', ...args]); return this; },
      limit(count) { query.limit = count; return this; },
      order(column, { ascending }) { query.order.push([column, ascending]); return this; },
      range(from, to) { query.range = [from, to]; return this; },
      maybeSingle() { query.single = true; return this; },
      async upsert(row) {
        if (table !== 'ai_validation_cache' || typeof row.game !== 'string'
          || typeof row.cache_key !== 'string' || typeof row.verdict.valid !== 'boolean') forbidden('Unexpected write to ' + table);
        writes.push({ table, row });
        return { error: null };
      },
      then(resolve, reject) {
        return Promise.resolve().then(() => {
          if (!query.columns) forbidden('Missing column selection on ' + table);
          let found = tables[table].filter(row => query.filters.every(([op, column, value]) => {
            if (!Object.hasOwn(row, column)) forbidden('Missing fixture column ' + table + '.' + column);
            if (op === 'eq') return row[column] === value;
            if (op === 'in') return value.includes(row[column]);
            const pattern = String(value).split('%').map(part => part.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('.*');
            return new RegExp('^' + pattern + '$', op === 'ilike' ? 'i' : '').test(row[column]);
          }));
          if (query.order.length) found.sort((left, right) => {
            for (const [column, ascending] of query.order) {
              const cmp = typeof left[column] === 'number' ? left[column] - right[column] : left[column].localeCompare(right[column]);
              if (cmp) return ascending ? cmp : -cmp;
            }
            return 0;
          });
          if (query.range) found = found.slice(query.range[0], query.range[1] + 1);
          if (query.limit !== undefined) found = found.slice(0, query.limit);
          if (query.single && found.length > 1) forbidden('Duplicate fixture rows for ' + table);
          const data = found.map(row => Object.fromEntries(query.columns.map(column => {
            if (!Object.hasOwn(row, column)) forbidden('Missing fixture column ' + table + '.' + column);
            return [column, row[column]];
          })));
          reads.push({ ...query, rows: found.length });
          return { data: query.single ? data[0] ?? null : data, error: null };
        }).then(resolve, reject);
      },
    };
  } };
}

const denoServe = 'https://deno.land/std@0.168.0/http/server.ts';
const supabaseImports = new Set(['https://esm.sh/@supabase/supabase-js@2', 'https://esm.sh/@supabase/supabase-js@2.45.0']);
const isolatedUrl = 'https://isolated.invalid';
const env = { SUPABASE_URL: isolatedUrl, SUPABASE_SERVICE_ROLE_KEY: 'fixture-only' };
const allowedShared = new Set(['supabase/functions/_shared/soccerGridNamesakes.json', 'supabase/functions/_shared/soccerNamesakeRecord.ts']);
const compiled = new Map();
async function exercise(index, mutate) {
  const { route, request } = requests[index];
  const tables = structuredClone(localTables);
  if (mutate) mutate(tables);
  const reads = [], writes = [], violations = [], handlerErrors = [];
  const db = database(tables, reads, writes, violations);
  const handlers = [];
  let fetchAttempts = 0;
  function load(file) {
    if (file.endsWith('.json')) return JSON.parse(read(file));
    if (!compiled.has(file)) compiled.set(file, ts.transpileModule(read(file), {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText);
    const exports = {};
    runInNewContext(compiled.get(file), {
      exports, Request, Response, setInterval: () => 0,
      console: { log() {}, warn() {}, error(message) { handlerErrors.push(String(message)); } },
      fetch: () => { fetchAttempts++; throw new Error('No network in a local handler fixture'); },
      Deno: { env: { get: name => Object.hasOwn(env, name) ? env[name] : undefined } },
      require(module) {
        if (module === denoServe) return { serve: handler => handlers.push(handler) };
        if (supabaseImports.has(module)) return { createClient(url, key) {
          assert.equal(url, isolatedUrl);
          assert.equal(key, env.SUPABASE_SERVICE_ROLE_KEY);
          return db;
        } };
        const shared = path.posix.normalize(path.posix.join(path.posix.dirname(file), module));
        assert(allowedShared.has(shared), 'Unexpected handler import: ' + module);
        return load(shared);
      },
    }, { filename: file });
    return exports;
  }
  load('supabase/functions/' + route + '/index.ts');
  assert.equal(handlers.length, 1);
  const response = await handlers[0](new Request(isolatedUrl + '/' + route, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request),
  }));
  const verdict = await response.json();
  assert.deepEqual(violations, []);
  assert.deepEqual(handlerErrors, []);
  assert.equal(fetchAttempts, 0);
  assert.equal(response.status, 200);
  return { route, request, status: response.status, verdict, reads, writes, fetchAttempts };
}

const all = [];
for (let index = 0; index < requests.length; index++) all.push(await exercise(index));
function expectVerdict({ verdict }, fields) {
  for (const [key, expected] of Object.entries(fields)) {
    if (expected instanceof RegExp) assert.match(verdict[key], expected, key);
    else assert.equal(verdict[key], expected, key);
  }
}
function expectRead(result, table, rows, ...filter) {
  assert(result.reads.some(query => query.table === table && query.rows === rows
    && (filter.length === 0 || query.filters.some(candidate => JSON.stringify(candidate) === JSON.stringify(filter)))),
  [result.route, 'expected', table, 'to return', rows, 'rows for', JSON.stringify(filter)].join(' '));
}
function cacheWrites(result, count) {
  assert.equal(result.writes.length, count);
  if (count) assert.equal(result.writes[0].row.verdict.reason, result.verdict.reason);
}
function expectTennisPaging(result) {
  const pages = result.reads.filter(read => read.table === 'tennis_grand_slam_winners');
  assert.deepEqual(pages.map(read => read.range), [[0, 999], [1000, 1999]]);
  assert.equal(pages[0].rows, 1000);
  assert(pages[1].rows > 0);
  for (const page of pages) assert.deepEqual(page.order, [['year', true], ['tournament', true], ['champion', true]]);
}
const confirmed = /^Verified from our own records:/;
const retry = { valid: false, unverified: true, exhausted: false, reason: "Couldn't verify that answer. Try again in a second." };
expectVerdict(all[0], { valid: true, fullName: 'Erling Haaland', source: 'records', reason: confirmed });
expectVerdict(all[1], { valid: true, fullName: 'Lionel Messi', source: 'records', reason: confirmed });
expectRead(all[0], 'player_market_values', 1, 'eq', 'name_folded', 'erling haaland');
expectRead(all[1], 'player_market_values', 1, 'eq', 'name_folded', 'lionel messi');
expectRead(all[1], 'national_team_squads', 1, 'eq', 'country', 'Argentina');
expectVerdict(all[2], retry);
expectRead(all[2], 'player_market_values', 1, 'eq', 'name_folded', 'erling haaland');
cacheWrites(all[0], 1); cacheWrites(all[1], 1); cacheWrites(all[2], 0);

expectVerdict(all[3], { valid: true, fullName: 'Nikola Jokić', connection: 'Denver Nuggets (2023-24)' });
expectRead(all[3], 'nba_player_team_stints', 1, 'ilike', 'name_folded', '%jokic%');
expectRead(all[3], 'nba_team_codes', 1, 'eq', 'team_code', 'DEN');
expectVerdict(all[4], { valid: true, fullName: 'Luka Dončić', connection: 'Dallas Mavericks (2023-24)' });
expectRead(all[4], 'nba_player_team_stints', 1, 'ilike', 'name_folded', '%doncic%');
expectRead(all[4], 'nba_team_codes', 1, 'eq', 'team_code', 'DAL');

expectVerdict(all[5], { valid: true, fullName: 'Bianca Andreescu', connection: 'Won US Open 2019' });
expectVerdict(all[6], { valid: false, fullName: 'Tom Brady', unverified: undefined, reason: 'Tom Brady has never won a Grand Slam singles title.' });
expectTennisPaging(all[5]); expectTennisPaging(all[6]);

expectVerdict(all[7], { valid: true, fullName: 'Kyle Busch', connection: 'Won 2015 Cup championship' });
expectRead(all[7], 'nascar_race_results', 1, 'in', 'winner', ['Denny Hamlin']);
expectRead(all[7], 'nascar_cup_races', 1, 'in', 'winning_driver', ['Denny Hamlin']);
expectVerdict(all[8], { valid: false, fullName: 'Kyle Larson', unverified: undefined, reason: /Kyle Larson won the title in 2021, 2025, none of them between 1964 and 1979/ });
expectRead(all[8], 'nascar_race_results', 0, 'in', 'winner', ['Richard Petty']);
expectRead(all[8], 'nascar_cup_races', 0, 'in', 'winning_driver', ['Richard Petty']);

expectVerdict(all[9], { valid: true, fullName: 'Lionel Messi', reason: 'Verified from career records.' });
expectRead(all[9], 'soccer_player_club_stints', 1, 'eq', 'name_folded', 'lionel messi');
expectVerdict(all[10], { valid: true, fullName: 'Iago Aspas', reason: 'Verified from career records.' });
expectRead(all[10], 'soccer_player_club_stints', 1, 'eq', 'name_folded', 'iago aspas');
cacheWrites(all[9], 1); cacheWrites(all[10], 1);

const controls = [];
async function pairedControl(label, index, mutate, verdict, check) {
  const result = await exercise(index, mutate);
  expectVerdict(result, { ...verdict, valid: false });
  assert.equal(all[index].verdict.valid, true);
  check(result);
  controls.push({ label, ...result });
}
await pairedControl('XI cannot confirm the national team using nationality alone', 1, tables => {
  assert.equal(tables.national_team_squads.length, 1);
  tables.national_team_squads = [];
}, retry, result => { expectRead(result, 'national_team_squads', 0, 'eq', 'country', 'Argentina'); cacheWrites(result, 0); });
await pairedControl('NBA cannot confirm nonoverlapping stints on the same team', 3, tables => {
  const row = tables.nba_player_team_stints.find(row => row.name_folded === 'nikola jokic');
  assert.equal(row.last_season, 2023);
  row.first_season = row.last_season = 2022;
}, { reason: /were never teammates/, fullName: 'Nikola Jokić' }, result => {
  expectRead(result, 'nba_player_team_stints', 1, 'ilike', 'name_folded', '%jokic%');
  assert(!result.reads.some(read => read.table === 'nba_team_codes'));
});
await pairedControl('Tennis cannot confirm the second-page champion when her record is absent', 5, tables => {
  const rows = tables.tennis_grand_slam_winners;
  tables.tennis_grand_slam_winners = rows.filter(row => row.champion !== 'Bianca Andreescu');
  assert.equal(rows.length - tables.tennis_grand_slam_winners.length, 1);
}, { reason: 'Bianca Andreescu has never won a Grand Slam singles title.' }, expectTennisPaging);
await pairedControl('NASCAR cannot confirm Hamlin without the local race season evidence', 7, tables => {
  assert.equal(tables.nascar_race_results.length + tables.nascar_cup_races.length, 2);
  tables.nascar_race_results = []; tables.nascar_cup_races = [];
}, { reason: 'We have no recorded seasons for Denny Hamlin, so this link cannot be verified.' }, result => {
  expectRead(result, 'nascar_race_results', 0, 'in', 'winner', ['Denny Hamlin']);
  expectRead(result, 'nascar_cup_races', 0, 'in', 'winning_driver', ['Denny Hamlin']);
});
await pairedControl('Grid does not treat another club as PSG', 9, tables => {
  const row = tables.soccer_player_club_stints.find(row => row.name_folded === 'lionel messi');
  assert.equal(row.club, 'Paris Saint-Germain');
  row.club = 'FC Barcelona';
}, { reason: 'Lionel Messi does not satisfy "Played for PSG".' }, result => {
  expectRead(result, 'soccer_player_club_stints', 1, 'eq', 'name_folded', 'lionel messi');
  cacheWrites(result, 1);
});

for (const { route, verdict } of all) console.log('ok  ' + route + ': ' + (verdict.connection ?? verdict.reason));
for (const { label, verdict } of controls) console.log('ok  Control: ' + label + ' (' + verdict.reason + ')');

console.log('\nInput SHA-256 (LF-normalized):');
for (const [file, source] of [...inputs].sort(([left], [right]) => left.localeCompare(right))) {
  console.log(createHash('sha256').update(source).digest('hex') + '  ' + file);
}
console.log('\nOffline handler fixtures: ' + all.length + ' original requests and ' + controls.length + ' paired controls passed.');
console.log('External fetch attempts: 0. Deployed validator and REST checks are separate.');
