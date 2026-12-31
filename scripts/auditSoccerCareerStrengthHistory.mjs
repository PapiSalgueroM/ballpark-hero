/**
 * Closed 20-season fields. Run with --control=learned-only to show how
 * replacing club structure with last season's simulated results erases contrast.
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';

const { values } = parseArgs({ options: {
  careers: { type: 'string', default: '150' },
  offset: { type: 'string', default: '0' },
  clock: { type: 'boolean' },
  control: { type: 'string' },
} });
const careers = Number(values.careers);
const offset = Number(values.offset);
assert(Number.isInteger(careers) && careers > 0 && Number.isInteger(offset) && offset >= 0);
assert(values.control === undefined || values.control === 'learned-only', 'unknown negative control');

function replaceOnce(source, fragment, replacement) {
  assert.equal(source.split(fragment).length, 2, `stress build could not find one exact copy of ${fragment}`);
  return source.replace(fragment, replacement);
}

const directory = await mkdtemp(join(tmpdir(), 'dukb-strength-history-'));
const outfile = join(directory, 'audit.mjs');
try {
  await build({
    stdin: { contents: [
      'export * from "./src/lib/soccerCareerPremierStrength";',
      'export { PREMIER_CLOCK_V2, playedPremierMatchClock } from "./src/lib/soccerCareerPremierMatchClock";',
      'export { keyedRng } from "./src/lib/keyedRng";',
      'export { PREMIER_FIXTURES_2026 } from "./src/data/clubManagerPremierFixtures2026";',
      'export { PROMOTED_TO_PREMIER_2026 } from "./src/data/soccerCareerPremierStrengthSeasons";',
    ].join('\n'), resolveDir: process.cwd() },
    bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'silent',
    plugins: [{
      name: 'stress-structural-prior',
      setup: ({ onLoad }) => onLoad({ filter: /soccerCareerPremierStrength\.ts$/ }, async ({ path }) => {
        const source = await readFile(path, 'utf8');
        const start = source.indexOf('export function capturePremierStrength(');
        const end = source.indexOf('const rateCache =', start);
        assert(start >= 0 && end > start, 'missing production strength capture');
        let stress = replaceOnce(source.slice(start, end), 'export function capturePremierStrength(',
          'export function captureStressStrength(scale: number, learned: readonly [number, number][] | undefined, ');
        stress = replaceOnce(stress, 'clubs: keys.map(key => {', 'clubs: keys.map((key, index) => {');
        stress = replaceOnce(stress, 'const [attack, allowed, basis] = structuralPrior(key, arrivals.has(key));',
          'const [baseAttack, baseAllowed, basis] = structuralPrior(key, arrivals.has(key));\n'
          + '      const [attack, allowed] = learned?.[index] ?? [baseAttack * scale, baseAllowed * scale];');
        return { contents: source + '\n' + stress, loader: 'ts' };
      }),
    }],
  });
  const game = await import(pathToFileURL(outfile).href);
  const { clubs, rounds } = game.PREMIER_FIXTURES_2026;
  const members = clubs.map(club => ({ club }));
  const slots = new Map(clubs.map((club, index) => [club, index]));
  const fixtures = rounds.flatMap((round, week) => round.map(([home, away], index) =>
    ({ home: slots.get(home), away: slots.get(away), week: week + 1, index })));
  assert.equal(slots.size, 20);
  assert.equal(rounds.length, 38);
  assert(rounds.every(round => round.length === 10));
  assert(fixtures.every(({ home, away }) => home !== undefined && away !== undefined && home !== away));
  assert.equal(new Set(fixtures.map(({ home, away }) => `${home}:${away}`)).size, 380);

  const window = () => ({ seasons: 0, gap: 0, fixtures: 0, goals: 0, scoringDraws: 0 });
  const fields = [
    { name: 'compressed', scale: 0.74, early: window(), late: window() },
    { name: 'published', scale: 1, early: window(), late: window() },
    { name: 'polarized', scale: 1.23, early: window(), late: window() },
  ];
  const openingOrigins = game.PROMOTED_TO_PREMIER_2026;
  const control = values.control === 'learned-only';
  let replaced = 0;
  const total = items => items.reduce((sum, n) => sum + n, 0);

  for (let career = offset; career < offset + careers; career++) {
    const learned = new Map();
    let lastPublished;
    for (let season = 0; season < 20; season++) {
      const year = 2026 + season;
      const edition = `strength-history|${career}|${year}`;
      const seed = Math.floor(game.keyedRng(edition + '|form')() * 2 ** 32);
      // The same three opening origins stay in each closed field.
      const published = game.capturePremierStrength(members, year, seed, openingOrigins);
      assert(game.validPremierStrength(published));
      if (lastPublished) assert.notDeepEqual(published.clubs, lastPublished, 'annual form failed to change');
      lastPublished = published.clubs;
      if (career === offset && season === 0) {
        assert.deepEqual(game.captureStressStrength(1, undefined, members, year, seed, openingOrigins), published);
      }
      for (const field of fields) {
        const prior = learned.get(field.name);
        const strength = field.scale === 1 && !prior ? published
          : game.captureStressStrength(field.scale, prior, members, year, seed, openingOrigins);
        assert(game.validPremierStrength(strength));
        if (!prior && field.scale !== 1) assert.notDeepEqual(strength.clubs, published.clubs);
        if (prior) replaced += Number(strength.clubs.some((row, i) => row[0] !== published.clubs[i][0] || row[1] !== published.clubs[i][1]));

        const points = Array(slots.size).fill(0);
        const goalsFor = Array(slots.size).fill(0);
        const goalsAgainst = Array(slots.size).fill(0);
        let scoringDraws = 0;
        for (const { home, away, week, index } of fixtures) {
          const key = `${edition}|week|${week}|${index}`;
          const rates = game.premierMatchRates(strength, home, away);
          const { score: [hg, ag] } = game.playedPremierMatchClock(0, 0,
            game.keyedRng(key), game.keyedRng(key + '|minutes'), rates, values.clock ? game.PREMIER_CLOCK_V2 : undefined);
          goalsFor[home] += hg;
          goalsFor[away] += ag;
          goalsAgainst[home] += ag;
          goalsAgainst[away] += hg;
          points[home] += hg > ag ? 3 : hg === ag ? 1 : 0;
          points[away] += ag > hg ? 3 : hg === ag ? 1 : 0;
          if (hg === ag && hg > 0) scoringDraws++;
        }
        const goals = total(goalsFor);
        if (control) {
          // Replace structure with last season's league-relative goal rates.
          const rate = goals / slots.size;
          const priorFrom = n => Math.log((38 * n / rate + 12) / 50);
          learned.set(field.name, goalsFor.map((gf, i) => [priorFrom(gf), priorFrom(goalsAgainst[i])]));
        }

        const bucket = season < 5 ? field.early : season >= 15 ? field.late : null;
        if (bucket) {
          bucket.seasons++;
          bucket.gap += Math.max(...points) - Math.min(...points);
          bucket.fixtures += fixtures.length;
          bucket.goals += goals;
          bucket.scoringDraws += scoringDraws;
        }
      }
    }
  }

  const gap = bucket => bucket.gap / bucket.seasons;
  const averageGoals = bucket => bucket.goals / bucket.fixtures;
  const [compressed, , polarized] = fields;
  const contrast = gap(polarized.late) - gap(compressed.late);
  console.log(`${careers} closed 20-season careers per field, seed offset ${offset}${control ? ' (learned-only)' : ''}`);
  for (const { name, early, late } of fields) {
    assert.equal(early.seasons, 5 * careers);
    assert.equal(late.seasons, 5 * careers);
    console.log(`${name}: points gap ${gap(early).toFixed(2)} -> ${gap(late).toFixed(2)}; `
      + `goals/match ${averageGoals(early).toFixed(3)} -> ${averageGoals(late).toFixed(3)}; `
      + `scoring draws per season ${(early.scoringDraws / early.seasons).toFixed(2)} -> ${(late.scoringDraws / late.seasons).toFixed(2)}`);
  }
  console.log(`Late polarized/compressed contrast: ${contrast.toFixed(2)} points`);
  if (control) {
    console.log(`Learned replacement changed strength in ${replaced} field seasons`);
    assert.equal(replaced, careers * 19 * fields.length, 'negative control did not use learned ratings');
  }
  assert(contrast >= 7, 'late points-gap contrast fell below seven points');
  for (const { name, early, late } of fields) {
    assert(Math.abs(gap(early) - gap(late)) <= 2, `${name} mean points-gap drift exceeded two points`);
    assert([early, late].every(bucket => averageGoals(bucket) >= 2.75 && averageGoals(bucket) <= 2.94),
      `${name} window exceeded the two-season observed goals-per-match range`);
  }
  console.log('Club strength history passed.');
} finally {
  await rm(outfile, { force: true });
  await rmdir(directory);
}
