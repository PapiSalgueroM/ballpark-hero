/** Exercise the real edge handler with local sports records and a simulated provider. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const handlerPath = 'supabase/functions/soccer-grid-validate/index.ts';
const archived = process.argv.includes('--v27');
const source = archived
  ? execFileSync('git', ['show', '34e61a20249117747dd669bb27d6e30813e4df51:' + handlerPath], { cwd: root, encoding: 'utf8' })
  : readFileSync(new URL('../' + handlerPath, import.meta.url), 'utf8');
if (archived) assert.equal(createHash('sha256').update(source).digest('hex'), 'd776c419a859ee24d6cb2c5dcb958c0c34915f823d8f411a519c085bf0adb9d9');
const namesakes = JSON.parse(readFileSync(new URL('../supabase/functions/_shared/soccerGridNamesakes.json', import.meta.url), 'utf8'));
const pairs = [
  ['Phil Foden', 'Played under Pep Guardiola', 'English', 'Manchester City', 'England'],
  ['Jude Bellingham', 'Played under Carlo Ancelotti', 'English', 'Real Madrid', 'England'],
  ['Antoine Griezmann', 'Played under Diego Simeone', 'French', 'Atlético de Madrid', 'France'],
];
const compile = text => new Function('serve', 'createClient', 'Deno', 'fetch', 'verifiedNamesakes',
  transformSync(text.replace(/^import [^\n]+\n/gm, ''), { loader: 'ts', format: 'cjs' }).code);
const actual = compile(source);
const standard = 'soccer-grid', manager = 'soccer-grid-manager-v1';
const cachedNo = { valid: false, fullName: null, reason: 'Historical refusal.' };
const cachedYes = { valid: true, fullName: 'Phil Foden', reason: 'Previously verified.' };
const yes = { valid: true, fullName: 'Phil Foden' };
let cases = 0;

async function check(handler, player, row, col, expected, { cache = {}, provider = null } = {}) {
  const reads = [], writes = [];
  let serve, calls = 0;
  const fold = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const key = fold([player, row, col].join('|'));
  const sb = { from(table) {
    const filter = {};
    const query = {
      select() { return query; },
      eq(k, v) { filter[k] = v; return query; },
      like() { return query; },
      limit() { return query; },
      async maybeSingle() {
        assert.equal(table, 'ai_validation_cache'); assert.equal(filter.cache_key, key);
        reads.push(filter.game);
        return { data: cache[filter.game] ? { verdict: cache[filter.game] } : null };
      },
      async upsert(value) {
        assert.equal(table, 'ai_validation_cache'); assert.equal(value.cache_key, key);
        writes.push([value.game, value.verdict.valid]); return {};
      },
      then(ok, fail) {
        assert.equal(table, 'soccer_player_club_stints');
        const local = {
          'carlos tevez': ['CA Boca Juniors', 'Manchester City', 'Juventus FC'],
          'julian alvarez': ['CA River Plate', 'Manchester City', 'Atlético de Madrid'],
          'other player': ['CA River Plate', 'Manchester City'],
        }[filter.name_folded];
        if (local) return Promise.resolve({ data: local.map(club => ({
          player_name: player, nationality: 'Argentina', club, debut_year: 2019,
        })), error: null }).then(ok, fail);
        const records = pairs.filter(([name]) => name.toLowerCase() === filter.name_folded)
          .map(([player_name, , , club, nationality]) => ({ player_name, club, nationality }));
        return Promise.resolve({ data: records, error: null }).then(ok, fail);
      },
    };
    return query;
  } };
  handler(fn => { serve = fn; }, () => sb, { env: { get: k => k === 'GEMINI_API_KEY' ? 'offline' : undefined } },
    async () => {
      calls++;
      return provider === null ? new Response(null, { status: 503 })
        : new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(provider) } }] }));
    }, namesakes);
  const res = await serve(new Request('https://offline.invalid', { method: 'POST',
    body: JSON.stringify({ playerName: player, rowAttribute: row, colAttribute: col }) }));
  assert.equal(res.status, 200);
  const verdict = await res.json();
  const outcome = verdict.valid ? 'yes' : verdict.unverified ? 'retry' : 'no';
  assert.deepEqual([outcome, reads, writes, calls], expected, [player, row, col].join(' | '));
  if (outcome === 'yes') assert.equal(verdict.fullName, player);
  cases++;
}
const oldFailure = ['no', [standard], [[standard, false]], 0];
if (archived) {
  for (const [name, row, col] of pairs) await check(actual, name, row, col, oldFailure);
  console.log('Archived v27 reproduces three hard, cacheable refusals before reaching the provider.');
} else {
  const oldPoison = { cache: { [standard]: cachedNo } };
  for (const [name, row, col] of pairs) {
    for (const [a, b] of [[row, col], [col, row]]) await check(actual, name, a, b, ['yes', [], [], 0], oldPoison);
  }
  const union = 'Played for Boca Juniors or River Plate';
  const english = 'Played in the Premier League';
  for (const [player, other] of [['Carlos Tévez', 'Played in Serie A'], ['Julián Álvarez', 'Played in La Liga']]) {
    const stale = { cache: { [standard]: { valid: false, reason: player + ' does not satisfy "' + union + '".' } } };
    for (const [a, b] of [[union, english], [english, union], [union, other]]) {
      await check(actual, player, a, b, ['yes', [standard], [[standard, true]], 0], stale);
    }
  }
  await check(actual, 'Other Player', union, english, ['retry', [standard], [], 1]);
  // Ordinary cells also need a well-formed verdict. The records are
  // insufficient here, so malformed hits must fall through to the provider.
  for (const bad of [{}, { valid: 'false', fullName: 'Other Player' }, { valid: 1 },
    { valid: true }, { valid: true, fullName: ' ' }, { valid: false, reason: {} },
    { valid: false, error: 'busy' }, { valid: true, fullName: 'Other Player', unverified: true },
    { valid: false, exhausted: true }, { valid: true, fullName: ['Other Player'] }]) {
    await check(actual, 'Other Player', union, english, ['retry', [standard], [], 1], { provider: bad });
    await check(actual, 'Other Player', union, english, ['yes', [standard], [[standard, true]], 1],
      { cache: { [standard]: bad }, provider: { valid: true, fullName: 'Other Player' } });
  }
  await check(actual, 'Other Player', union, english, ['no', [standard], [[standard, false]], 1], { provider: { valid: false } });
  await check(actual, 'Other Player', union, english, ['retry', [standard], [], 1], { provider: { valid: true, fullName: 'Ax' } });
  await check(actual, 'Carlos Tévez', 'Played for River Plate', english, oldFailure);
  const [name, coach] = pairs[0];
  const club = 'Played for Manchester City';
  for (const old of [cachedYes, cachedNo]) {
    await check(actual, name, coach, club, ['retry', [manager], [], 1], { cache: { [standard]: old } });
  }
  for (const uncertain of [{}, { valid: false, reason: 'Cannot establish relationship.' },
    { valid: 'false', fullName: name }, { valid: true }, { valid: true, fullName: 'Phil Jones' }]) {
    await check(actual, name, coach, club, ['retry', [manager], [], 1], { provider: uncertain });
  }
  await check(actual, name, club, coach, ['yes', [manager], [[manager, true]], 1], { provider: yes });
  await check(actual, name, club, coach, ['yes', [manager], [], 0], { cache: { [manager]: cachedYes } });
  await check(actual, name, coach, 'French', ['no', [manager], [[manager, false]], 0], { provider: yes });
  await check(actual, name, 'Played under Sir Alex Ferguson', 'African', ['retry', [manager], [], 1], oldPoison);
  await check(actual, name, 'African', 'Played under Sir Alex Ferguson', ['retry', [manager], [], 1], oldPoison);
  await check(actual, name, club, 'English', ['yes', [standard], [], 0], { cache: { [standard]: cachedYes } });
  await check(actual, name, club, 'English', ['yes', [standard], [[standard, true]], 0], oldPoison);
  await check(actual, name, club, 'French', oldFailure);
  const parser = '  if (manager) return { kind: "manager", value: manager[1] };';
  assert.equal(source.split(parser).length, 2, 'Negative control must disable the live manager parser.');
  const broken = compile(source.replace(parser, ''));
  for (const [player, row, col] of pairs) await check(broken, player, row, col, oldFailure);
}
console.log('simSoccerGridManagers: ' + cases + ' handler cases passed, all provider and cache actions simulated.');
