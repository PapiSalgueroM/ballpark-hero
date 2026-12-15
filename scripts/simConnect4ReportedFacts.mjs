import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const ref = process.env.CONNECT4_REPORTED_FACTS_REF;
const read = path => ref
  ? execFileSync('git', ['show', `${ref}:${path}`], { cwd: fileURLToPath(root), encoding: 'utf8' })
  : readFileSync(new URL(path, root), 'utf8');

function fixture(sport, data, facts) {
  const functionName = `${sport}-connect4-validate`;
  const game = `${sport}-connect4`;
  const tables = { ...data, ai_validation_cache: facts.map(([cache_key, verdict]) => ({ game, cache_key, verdict })) };
  const writes = [];
  let handler;
  const createClient = () => ({
    from(table) {
      let rows = tables[table];
      assert.ok(rows, `Unexpected table ${table}`);
      const query = {
        select() { return query; },
        eq(key, value) { rows = rows.filter(row => row[key] === value); return query; },
        in(key, values) { rows = rows.filter(row => values.includes(row[key])); return query; },
        gte(key, value) { rows = rows.filter(row => row[key] >= value); return query; },
        lte(key, value) { rows = rows.filter(row => row[key] <= value); return query; },
        filter(key, operator, value) {
          assert.equal(operator, 'imatch');
          const pattern = new RegExp(value, 'i');
          rows = rows.filter(row => pattern.test(row[key]));
          return query;
        },
        limit(count) { rows = rows.slice(0, count); return query; },
        maybeSingle() { return Promise.resolve({ data: rows[0] ?? null }); },
        then(resolve) { return Promise.resolve({ data: rows }).then(resolve); },
        upsert(entries) { writes.push(...(Array.isArray(entries) ? entries : [entries])); return Promise.resolve({ error: null }); },
      };
      return query;
    },
  });
  const source = read(`supabase/functions/${functionName}/index.ts`);
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  let externalCalls = 0;
  runInNewContext(code, {
    exports: {}, Request, Response, console: { ...console, error() {} }, setInterval() {},
    Deno: { env: { get: name => name === 'GEMINI_API_KEY' ? 'fixture' : '' } },
    fetch() { externalCalls += 1; throw new Error('AI is unavailable'); },
    require(id) {
      if (id.startsWith('https://deno.land/')) return { serve: callback => { handler = callback; } };
      if (id.startsWith('https://esm.sh/')) return { createClient };
      if (id === '../_shared/soccerGridNamesakes.json') return { default: [] };
      assert.fail(`Unexpected module ${id}`);
    },
  });
  return {
    writes,
    async submit(playerName, rowAttribute, columnAttribute) {
      const response = await handler(new Request(`https://isolated.invalid/${functionName}`, {
        method: 'POST', body: JSON.stringify({ playerName, rowAttribute, columnAttribute, cacheOnly: true }),
      }));
      assert.equal(externalCalls, 0);
      return response.json();
    },
  };
}

const checks = {
  'NBA Connect 4 uses the draft archive to correct the reported Kyrie Irving ruling': async () => {
    const name = 'Kyrie Irving';
    const cacheKey = 'attr|kyrie irving|#1 overall pick';
    const pairKey = 'kyrie irving|cavaliers|#1 overall pick';
    const data = {
      nba_player_stats: [{ player_name: name, teams: 'BOS,BRK,CLE,DAL' }],
      nba_draft_picks: [{ player_name: 'Kyrie Irving*~', round: 1, pick: 1 }],
    };
    const staleFacts = [
      [pairKey, { valid: false, matchesRow: true, matchesColumn: false, fullName: name }],
      ['attr|kyrie irving|cavaliers', { match: true, fullName: name }],
      [cacheKey, { match: false, fullName: name }],
    ];
    for (const history of [staleFacts, []]) {
      const { submit, writes } = fixture('nba', data, history);
      const verdict = await submit(name, 'Cavaliers', '#1 Overall Pick');
      assert.equal(verdict.valid, true);
      assert.equal(verdict.fullName, name);
      assert.ok(writes.some(row => row.cache_key === cacheKey && row.verdict.match === true));
      assert.equal((await submit(name, 'Top 5 Pick', 'Cavaliers')).valid, true);
    }
  },
  'Soccer Connect 4 uses the awards archive to correct the reported Harry Kane ruling': async () => {
    const name = 'Harry Kane';
    const cacheKey = "attr|harry kane|won the ballon d'or";
    const pairKey = "harry kane|played in the premier league|won the ballon d'or";
    const league = 'Played in the Premier League';
    const prize = "Won the Ballon d'Or";
    const data = {
      ballon_dor: [{ player_name: name, year: 2026, rank: 1, award_type: 'Men' }],
      soccer_player_club_stints: [{ player_name: name, name_folded: 'harry kane', club: 'Bayern Munich', nationality: 'England' }],
    };
    const leagueFact = ['attr|harry kane|played in the premier league', { match: true, fullName: name }];
    const staleFacts = [[pairKey, { valid: false, matchesRow: true, matchesColumn: false, fullName: name }],
      leagueFact, [cacheKey, { match: false, fullName: name }]];
    for (const history of [staleFacts, [leagueFact]]) {
      const { submit, writes } = fixture('football', data, history);
      const verdict = await submit(name, league, prize);
      assert.equal(verdict.valid, true);
      assert.equal(verdict.fullName, name);
      assert.ok(writes.some(row => row.cache_key === cacheKey && row.verdict.match === true));
      assert.ok(writes.some(row => row.cache_key === pairKey && row.verdict.valid === true));
      assert.equal((await submit(name, "Ballon d'Or Winner/Nominee", 'Played for Bayern Munich')).valid, true);
      assert.equal((await submit(name, 'Won the Champions League', prize)).unverified, true);
    }
  },
};

for (const [name, check] of Object.entries(checks)) {
  try {
    await check();
    console.log('PASS', name);
  } catch (error) {
    console.error('FAIL', name, error.message);
    process.exitCode = 1;
  }
}
