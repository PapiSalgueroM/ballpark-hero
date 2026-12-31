// The three career checks compare entire states, including every random draw.
// Keep the unmodified 588ac11 comparison, then test the two additional records
// against that same game's own scores and selections. Never edit a saved result.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const engine = 'src/lib/soccerCareerEngine.ts';
const cup = 'src/lib/soccerCareerCup.ts';
const recorder = 'src/lib/soccerCareerCupMoments.ts';
const recorderBlob = '6cae6f94399effdfe5fc7830e19ce9d576faf505';
const integrated = process.env.SOCCER_SEASON_PROOF === 'integrated';
const before = process.env.SOCCER_PRE_RECORDS === '1';
if (process.env.SOCCER_PRE_RECORDS) assert(integrated && before);

export const seasonFolder = folder => before ? folder + '/before-records' : folder;

export function referenceSource(base, file) {
  // Only the shot recorder is new. Its keyed RNG dependency comes from the
  // old game, just like the draw, venue, scores, opponents and career engine.
  const object = integrated && !before && file === recorder ? recorderBlob : base + ':' + file;
  return execFileSync('git', ['show', object], { maxBuffer: 30 * 1024 * 1024 });
}

function once(source, from, to) {
  assert.equal(source.split(from).length, 2, 'One season source anchor: ' + from);
  return source.replace(from, to);
}

export function seasonRecords(file, source, original) {
  if (!integrated) return source;
  if (before) {
    if (original || file !== engine) return source;
    // Do not attach the two new optional records in the pre-recording pass.
    // The actual cup draw, squad selection and summer tournament still run.
    source = once(source, '    recordMoments: true,', '    recordMoments: false,');
    return once(source, 'if (draft.provisional && summer &&', 'if (false && draft.provisional && summer &&');
  }
  if (!original) return source;
  if (file === cup) {
    // Remember a level score before the original extra-time decision.
    source = once(source, 'const score = (won: boolean, legs: number, level: boolean)',
      'let extra = false;\n  const score = (won: boolean, legs: number, level: boolean)');
    const decision = 'if (hi === lo && (!level || rng() < EXTRA_TIME_SETTLES)) hi += 1;';
    source = once(source, decision, 'if (hi === lo && level && legs === 1) extra = true;\n    ' + decision);
    const result = 'return { ...(status.kind === "NAMED" ? { cup: status.name } : {}), stages: out, ...(final ? { final } : {}), ...(opening ? { opening } : {}) };';
    return "import { recordCupMoments } from './soccerCareerCupMoments';\n" +
      once(source, result, result.replace('return ', 'const run = ') + `
  if (input.includeOpening && input.recordMoments) {
    const moments = recordCupMoments(run, input.year, input.club, input.seedKey, extra);
    if (moments) run.moments = moments;
  }
  return run;`);
  }
  if (file !== engine) return source;
  source = once(source, '    includeOpening: true,', '    includeOpening: true, recordMoments: true,');
  // Reuse the original provisional selection, including a missed call-up.
  const missed = 'if (!squad.called) {\n    return { intApps: 0,';
  source = once(source, missed, missed.replace('intApps:', 'provisional: squad, intApps:'));
  source = once(source, 'return { intApps: apps, intGoals: goals,', 'return { provisional: squad, intApps: apps, intGoals: goals,');
  source = once(source, 'firstInternationalSeason, firstCallUp, cupReview };',
    'firstInternationalSeason, firstCallUp, cupReview, provisional: intSeason.provisional };');
  const summer = 'runTournamentSummer(s, season, thisYear, false, firstInternationalSeason);';
  return once(source, summer, summer + `
  const pending = s.pendingTournament;
  if (draft.provisional && pending && pending === s.lastTournament && pending.qualified && pending.squad
    && pending.year === thisYear && pending.nation === s.nationality && tournamentForYear(s.nationality, thisYear)) {
    s.pendingTournament = { ...pending, provisional: { v: 1, year: thisYear, nation: s.nationality,
      position: s.position, selection: draft.provisional } };
  }`);
}
