/* Round 929: every Soccer Career season knows where the club finished.

   Before this round a playing season recorded only leagueTitle, a coin drawn
   by tier, so a player finished a season and never learned where his club
   ended up. And the elite title boost read one era blind list, so Man City
   and PSG won the league in about two seasons of three in a 1990s career
   while the era tier rules rated Man City tier 4 until 2008.

   This runs the real engine, bundled the way simCareerCleanSheets does it,
   over seeded careers, and measures:

   1. finish is 1 exactly when leagueTitle is true, every season, and a title
      season always carries a finish;
   2. a finish is never above the league size, never below 1, and a season
      in a league with a verified size always carries both fields;
   3. the tier ordering of mean finish holds over pooled seeds (elite, then
      tier 1, 2, 3, 4), each step of the ladder, not only its two ends;
   4. the current finish rule is observed across sixteen complete careers,
      with every state and draw compared. Named current rules also compare
      against the certified source. The unaltered historical harness checks
      its original sixteen digests and the independent pre-train replay;
   5. the elite boost is era aware: a season played at Man City in 1995 wins
      the title at its tier's rate, at Man City in 2020 at the elite rate, and
      Real Madrid in 1995 at the elite rate (forced seasons over many seeds).

   Bands, measured on 2026-10-03 over seed offsets 0, 1, 2 and 3 (756 careers,
   6048 seasons, 5040 in a verified league, about 870 titles each):
   - section 3, mean finish share by group: elite 0.089 to 0.107, tier 1 0.198
     to 0.221, tier 2 0.424 to 0.437, tier 3 0.663 to 0.673, tier 4 0.734 to
     0.780 (tier 4 is the forced Man City 1990s seasons; no natural career
     reaches a tier 4 club in a verified league). Smallest step seen per rung:
     0.091, 0.215, 0.229, 0.061. Required: 0.05, 0.1, 0.1, 0.03, about half.
   - section 5, title rate over 240 forced seasons: Man City 1992 2.1 to 5.8%,
     PSG 2002 6.7 to 8.3% (ceiling 30%), Man City 2022 57.9 to 67.9%, Real
     Madrid 1992 61.3 to 70.0% (floor 45%). The era blind rule gave Man City
     1992 the elite rate, about 65%.
   Sections 1, 2 and 4 are exact: zero natural violations and complete seeded parity.

   Negative controls (each asserts its anchor exists exactly once first):
   SIM_LEAGUE_FINISH_CONTROL=notitle   the title rule leaves the module: a
     title season is drawn a finish like any other. Section 1 must go red.
   SIM_LEAGUE_FINISH_CONTROL=eliteblind the engine reads the era blind list
     again. Sections 3 and 5 must go red: 5 on the title rate, and 3 because
     the 1990s Man City rows, tier 4 by the era tables, now finish 2nd to 4th
     (measured tier 4 share 0.070 under the control).
   SIM_LEAGUE_FINISH_CONTROL=stream    the module makes one Math.random call
     per season. Section 4 must go red: the digest sees a moved stream.
   Exit 1 when a control did its job, 2 when it proved nothing or its name is
   not one this harness knows.

   --verify-historical-pin checks the certified refs without running careers.
   --record prints diagnostic current digests, without replacing a recording.

   Run: node scripts/simCareerLeagueFinish.mjs [careersPerTier] */
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import {
  compareLeagueFinishRules, observeLeagueFinish, runCertifiedLeagueFinish,
  verifyLeagueFinishPins, withCertifiedLeagueFinish,
} from './lib/careerLeagueFinishProof.mjs';
import crypto from 'node:crypto';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTROL = process.env.SIM_LEAGUE_FINISH_CONTROL || '';
/* Release AQ: notitle reddens section 4 beside section 1 now, and has to.
   Until the Soccer Career train the finish was a label and nothing read it
   back. From 2026-27 it is the place that sends his club down or brings it
   up (Round 1175), so a champion recorded somewhere else than first plays a
   different career from there on and the digests move with him. Measured
   when the release brought the controls back to life: sections 1 and 4. */
const CONTROLS = { notitle: [1, 4], eliteblind: [3, 5], stream: [4] };
if (CONTROL && !CONTROLS[CONTROL]) { console.error('unknown control ' + CONTROL + ' (known: ' + Object.keys(CONTROLS).join(', ') + ')'); process.exit(2); }
const RECORD = process.argv.includes('--record');
const ATTRIBUTION = process.env.SIM_LEAGUE_FINISH_ATTRIBUTION || '';
const PIN_ONLY = process.argv.includes('--verify-historical-pin');
const PIN_CONTROL = process.env.SIM_LEAGUE_FINISH_PIN_CONTROL || '';
assert(!PIN_ONLY || (!CONTROL && !RECORD), 'Verify the certified pins independently of a replay or diagnostic recording');
if (ATTRIBUTION && (ATTRIBUTION !== 'train1178' || CONTROL || RECORD || PIN_ONLY)) {
  console.error('SIM_LEAGUE_FINISH_ATTRIBUTION knows train1178 alone'); process.exit(2);
}
assert(!PIN_CONTROL || (PIN_ONLY && PIN_CONTROL === 'wrong-commit'), 'The wrong-commit control requires --verify-historical-pin');
const pins = RECORD ? null : verifyLeagueFinishPins(ROOT, PIN_CONTROL === 'wrong-commit');
if (PIN_ONLY) {
  console.log(`PASS certified league-finish pins ${pins.attribution.head} and ${pins.original.head}; life chain ${pins.lifeChain.head}.`);
  process.exit(0);
}

const ARTIFACTS = path.resolve(ROOT, process.env.SIM_LEAGUE_FINISH_ARTIFACTS || '.tmp-fx/career-league-finish', CONTROL || 'healthy');
if (ATTRIBUTION) {
  const result = await withCertifiedLeagueFinish(ROOT, work => runCertifiedLeagueFinish(ROOT, work, ARTIFACTS, '', []));
  console.log(`ATTRIBUTION train1178: ${result.originalMatches} independent original digests and ${result.drawPairs} complete draw vectors match the certified train-out replay.`);
  process.exit(0);
}

const TMP = fs.realpathSync(os.tmpdir());
const WORK = fs.mkdtempSync(path.join(TMP, 'sc-leaguefinish-'));
assert.equal(path.dirname(fs.realpathSync(WORK)), TMP);
const lib = `${ROOT}/src/lib/`.replaceAll('\\', '/');
const sourceFiles = ['src/lib/soccerCareerEngine.ts', 'src/lib/soccerCareerLeague.ts', 'src/lib/careerEras.ts',
  'src/lib/soccerCareerLeagueWorld.ts', 'src/lib/soccerCareerSelection.ts', 'src/lib/soccerCareerPreparation.ts',
  'src/lib/soccerCareerMentor.ts', 'scripts/lib/careerLeagueFinishProof.mjs', 'scripts/simCareerLeagueFinish.mjs'];
const sourceHashes = () => Object.fromEntries(sourceFiles.map(file => [file,
  crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex')]));
const proof = { control: CONTROL, sourceBefore: sourceHashes(), sourceAfter: null, sourceHeld: false, pins, careers: [] };

/* A control edits a COPY. The copies live outside src/lib, so their relative
   imports are pointed back at the real files, except the engine's import of
   the league module when the league module is the copy being mutated. */
function mutate(file, anchor, replacement) {
  const src = fs.readFileSync(`${ROOT}/src/lib/${file}`, 'utf8');
  const n = src.split(anchor).length - 1;
  if (n !== 1) { console.error(`control ${CONTROL}: the anchor appears ${n} times in ${file}, refusing to run a dead control`); process.exit(2); }
  return src.replace(anchor, replacement);
}
/* Release AQ: every relative import is pointed back, not only a sibling's.
   The engine has imported ./season/momentsSave since Round 1047 and the
   league module ../data files since Round 1100, and a copy outside src/lib
   could resolve neither, so all three controls died in the bundler
   ("Could not resolve") instead of turning their section red. Found when
   the release ran them; they fire again. */
const backToSrc = rel => path.posix.join(lib, rel);
const relocate = (src, keep = '') => src
  .replace(/from (['"])(\.\.?\/[A-Za-z0-9_./-]+)\1/g, (m, q, rel) => rel === `./${keep}` ? m : `from ${q}${backToSrc(rel)}${q}`)
  .replace(/import\((['"])(\.\.?\/[A-Za-z0-9_./-]+)\1\)/g, (m, q, rel) => rel === `./${keep}` ? m : `import(${q}${backToSrc(rel)}${q})`);
let enginePath = `${ROOT}/src/lib/soccerCareerEngine.ts`;
if (CONTROL === 'notitle') {
  const league = mutate('soccerCareerLeague.ts', 'if (input.leagueTitle) return { leagueFinish: 1', 'if (false) return { leagueFinish: 1');
  fs.writeFileSync(path.join(WORK, 'soccerCareerLeague.ts'), relocate(league));
  enginePath = path.join(WORK, 'soccerCareerEngine.ts');
  fs.writeFileSync(enginePath, relocate(fs.readFileSync(`${ROOT}/src/lib/soccerCareerEngine.ts`, 'utf8'), 'soccerCareerLeague'));
} else if (CONTROL === 'stream') {
  const league = mutate('soccerCareerLeague.ts', 'const rng = forkRng(input.seedKey);', 'const rng = forkRng(input.seedKey); Math.random();');
  fs.writeFileSync(path.join(WORK, 'soccerCareerLeague.ts'), relocate(league));
  enginePath = path.join(WORK, 'soccerCareerEngine.ts');
  fs.writeFileSync(enginePath, relocate(fs.readFileSync(`${ROOT}/src/lib/soccerCareerEngine.ts`, 'utf8'), 'soccerCareerLeague'));
} else if (CONTROL === 'eliteblind') {
  const engine = mutate('soccerCareerEngine.ts', 'const isElite = eliteInYear(ELITE_CLUBS, state.currentClub, seasonYear);', 'const isElite = ELITE_CLUBS.includes(state.currentClub);');
  enginePath = path.join(WORK, 'soccerCareerEngine.ts');
  fs.writeFileSync(enginePath, relocate(engine));
}

/* The absolute entry keeps the same product engine and imports as the site. */
async function bundleCurrent(label, engineFile, observedFile) {
  const entry = path.join(WORK, `${label}-entry.mjs`), out = path.join(WORK, `${label}-bundle.mjs`);
  fs.writeFileSync(entry, `
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
export const engine = await import(${JSON.stringify(engineFile.replaceAll('\\', '/'))});
export const league = await import('${lib}soccerCareerLeague.ts');
export const eras = await import('${lib}careerEras.ts');
export const world = await import('${lib}soccerCareerLeagueWorld.ts');
${observedFile ? `export const observed = await import(${JSON.stringify(observedFile.replaceAll('\\', '/'))});` : ''}
`);
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
    alias: { '@': './src' }, absWorkingDir: ROOT, plugins: observedFile ? [observeLeagueFinish(observedFile)] : [] });
  return import(pathToFileURL(out).href);
}

const { engine, league, eras, world } = await bundleCurrent('current', enginePath);
const NEED = ['initCareer', 'advanceYouthYear', 'acceptOffer', 'advanceProSeason', 'dismissSummary', 'dismissNewspaper', 'dismissDebut', 'dismissWorldCup', 'dismissRivalryEvent', 'dismissBallonDor', 'applyEventChoice', 'dismissMoralDilemma', 'dismissSocialMediaPhase', 'dismissAppealResult', 'applyBdorSpeech', 'applyWorldCupSpeech', 'acceptRetirementSuggestion', 'stayAtClub', 'applyRehabChoice', 'FALLBACK_CLUBS'];
for (const k of NEED) if (!engine[k]) { console.error('engine export missing: ' + k + ', so nothing below measures anything'); process.exit(1); }
const clubs = engine.FALLBACK_CLUBS;

/* Deterministic: a seeded generator stands in for Math.random for the length
   of each career, so every red here reproduces. */
function seeded(seed) { let x = (seed * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
const stats = v => ({ pace: v, shooting: v, passing: v, dribbling: v, defending: v, physical: v, reflexes: v });
const POSITIONS = ['ST', 'CM', 'CB', 'GK', 'LW', 'CAM', 'RB', 'CDM'];

/* simCareerCleanSheets' full phase switch: every pause the engine can raise
   between seasons is answered, an unknown one is nudged once. */
function step(s, e = engine) {
  switch (s.phase) {
    case 'youth': return e.advanceYouthYear(s, clubs);
    case 'contract_offer': { const offers = s.pendingOffers || []; return offers.length ? e.acceptOffer(s, offers[0]) : { ...s, phase: 'playing' }; }
    case 'playing': return e.advanceProSeason(s, clubs);
    case 'newspaper': return e.dismissNewspaper(s);
    case 'season_summary': return e.dismissSummary(s, clubs);
    case 'international_debut': return e.dismissDebut(s, clubs);
    case 'world_cup': return e.dismissWorldCup(s, clubs);
    case 'rehab_choice': return e.applyRehabChoice(s, 1);
    case 'rivalry_event': return e.dismissRivalryEvent(s, clubs);
    case 'ballon_dor': return e.dismissBallonDor(s, clubs);
    case 'bdor_speech': return e.applyBdorSpeech(s, 0);
    case 'wc_speech': return e.applyWorldCupSpeech(s, 0);
    case 'moral_dilemma': return e.dismissMoralDilemma(s, clubs);
    case 'social_media_action': return e.dismissSocialMediaPhase(s, clubs);
    case 'red_card_appeal_result': return e.dismissAppealResult(s, clubs);
    case 'retirement_suggestion': return e.acceptRetirementSuggestion(s);
    case 'retirement_ceremony': case 'retired': return { ...s, retired: true };
    case 'random_events': {
      const ev = (s.pendingEvents || [])[0];
      if (!ev || !ev.choices || !ev.choices.length) return { ...s, phase: 'playing', pendingEvents: [] };
      return e.applyEventChoice(s, ev.choices.length - 1, clubs);
    }
    case 'contract_expiring': case 'transfer_window': return e.stayAtClub(s);
    default: { const n = e.advanceProSeason(s, clubs); return n.phase === s.phase ? { ...n, retired: true } : n; }
  }
}

function runCareer(seed, { era = '2020-24', startYear = 2020, proSeasons = 10, ovr = 64, nation = 'England', until = null, engineModule = engine, draws = null } = {}) {
  const realRandom = Math.random, random = seeded(seed * 7919 + 13);
  Math.random = draws ? () => { const value = random(); draws.push(value); return value; } : random;
  try {
    const position = POSITIONS[seed % POSITIONS.length];
    let s = engineModule.initCareer(`Sim ${seed}`, nation, position, era, stats(ovr), ovr, startYear, clubs, null, 82);
    let guard = 0;
    const played = () => (s.seasons || []).filter(r => r.type === 'playing').length;
    while (!s.retired && guard++ < 500 && played() < proSeasons) {
      if (until && until(s)) return s;
      s = step(s, engineModule);
    }
    return s;
  } finally {
    Math.random = realRandom;
  }
}

/* The digest drops the two new fields and nothing else. Everything the engine
   writes into the state goes in, so a moved Math.random stream anywhere in a
   season shows up as a changed hash. */
const NEW_FIELDS = ['leagueFinish', 'leagueSize'];
/* Round 974 (the Soccer Career career story) landed beside this round and adds
   one saved field, the top level story list: each season's year, age, club and
   log lines, copied out of state the digest already hashes. It draws nothing
   from Math.random. Measured on the Release AA merge (2026-10-03): over all 16
   digest seeds the engine makes the same number of Math.random calls at every
   one of the 85 to 104 steps as the Round 929 tree, and once story is out the
   two states are equal leaf for leaf. So it leaves the digest by name, and
   nothing else does; the stream control below still turns section 4 red.
   Only the top level key goes: a random event card on main already carries
   its own story id (pendingEvents[n].story, "podcastLaunch"), and that one
   stays in the hash. */
const LATER_FIELDS = ['story'];
/* Round 1011 (every season's rating in the history) adds one key to each
   played season row, ovr, the overall the season was played at. It is copied
   from state.overall when the row is built and draws nothing from
   Math.random. Measured on 2026-10-05 by scripts/simCareerSeasonRatings.mjs
   section 3: over 16 seeds the engine with the key and a copy without it make
   the same number of Math.random calls at every step, and once ovr is out of
   the season rows the two states are equal leaf for leaf. So it leaves the
   digest on season shaped objects only (they carry both rating and
   leagueTitle, which also covers pendingSummary); an ovr anywhere else stays
   in the hash. The stream control below still turns section 4 red.
   Round 1041 (the domestic cup run) adds one more season row key, cupRun,
   drawn from its own keyed generator after the season: scripts/
   simCareerDomesticCup.mjs section 1 measures the same Math.random calls in
   every one of 2400 forced seasons with the run drawn and with no run, and
   every row field but cupRun equal. It leaves the digest the same way. */
const SEASON_ROW_FIELDS = ['ovr', 'cupRun'];
const isSeasonRow = o => o && typeof o === 'object' && 'rating' in o && 'leagueTitle' in o;
function digest(state) {
  const json = JSON.stringify(state, function (k, v) { return NEW_FIELDS.includes(k) || (this === state && LATER_FIELDS.includes(k)) || (SEASON_ROW_FIELDS.includes(k) && isSeasonRow(this)) ? undefined : v; });
  return crypto.createHash('sha256').update(json).digest('hex').slice(0, 16);
}
const DIGEST_SEEDS = 16;
/* These diagnostic hashes are never substituted for the certified recording. */
if (RECORD) {
  const out = [];
  for (let i = 1; i <= DIGEST_SEEDS; i++) out.push(digest(runCareer(i)));
  console.log(JSON.stringify(out));
  fs.rmSync(WORK, { recursive: true, force: true });
  process.exit(0);
}

let failures = 0;
const red = new Set();
let section = 0;
const fail = m => { failures += 1; red.add(section); console.error('  FAIL: ' + m); };
const ELITE = ['Bayern Munich', 'PSG', 'Man City', 'Real Madrid', 'Barcelona', 'Liverpool'];

/* The pool: every era start, six nations whose academies feed the five
   verified leagues and beyond, three starting levels so every tier is
   reached. */
const PER = Number(process.argv[2] || 6);
/* A second argument shifts every seed, so the bands can be measured over several draws. */
const OFFSET = Number(process.argv[3] || 0);
const STARTS = [[1990, '1990-94'], [1995, '1995-99'], [2000, '2000-04'], [2005, '2005-09'], [2010, '2010-14'], [2015, '2015-19'], [2020, '2020-24']];
const NATIONS = ['England', 'Spain', 'Germany', 'Italy', 'France', 'Netherlands'];
const OVRS = [56, 64, 72];
const seasons = [];
let careers = 0;
for (const [startYear, era] of STARTS) for (const nation of NATIONS) for (const ovr of OVRS) for (let i = 0; i < PER; i++) {
  const seed = startYear * 1000 + NATIONS.indexOf(nation) * 100 + ovr + i * 7 + OFFSET * 1000003;
  const s = runCareer(seed, { era, startYear, proSeasons: 8, ovr, nation });
  careers += 1;
  for (const r of s.seasons || []) if (r.type === 'playing') seasons.push(r);
}
const leagueOf = name => (clubs.find(c => c.name === name) || {}).league || '';
/* Round 1037: a season is played in the league the club was really in that
   year (the league ledgers before 2026-27), not today's label */
const seasonLeague = r => league.leagueKeyInYear({ name: r.club, league: leagueOf(r.club) }, r.year) ?? '';
/* Release AQ (Round 1175, the league world): from 2026-27 a season in one of
   the five two division models is played in the division the CAREER has the
   club in, and the row saves that field (leagueWorld.members). A club that
   went down from the Premier League plays a 24 club Championship season, so
   its verified size is the saved field's and not its static label's: read
   against the label, section 2 called 6 right sizes wrong. A row whose
   saved field does not read (readLeagueWorldSeason refuses a size that
   disagrees with its own field) falls back to the label and still fails. */
const seasonSize = r => world.readLeagueWorldSeason(r)?.members.length ?? league.leagueSizeFor(seasonLeague(r), r.year);
const sized = seasons.filter(r => seasonSize(r));
console.log(`pool: ${careers} careers, ${seasons.length} playing seasons, ${sized.length} in a league with a verified size, ${seasons.filter(r => r.leagueTitle).length} titles`);
if (seasons.length < careers * 4) { section = 1; fail(`only ${seasons.length} playing seasons over ${careers} careers, the walk is not reaching the season loop`); }

/* Forced seasons: a career walked to its first pro season, then put at one
   club, era correct tier and league, for one season, over many seeds. They
   feed section 5, and the Man City 1990s rows give section 3 its tier 4 step,
   which no natural career reaches in a verified league. */
const FORCED = 240;
function forcedSeasons(club, startYear, era) {
  let titles = 0, n = 0, year = null;
  const rows = [];
  for (let i = 1; i <= FORCED; i++) {
    const seed = 50000 + startYear * 7 + i + OFFSET * 1000003;
    let s = runCareer(seed, { era, startYear, until: x => x.phase === 'playing' && !(x.seasons || []).some(r => r.type === 'playing') });
    if (s.phase !== 'playing') continue;
    const next = (s.seasons[s.seasons.length - 1]?.year ?? startYear) + 1;
    const adj = eras.adjustClubsForYear(clubs, next).find(c => c.name === club);
    s = { ...s, currentClub: club, currentClubTier: adj.tier, currentLeague: adj.league, currentClubCountry: adj.country };
    const realRandom = Math.random;
    Math.random = seeded(seed * 31 + 7);
    try { s = engine.advanceProSeason(s, clubs); } finally { Math.random = realRandom; }
    const row = (s.seasons || []).filter(r => r.type === 'playing').pop();
    if (!row || row.club !== club) continue;
    n += 1; year = row.year; rows.push(row); if (row.leagueTitle) titles += 1;
  }
  return { rate: n ? titles / n : 0, n, year, rows };
}
const CASES = [
  ['Man City', 1990, '1990-94', 'tier'], ['Man City', 2020, '2020-24', 'elite'],
  ['Real Madrid', 1990, '1990-94', 'elite'], ['PSG', 2000, '2000-04', 'tier'],
];
const FORCED_RESULTS = {};
for (const [club, startYear, era, want] of CASES) FORCED_RESULTS[club + want] = forcedSeasons(club, startYear, era);

section = 1;
console.log('1) finish is 1 exactly when leagueTitle is true');
{
  let bad = 0, titled = 0, titledNoFinish = 0, firstsNoTitle = 0;
  for (const r of seasons) {
    if (r.leagueTitle) { titled += 1; if (r.leagueFinish !== 1) { titledNoFinish += 1; bad += 1; } }
    else if (r.leagueFinish === 1) { firstsNoTitle += 1; bad += 1; }
  }
  console.log(`   ${titled} title seasons, ${titledNoFinish} of them without a 1st; ${firstsNoTitle} seasons 1st without the title`);
  if (titled < 20) fail(`only ${titled} title seasons in the pool, too few to say anything`);
  if (bad) fail(`${bad} seasons break the rule`);
}

section = 2;
console.log('2) never above the league size, never below 1, and a verified league always carries both');
{
  let over = 0, under = 0, missing = 0, wrongSize = 0, unsizedClaim = 0, cutShort = 0;
  for (const r of seasons) {
    const size = seasonSize(r);
    if (r.leagueFinish !== undefined && r.leagueFinish < 1) under += 1;
    if (r.leagueSize !== undefined && r.leagueFinish > r.leagueSize) over += 1;
    /* A severe injury stops the season at the rehab choice and drops the
       title roll (Round 850); the finish goes with it, by design. */
    if (size && r.leagueFinish === undefined && r.injurySevere && !r.leagueTitle) { cutShort += 1; continue; }
    if (size && (r.leagueFinish === undefined || r.leagueSize !== size)) { if (r.leagueFinish === undefined) missing += 1; else wrongSize += 1; }
    if (!size && r.leagueSize !== undefined) unsizedClaim += 1;
    if (!size && r.leagueFinish !== undefined && r.leagueFinish !== 1) unsizedClaim += 1;
  }
  console.log(`   over ${over}, under ${under}, verified without a finish ${missing}, wrong size ${wrongSize}, a claim in an unverified league ${unsizedClaim}; ${cutShort} seasons cut short by a severe injury carry none, by design`);
  if (sized.length < seasons.length * 0.3) fail(`only ${sized.length} of ${seasons.length} seasons in a verified league, the pool is not testing the sizes`);
  if (over + under + missing + wrongSize + unsizedClaim) fail('a finish sits outside its table, or a size is claimed where none is verified');
}

section = 3;
console.log('3) the tier ladder of mean finish, as a share of the table, every step');
const STEP_MIN = [0.05, 0.1, 0.1, 0.03];
const groupOf = r =>(league.eliteInYear(ELITE, r.club, r.year) ? 'elite' : `tier ${Math.min(4, r.clubTier)}`);
const LADDER = ['elite', 'tier 1', 'tier 2', 'tier 3', 'tier 4'];
const groups = Object.fromEntries(LADDER.map(g => [g, []]));
const forcedLow = FORCED_RESULTS['Man Citytier'].rows;
for (const r of [...sized, ...forcedLow]) if (r.leagueFinish !== undefined && r.leagueSize) groups[groupOf(r)].push(r.leagueFinish / r.leagueSize);
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const means = LADDER.map(g => mean(groups[g]));
console.log('   ' + LADDER.map((g, i) => `${g}: ${means[i].toFixed(3)} over ${groups[g].length}`).join(', '));
for (let i = 1; i < LADDER.length; i++) {
  const [a, b] = [LADDER[i - 1], LADDER[i]];
  if (groups[a].length < 15 || groups[b].length < 15) { fail(`${a} (${groups[a].length}) or ${b} (${groups[b].length}) has fewer than 15 seasons, the step cannot be read`); continue; }
  if (!(means[i] - means[i - 1] >= STEP_MIN[i - 1])) fail(`${b} mean share ${means[i].toFixed(3)} is not at least ${STEP_MIN[i - 1]} below ${a} ${means[i - 1].toFixed(3)}`);
}

section = 4;
console.log('4) current league-finish state, draw stream and immutable historical attribution');
try {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const write = (name, value) => fs.writeFileSync(path.join(ARTIFACTS, name), JSON.stringify(value, null, 2));
  const altersFinish = CONTROL === 'stream' || CONTROL === 'notitle';
  const reference = altersFinish ? (await bundleCurrent('healthy-reference', `${lib}soccerCareerEngine.ts`)).engine : engine;
  const observedFile = altersFinish ? path.join(WORK, 'soccerCareerLeague.ts') : `${lib}soccerCareerLeague.ts`;
  const arm = await bundleCurrent('observed', enginePath, observedFile);
  let stateMatches = 0, drawMatches = 0, withFinish = 0, totalSeasons = 0;
  for (let seed = 1; seed <= DIGEST_SEEDS; seed++) {
    const draws = [], observedDraws = [];
    const checkedBefore = arm.observed.inspected, ambientBefore = arm.observed.ambientDraws;
    const state = runCareer(seed, { engineModule: reference, draws });
    const observed = runCareer(seed, { engineModule: arm.engine, draws: observedDraws });
    const stateEqual = JSON.stringify(state) === JSON.stringify(observed);
    const drawEqual = JSON.stringify(draws) === JSON.stringify(observedDraws);
    const inspected = arm.observed.inspected - checkedBefore;
    stateMatches += Number(stateEqual);
    drawMatches += Number(drawEqual);
    if (!inspected) fail(`Career ${seed} did not exercise the real league-finish rule`);
    for (const row of state.seasons) if (row.type === 'playing') {
      totalSeasons++;
      if (row.leagueFinish !== undefined) withFinish++;
    }
    write(`${seed}-current-state.json`, state); write(`${seed}-current-draws.json`, draws);
    write(`${seed}-observed-state.json`, observed); write(`${seed}-observed-draws.json`, observedDraws);
    proof.careers.push({ seed, stateEqual, drawEqual, inspected, ambientDraws: arm.observed.ambientDraws - ambientBefore,
      currentDraws: draws.length, observedDraws: observedDraws.length });
  }
  const observations = { stateMatches, drawMatches, inspected: arm.observed.inspected, ambientDraws: arm.observed.ambientDraws, withFinish, totalSeasons };
  proof.current = observations;
  console.log(`   current: ${stateMatches}/${DIGEST_SEEDS} complete states and ${drawMatches}/${DIGEST_SEEDS} complete draw vectors match; ${observations.inspected} real calls used ${observations.ambientDraws} ambient draws; ${withFinish}/${totalSeasons} playing seasons carry a finish`);
  if (stateMatches !== DIGEST_SEEDS) fail(`${DIGEST_SEEDS - stateMatches} current whole career states changed`);
  if (drawMatches !== DIGEST_SEEDS) fail(`${DIGEST_SEEDS - drawMatches} current complete draw vectors changed`);
  if (observations.ambientDraws) fail(`The current league-finish rule used ${observations.ambientDraws} ambient draws`);
  if (!withFinish) fail('No current playing season carries a finish');

  await withCertifiedLeagueFinish(ROOT, async work => {
    const rules = await compareLeagueFinishRules(work, arm.observed);
    proof.sharedRules = rules;
    const changed = rules.differences.reduce((sum, row) => sum + row.changed, 0);
    console.log(`   shared rules: ${rules.compared - changed}/${rules.compared} named cases match the certified rule, ${rules.ambientDraws} ambient draws; the current Ligue 2 field has ${rules.expanded.current.leagueSize} clubs`);
    if (changed) fail(`${changed} shared finish rules changed across ${rules.differences.map(row => row.club).join(', ')}`);
    if (rules.ambientDraws) fail(`The named finish cases used ${rules.ambientDraws} ambient draws`);
    if (Object.keys(rules.expanded.past).length || rules.expanded.current.leagueSize !== 18 || rules.expanded.current.leagueFinish <= 1) {
      fail('The deliberate current Ligue 2 coverage change was not exercised');
    }
    if (CONTROL === 'stream') {
      assert(observations.ambientDraws > 0 && rules.ambientDraws > 0 && stateMatches < DIGEST_SEEDS && drawMatches < DIGEST_SEEDS,
        'The stream control must alter actual current career states and vectors as well as direct rule draws');
    }
    if (CONTROL === 'notitle') assert(changed > 0 && stateMatches < DIGEST_SEEDS, 'The title control must alter actual current careers and the shared title rule');
    console.log('   certified historical runner starts on its own Git tree');
    proof.historical = runCertifiedLeagueFinish(ROOT, work, ARTIFACTS, CONTROL, CONTROLS[CONTROL] ?? []);
    console.log(`   certified historical: ${proof.historical.attributedMatches}/16 main digests, ${proof.historical.originalMatches}/16 independent original digests, ${proof.historical.drawPairs}/16 original and train-out draw pairs`);
  });
} finally {
  fs.rmSync(WORK, { recursive: true, force: true });
}

section = 5;
console.log('5) the elite boost reads the era: forced first seasons over many seeds');
const ELITE_MIN = 0.45;
const TIER_MAX = 0.3;
for (const [club, , , want] of CASES) {
  const r = FORCED_RESULTS[club + want];
  console.log(`   ${club}, first pro season ${r.year}: title rate ${(r.rate * 100).toFixed(1)}% over ${r.n} seasons, expected the ${want} rate`);
  if (r.n < FORCED * 0.6) { fail(`${club}: only ${r.n} forced seasons landed, the setup is not reaching the season`); continue; }
  if (want === 'elite' && r.rate < ELITE_MIN) fail(`${club} ${r.year}: ${(r.rate * 100).toFixed(1)}% is under the elite floor ${ELITE_MIN * 100}%`);
  if (want === 'tier' && r.rate > TIER_MAX) fail(`${club} ${r.year}: ${(r.rate * 100).toFixed(1)}% is over the era tier ceiling ${TIER_MAX * 100}%, the era blind boost is back`);
}

proof.sourceAfter = sourceHashes();
proof.sourceHeld = JSON.stringify(proof.sourceBefore) === JSON.stringify(proof.sourceAfter);
assert(proof.sourceHeld, 'Current and attribution arms leave authored source bytes unchanged');
assert.equal(proof.careers.length, DIGEST_SEEDS, 'All sixteen current career comparisons are retained');
proof.red = [...red].sort();
fs.writeFileSync(path.join(ARTIFACTS, 'report.json'), JSON.stringify(proof, null, 2));
console.log('');
if (CONTROL) {
  const want = CONTROLS[CONTROL];
  const got = [...red].sort();
  const same = got.length === want.length && want.every(w => red.has(w));
  if (same) { console.log(`simCareerLeagueFinish: control ${CONTROL} turned section ${want.join(', ')} red and nothing else. The check works.`); process.exit(1); }
  console.log(`simCareerLeagueFinish: control ${CONTROL} should have reddened exactly section ${want.join(', ')}, got [${got.join(', ') || 'none'}]. The control proves nothing.`);
  process.exit(2);
}
if (failures) { console.error(`simCareerLeagueFinish: ${failures} failure(s) in section(s) ${[...red].sort().join(', ')}`); process.exit(1); }
console.log(`simCareerLeagueFinish: green. ${careers} careers, ${seasons.length} seasons, ${sized.length} in a verified league; finish and title agree, the ladder holds, the current stream and certified history hold, and the elite boost reads the era.`);
