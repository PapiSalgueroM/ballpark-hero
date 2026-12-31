import { referenceSource, seasonFolder, seasonRecords } from './soccerSeasonRecords.mjs';
import { seasonReference } from './soccerSeasonReference.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
/* Current-main oracle: both node source frames take the same existing inverses.
   The browser oracle stays unmodified, matching the built page. */
import { inverseAwardGenerations, AWARD_GENERATIONS_ADDITIONS } from '../lib/careerAwardGenerations1318.mjs';
/* Round 1327: the event deck draws on a keyed stream and the paper picks by weight, so a season makes other global draws from its paper on. Every node bundle of the tree takes that out first (scripts/lib/careerDeckFair1327.mjs), every row once, in order; the browser oracle stays the tree as built, like the page it is held to. */
import { inverseDeckFair, DECK_FAIR_ADDITIONS } from '../lib/careerDeckFair1327.mjs';
/* Round 1329: the world truth round (the month award, the phone's world, the quiz, the International panel) is taken out first, in front of Round 1327 (scripts/lib/careerWorldTruth1329.mjs), every row once, in order. */
import { inverseWorldTruth, worldTruthReceiptProblem } from '../lib/careerWorldTruth1329.mjs';
/* Round 1334: the soccer deck's three engine lines come out first, in front of Round 1329 (scripts/lib/careerSoccerDeck1334.mjs), every row once, in order. */
import { inverseSoccerDeck, soccerDeckReceiptProblem } from '../lib/careerSoccerDeck1334.mjs';

export const ROOT = process.cwd();
export const BASE = seasonReference();
export const NOW = 1791658800000;
export const OUT = seasonFolder(path.resolve('soccer-farewell-artifacts'));
export const KEY = 'soccerCareerSave';
export const copy = value => JSON.parse(JSON.stringify(value));
export const sha = value => createHash('sha256').update(value).digest('hex');
export const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 30 * 1024 * 1024 }).trim();
export function seeded(seed, action) {
  const oldRandom = Math.random, oldNow = Date.now, draws = [];
  let state = seed >>> 0;
  Math.random = () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    const draw = ((value ^ value >>> 14) >>> 0) / 4294967296;
    draws.push(draw);
    return draw;
  };
  Date.now = () => NOW;
  try { return { value: action(), draws }; }
  finally { Math.random = oldRandom; Date.now = oldNow; }
}
// Compare the injury row three ways. The choice may add its measured
// rating pair only. Retirement must then keep that entire row untouched.
export function assertFarewellRehab(played, recovered, final, index, ratings) {
  const original = played.seasons[index];
  assert.equal(original.injurySevere, true);
  assert.equal(Object.hasOwn(original, 'rehabOverall'), false);
  const { rehabOverall, ...retained } = recovered.seasons[index];
  assert.equal(JSON.stringify(retained), JSON.stringify(original),
    'Rehab retains every original injury-year field, including pre-injury appearances');
  assert.deepEqual(rehabOverall, ratings, 'Rehab saves the actual before and after ratings');
  assert.equal(JSON.stringify(final.seasons[index]), JSON.stringify(recovered.seasons[index]),
    'Retirement preserves the entire recovered row and both ratings');
}

export function sourceReceipt(files) {
  const result = [];
  for (const file of files) {
    const bytes = fs.readFileSync(file);
    result.push({ file, sha256: sha(bytes) });
  }
  return result;
}
export function evidence(name, value) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, name), JSON.stringify(value, null, 2));
  return name;
}
export async function bundleFarewell({ original = false, patches = [], browser = false } = {}) {
  const soccerDeck = [], deckFair = [], worldTruth = [], loaded = [], faults = [], temp = fs.mkdtempSync(path.join(os.tmpdir(), 'soccer-farewell-'));
  const file = path.join(temp, 'oracle.cjs');
  const entry = "export * as engine from './src/lib/soccerCareerEngine';" + "export * as farewell from './src/lib/soccerCareerFarewell';export * as moments from './src/components/soccer-career/careerMoments';export * as reveal from './src/lib/soccerAwardReveal';";
  try {
    const result = await build({
      stdin: { contents: entry, resolveDir: ROOT, loader: 'ts' }, bundle: true,
      format: browser ? 'iife' : 'cjs', globalName: browser ? 'FarewellOracle' : undefined,
      platform: browser ? 'browser' : 'node', outfile: browser ? undefined : file, write: !browser,
      alias: { '@': path.join(ROOT, 'src') }, jsx: 'automatic', logLevel: 'error',
      define: { 'import.meta.env': '{"PROD":true,"DEV":false}' },
      loader: { '.css': 'empty', '.svg': 'empty', '.png': 'empty', '.jpg': 'empty', '.webp': 'empty' },
      plugins: [{ name: 'whole-held-source', setup(builder) {
        builder.onLoad({ filter: /\.(ts|tsx|json)$/ }, args => {
          const relative = path.relative(ROOT, args.path).replaceAll('\\', '/');
          if (!relative.startsWith('src/')) return;
          const raw = original ? referenceSource(BASE, relative) : fs.readFileSync(args.path);
          let contents = raw.toString('utf8').replaceAll('\r\n', '\n');
          if (!browser) contents = seasonRecords(relative, contents, original);
          if (!browser) contents = inverseDeckFair(relative, inverseWorldTruth(relative, inverseSoccerDeck(relative, contents, soccerDeck), worldTruth), deckFair);
          if (!browser && relative === 'src/lib/soccerCareerEngine.ts') {
            const rows = [];
            contents = inverseAwardGenerations(relative, contents, rows);
            assert.deepEqual(rows.map(row => row.addition), AWARD_GENERATIONS_ADDITIONS, 'Release BB: the award generations of Rounds 1280 to 1282 and 1318 are taken out of every copy compared with the base, once each in order');
          }
          for (const patch of patches.filter(value => value.file === relative)) {
            assert.equal(contents.split(patch.from).length, 2, 'Unique actual copied anchor: ' + patch.id);
            const before = sha(contents);
            contents = contents.replace(patch.from, patch.to);
            assert.notEqual(sha(contents), before, 'Copied fault must change actual source');
            faults.push({ id: patch.id, file: relative, before, after: sha(contents), targetCount: 1 });
          }
          loaded.push({ file: relative, rawSha256: sha(raw), compiledSha256: sha(contents), original });
          return { contents, loader: relative.endsWith('.json') ? 'json' : relative.endsWith('.tsx') ? 'tsx' : 'ts' };
        });
      } }],
    });
    assert.equal(faults.length, patches.length, 'Every fault reaches its compiled product source');
    assert.deepEqual(deckFair.map(row => row.addition), browser ? [] : DECK_FAIR_ADDITIONS, 'Round 1327 came out of every node bundle of the tree once, in order');
    if (!browser) assert.equal(worldTruthReceiptProblem(worldTruth), '', 'Round 1329 came out of every node bundle of the tree once, in order');
    if (!browser) assert.equal(soccerDeckReceiptProblem(soccerDeck), '', 'Round 1334 came out of every node bundle of the tree once, in order');
    return { value: browser ? result.outputFiles[0].text : createRequire(path.join(ROOT, 'package.json'))(file), loaded, faults };
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
}
export function capturedPlayers() {
  return JSON.parse(fs.readFileSync('scripts/data/careerLeagueWorldSaves1100.json', 'utf8')).saves.filter(row => row.kind === 'player');
}
export function heldVeteran(bundle, id = 'ere', extra = {}) {
  const captured = capturedPlayers().find(row => row.id === id);
  assert(captured, 'Existing complete captured player save');
  const state = bundle.engine.repairCareer(copy(captured.state));
  Object.assign(state, { phase: 'playing', age: 31, retired: false, pendingSummary: null, pendingBallonDor: null,
    pendingTournament: null, pendingWorldCup: null, pendingRivalryEvent: null, pendingRehab: null,
    pendingNews: [], pendingEvents: [], transferSituation: null, pendingOffers: [], pendingLoanOffers: null,
    seasonMoments: null, matchFixBanned: 0, prisonSeasons: 0, corruptionHeat: 0, dirtyMoney: 0, loan: null, contractYearsLeft: 3,
    overall: 82, peakOverall: 90, morale: 80, socialMediaActionUsedThisSeason: true, ...extra });
  for (const key of ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes']) state[key] = state.overall;
  state.seasons = state.seasons.map((row, index) => index === state.seasons.length - 1 ? { ...row, age: state.age } : row);
  return state;
}
export function diffs(expected, actual, at = '$') {
  if (JSON.stringify(expected) === JSON.stringify(actual)) return [];
  if (!expected || !actual || typeof expected !== 'object' || typeof actual !== 'object') return [{ path: at, expected, actual }];
  return [...new Set([...Object.keys(expected), ...Object.keys(actual)])].flatMap(key => diffs(expected[key], actual[key], at + '.' + key));
}

export function action(bundle, id, input, argument) {
  const { engine: E, farewell: F, reveal: R, moments: M } = bundle;
  if (id === 'load') { const next = E.repairCareer(copy(input)); M?.settleLoadedMoments(next); return next; }
  if (id === 'read') return { plan: F.readSoccerFarewell(input), eligibility: F.farewellEligibility(input), complete: F.farewellSeasonComplete(input) };
  if (id === 'announce') return E.announceFarewellSeason(input, E.FALLBACK_CLUBS);
  if (id === 'next') return E.advanceProSeason(input, E.FALLBACK_CLUBS);
  if (id === 'suggestion') return E.declineRetirementSuggestion(input, E.FALLBACK_CLUBS);
  if (id === 'reveal') return R.revealBallonDorResult(input);
  if (id === 'speech') return E.giveBdorSpeech(input, argument);
  if (id === 'world-speech') return E.giveWorldCupSpeech(input, argument);
  if (id === 'summary') return E.dismissSummary(input, E.FALLBACK_CLUBS);
  if (id === 'newspaper') return E.dismissNewspaper(input);
  if (id === 'ballon_dor') return E.dismissBallonDor(input, E.FALLBACK_CLUBS);
  if (id === 'international_debut') return E.dismissDebut(input, E.FALLBACK_CLUBS);
  if (id === 'world_cup') return E.dismissWorldCup(input, E.FALLBACK_CLUBS);
  if (id === 'rivalry_event') return E.dismissRivalryEvent(input, E.FALLBACK_CLUBS);
  if (id === 'rehab_choice') return E.applyRehabChoice(input, argument ?? 1);
  if (id === 'retire') return E.manualRetire(input);
  if (id === 'post-retirement') return E.choosePostRetirement(input, argument ?? 'retire', E.FALLBACK_CLUBS);
  throw new Error('Unsupported actual farewell action ' + id);
}
export function drainFarewell(bundle, input, seed = 501) {
  const trace = [];
  let state = copy(input);
  for (let step = 0; step < 10 && !state.retired; step++) {
    const phase = state.phase;
    assert(['season_summary', 'newspaper', 'ballon_dor', 'international_debut', 'world_cup', 'rivalry_event', 'rehab_choice'].includes(phase), 'Farewell stops before another gameplay window: ' + phase);
    const before = copy(state);
    const next = seeded(seed + step, () => action(bundle, phase === 'season_summary' ? 'summary' : phase, copy(state)));
    trace.push({ phase, before, after: next.value, draws: next.draws });
    state = next.value;
  }
  assert(state.retired, 'Actual farewell sequence reaches retirement');
  return { value: state, trace };
}
