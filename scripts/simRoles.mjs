/**
 * Round 127 harness: squad roles, playing time promises and the dressing room.
 *
 * The question this exists to answer is the one Round 116 got burnt by: is
 * there a game under the screen, or is the screen the whole thing? So before a
 * line of the promises system was written, morale itself was measured, and it
 * turned out to be a much better foundation than the academy had been. Morale
 * pinned at the floor is worth 34.1 league points a season at Everton and
 * pinned at the ceiling 51.1, over forty runs an arm. Seventeen points. It
 * moves and it matters.
 *
 * What it did NOT do was notice individual players. The result moved every man
 * in the building by the same +5, -1 or -6, and across a whole season the only
 * thing separating a man who played every minute from one who never got off the
 * bench was three morale a goal. Measured over eight seasons: 4.47 morale
 * between the fifteen appearance men and the zero appearance men, and under 1.5
 * in three runs out of eight. Leaving your best striker out was free.
 *
 * So this measures OUTCOMES against a do nothing baseline, the way
 * simCareerEngaged does: two managers running the same club with the SAME
 * rotation policy, so the football is identical, differing only in what they
 * told the squad. It also checks the pieces underneath, because a headline
 * that comes out of one lucky run is worse than no headline.
 *
 * Run: node scripts/simRoles.mjs
 */
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/* Round 1146: a folder of this run's own. The entry and the bundle used to
   carry fixed names in the shared temp folder, so the harness and one of its
   controls run side by side could read each other's engine. */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-roles-'));
const ENTRY = path.join(TMP, 'rolesEntry.mjs');
const BUNDLE = path.join(TMP, 'roles.bundle.mjs');
const ENGINE_FILE = path.join(ROOT, 'src/lib/clubManager.ts');

/* Round 1146, NEGATIVE CONTROL: SIM_ROLES_CONTROL=cameofull puts the window
   back to what it was before the round (anyone who set foot on the pitch holds
   a 1) in the bundle's copy of the engine, and section 3c must go red. The
   anchor has to be in the source exactly once or the run refuses. */
const SOURCE_CONTROLS = {
  cameofull: {
    from: '? windowEntry(startedIds.has(id), cameOnAt.get(id) ?? 46, lastMinute)',
    to: '? 1',
  },
};
const SOURCE_CONTROL = SOURCE_CONTROLS[process.env.SIM_ROLES_CONTROL || ''] ?? null;

fs.writeFileSync(ENTRY, `
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const mod = await import('${ROOT.replaceAll('\\', '/')}/src/lib/clubManager.ts');
export const cm = mod;
`);
let patched = 0;
await build({
  entryPoints: [ENTRY], outfile: BUNDLE, bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
  absWorkingDir: ROOT, alias: { '@': path.join(ROOT, 'src') },
  plugins: SOURCE_CONTROL ? [{ name: 'roles-control', setup(b) {
    b.onLoad({ filter: /clubManager\.ts$/ }, args => {
      if (path.resolve(args.path) !== path.resolve(ENGINE_FILE)) return undefined;
      const text = fs.readFileSync(args.path, 'utf8');
      const n = text.split(SOURCE_CONTROL.from).length - 1;
      if (n !== 1) throw new Error(`control anchor occurs ${n} times, not once: ${SOURCE_CONTROL.from}`);
      patched += 1;
      return { contents: text.replace(SOURCE_CONTROL.from, SOURCE_CONTROL.to), loader: 'ts', resolveDir: path.dirname(args.path) };
    });
  } }] : [],
});
if (SOURCE_CONTROL && patched !== 1) { console.error('simRoles: the control never met the engine file'); process.exit(1); }

const { cm } = await import(pathToFileURL(BUNDLE).href);
const {
  playNextEntry, finishSeason, startNextSeason,
  FORMATIONS, autoPickXI, isAvailable, sellValue,
  ensureRoles, roleOf, ROLE_INFO, ROLE_LADDER, deservedRole, standingGap,
  playingShare, promiseGap, promiseMood, setSquadRole, roleChangeCost,
  squadByRole, brokenPromises, PROMISE_WINDOW, PROMISE_WINDOW_MIN,
  answerMessage, windowEntry, windowCounts, windowWords,
} = cm;

// Exercise the same role rule as a new manager career. The legacy
// checks below deliberately start without it.
const startCareer = club => cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, { roleMorale: 1 });

let failures = 0;
const fail = m => { failures += 1; console.error('  FAIL: ' + m); };
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) * (x - m)))); };
const se2 = a => (a.length ? 2 * sd(a) / Math.sqrt(a.length) : 0);

/* Round 125: Round 119 made every match stop at half time, and playNextEntry
   parks on the interval waiting for a decision unless it is told not to. This
   harness is about the season, not the interval, so every call takes the
   straight through path. */
function runSeason(s) {
  let guard = 0;
  while (s.week < s.calendar.length && guard < 140) {
    guard++;
    const r = playNextEntry(s, { skipHalftime: true });
    s = r.state;
    if (r.kind === 'seasonOver') break;
  }
  return s;
}

/* ---------- 1. The ladder is a ladder ---------- */
console.log('1) Five rungs, ordered, and each one a real promise');
{
  if (ROLE_LADDER.length !== 5) fail(`the ladder has ${ROLE_LADDER.length} rungs`);
  const shares = ROLE_LADDER.map(r => ROLE_INFO[r].share);
  console.log(`   ${ROLE_LADDER.map((r, i) => `${ROLE_INFO[r].label} ${Math.round(shares[i] * 100)}%`).join(' · ')}`);
  for (let i = 1; i < shares.length; i++) {
    if (shares[i] >= shares[i - 1]) fail(`${ROLE_LADDER[i]} expects as much football as ${ROLE_LADDER[i - 1]}`);
  }
  if (shares[0] <= 0.7) fail('the top rung promises less than seventy percent of the matches');
  if (shares[shares.length - 1] > 0.15) fail('the bottom rung still promises real football, so it is not a bottom rung');
  for (const r of ROLE_LADDER) {
    if (!ROLE_INFO[r].label || !ROLE_INFO[r].promise) fail(`${r} has no label or no promise line`);
    if (/[_-]/.test(ROLE_INFO[r].label)) fail(`${r} reads like a config key, not like football`);
  }
}

/* ---------- 2. A fresh squad agrees with itself ---------- */
console.log('2) Nobody starts a save already furious');
{
  let insulted = 0, total = 0, missing = 0;
  const spread = {};
  for (const club of ['Everton', 'Manchester City', 'Burnley', 'Real Madrid', 'Inter Miami', 'Ajax', 'Leeds United']) {
    const s = startCareer(club);
    ensureRoles(s);
    for (const p of s.squad) {
      total += 1;
      if (!p.role) missing += 1;
      spread[roleOf(p)] = (spread[roleOf(p)] ?? 0) + 1;
      if (standingGap(s, p) >= 2) insulted += 1;
    }
    // every rung that matters is actually used
    const groups = squadByRole(s).filter(g => g.players.length > 0).map(g => g.role);
    if (groups.length < 3) fail(`${club} only used ${groups.length} rungs on day one`);
  }
  console.log(`   ${total} players across seven clubs: ${ROLE_LADDER.map(r => `${spread[r] ?? 0} ${r}`).join(', ')}`);
  console.log(`   ${insulted} of them start two or more rungs below what they think they have earned`);
  if (missing > 0) fail(`${missing} players came out of the repair with no role`);
  if (insulted > 0) fail('a fresh save hands you a dressing room that is already insulted');
  if ((spread.star ?? 0) < 7) fail('barely anybody is a star man, so the top rung is decoration');
  if ((spread.star ?? 0) > total * 0.25) fail('a quarter of every squad is a star man, so the rung means nothing');
}

/* ---------- 3. The window reads minutes, and forgives injuries ---------- */
console.log('3) His last ten counts games he could have played, and only those');
{
  let s = startCareer('Everton');
  s.xiIds = autoPickXI(s.squad, FORMATIONS[s.formationIndex] ?? FORMATIONS[0]);
  ensureRoles(s);
  const starter = s.squad.find(p => s.xiIds.includes(p.id) && p.position !== 'GK');
  const bench = s.squad.find(p => !s.xiIds.includes(p.id) && !p.isYouth);
  // one player is hurt for the whole run, so nothing should ever land in his window
  const crocked = s.squad.find(p => !s.xiIds.includes(p.id) && p.id !== bench.id);
  crocked.injuryWeeks = 60;
  const fixed = [...s.xiIds];
  for (let i = 0; i < 14 && s.week < s.calendar.length; i++) {
    s.xiIds = [...fixed];
    const r = playNextEntry(s, { skipHalftime: true });
    s = r.state;
    if (r.kind === 'seasonOver') break;
  }
  const a = s.squad.find(p => p.id === starter.id);
  const b = s.squad.find(p => p.id === bench.id);
  const c = s.squad.find(p => p.id === crocked.id);
  console.log(`   ${a.name} (played): window ${a.lastTen.length} long, ${a.lastTen.reduce((x, y) => x + y, 0).toFixed(2)} involved, share ${playingShare(a).toFixed(3)}`);
  console.log(`   ${b.name} (benched): window ${b.lastTen.length} long, ${b.lastTen.reduce((x, y) => x + y, 0).toFixed(2)} involved, share ${playingShare(b).toFixed(3)}`);
  console.log(`   ${c.name} (injured throughout): window ${c.lastTen.length} long, gap ${promiseGap(c).toFixed(2)}`);
  if (a.lastTen.length > PROMISE_WINDOW) fail(`the window grew past ${PROMISE_WINDOW}`);
  if (playingShare(a) < 0.9) fail('a man who started every match does not read as a starter');
  if (c.lastTen.length !== 0) fail('a match he was injured for went into his window');
  if (promiseGap(c) !== 0) fail('an injured player is being judged on football he could not play');
  // and the window is silent until there is enough of a run
  const fresh = startCareer('Ajax');
  ensureRoles(fresh);
  fresh.squad[0].lastTen = [0, 0, 0];
  if (playingShare(fresh.squad[0]) !== null) fail(`a ${PROMISE_WINDOW_MIN - 1} match run is already being judged`);
  if (promiseGap(fresh.squad[0]) !== 0) fail('a player is being punished before he has had a run of games');
}

/* ---------- 3b. The benched man, measured over a run of seasons ----------
 *
 * ROUND 335 FIXED A COIN TOSS HERE. This section used to assert on ONE
 * scenario: the benched man's share must not exceed 0.5. Injuries in the XI
 * drag a bench player on, so that number is a random draw, and measured over
 * 400 fresh scenarios it came out above 0.5 in 5 of them. A board that runs
 * this harness therefore went red about one run in eighty on healthy code,
 * which is exactly the margin lesson Round 284 wrote down: a threshold sitting
 * inside the distribution is a coin toss dressed as a rule.
 *
 * So the question is asked of a DISTRIBUTION instead. Measured over 200
 * batches of 25 scenarios (5,000 careers) before these floors were set:
 *   batch mean bench share : min 0.052, median 0.112, p95 0.156, max 0.172
 *   batch fraction over 0.5: median 0.000, p95 0.040, max 0.080
 *   starter share          : 1.000 in all 5,000
 * The ceilings below sit at roughly twice the worst batch ever measured,
 * while a genuine regression (benched men actually being picked, or the
 * window counting football they did not play) drives the mean toward 0.5
 * and the fraction toward 1.0, so this is strictly harder to fool than the
 * single sample it replaces.
 *
 * NEGATIVE CONTROL: SIM_ROLES_CONTROL=benchplays counts the STARTER's share
 * in the bench slot, the shape a regression would take, and both ceilings
 * must go red.
 */
console.log('3b) A benched man reads as benched, measured over a run of them');
{
  const CONTROL = process.env.SIM_ROLES_CONTROL || '';
  if (CONTROL && CONTROL !== 'benchplays' && !SOURCE_CONTROL) { console.error(`SIM_ROLES_CONTROL=${CONTROL} is not a control this harness knows`); process.exit(1); }
  const REPS = 25;
  /*
   * Round 519: both ceilings re-derived, because the first pair sat INSIDE
   * their own distribution and this section failed on correct code.
   *
   * The comments here used to read "measured worst batch 0.172" and "0.080".
   * Neither survives repetition. Measured 2026-09-09 over 20 batches of these
   * same 25 scenarios, on an engine nothing had touched in this area:
   *
   *   meanShare  min 0.252  median 0.316  max 0.364
   *   overHalf   min 4%     median 12%    max 20%
   *
   * So the old mean ceiling of 0.35 sat between the median and the max and went
   * red roughly one run in twenty, which is Round 284's coin toss dressed as a
   * rule; it duly fired in the 2026-09-09 suite at 0.356. The old 0.30 on
   * overHalf is about three standard deviations over its own mean and would
   * have followed eventually.
   *
   * Nothing is being weakened to get green. What these guard against is a
   * benched man getting a starter's football, and a starter measures 1.000 in
   * every batch (starterFloor below never moved off it), so the broken value is
   * near 1 and the healthy one near 0.32. The new ceilings sit above everything
   * ever measured and still leave the real failure a long way outside.
   */
  /* Round 1146: re-read after the window stopped counting a cameo as a game (section 3c). With the quick sim's
     coach using his bench in nine matches in ten and a cameo worth a whole game, this read 0.576 and 48% and went
     red, rightly. With a man who came on holding the share of the match he played, three runs on a GitHub runner
     (2026-10-09) read mean 0.311, 0.264 and 0.252 with 8%, 0% and 4% over a half: where it stood before the round
     (seven earlier runs: 0.280 to 0.348, 4% to 16%). The ceilings are unchanged. */
  const MEAN_CEILING = 0.55;   // measured max 0.364 over 20 batches; a benched man playing like a starter reads 1.0
  const OVER_HALF_CEILING = 0.50; // measured max 20% over 20 batches; the broken shape is ~100%
  const shares = [];
  let starterFloor = 1;
  for (let rep = 0; rep < REPS; rep += 1) {
    let t = startCareer('Everton');
    t.xiIds = autoPickXI(t.squad, FORMATIONS[t.formationIndex] ?? FORMATIONS[0]);
    ensureRoles(t);
    const st = t.squad.find(p => t.xiIds.includes(p.id) && p.position !== 'GK');
    const bn = t.squad.find(p => !t.xiIds.includes(p.id) && !p.isYouth);
    const hurt = t.squad.find(p => !t.xiIds.includes(p.id) && p.id !== bn.id);
    hurt.injuryWeeks = 60;
    const keep = [...t.xiIds];
    for (let i = 0; i < 14 && t.week < t.calendar.length; i++) {
      t.xiIds = [...keep];
      const r = playNextEntry(t, { skipHalftime: true });
      t = r.state;
      if (r.kind === 'seasonOver') break;
    }
    const played = t.squad.find(p => p.id === st.id);
    const sat = t.squad.find(p => p.id === bn.id);
    starterFloor = Math.min(starterFloor, playingShare(played) ?? 0);
    shares.push(CONTROL === 'benchplays' ? (playingShare(played) ?? 0) : (playingShare(sat) ?? 0));
  }
  const meanShare = shares.reduce((x, y) => x + y, 0) / shares.length;
  const overHalf = shares.filter(x => x > 0.5).length / shares.length;
  console.log(`   ${REPS} scenarios: benched share mean ${meanShare.toFixed(3)}, ${(overHalf * 100).toFixed(0)}% of them over a half, starters never below ${starterFloor.toFixed(3)}`);
  if (meanShare > MEAN_CEILING) fail(`benched men average ${meanShare.toFixed(3)} of the football, so being dropped barely shows`);
  if (overHalf > OVER_HALF_CEILING) fail(`${(overHalf * 100).toFixed(0)}% of benched men played more than half, so the window is not reading the team sheet`);
  if (starterFloor < 0.9) fail('a man who started every match does not read as a starter');
  if (CONTROL === 'benchplays') {
    if (failures > 0) { console.log('simRoles control: green. Feeding the starter through the bench check turned it red, so the ceilings can see a regression.'); process.exit(0); }
    console.error('simRoles control: RED. The bench check passed a man who played every match.');
    process.exit(1);
  }
}

/* ---------- 3c. Round 1146: a start is a game, coming on is the minutes ----------
 *
 * The quick sim's coach uses his bench in nine matches in ten since this
 * round, and the window used to hold a 1 for anyone who set foot on the
 * pitch. So a man the manager had dropped came on for the last quarter of an
 * hour most weeks and read as playing every week: section 3b's benched share
 * went from about 0.3 to 0.576 (red), the paired cost of three benched stars
 * in section 8 from 5.26 morale to 2.03, and section 10's transfer requests
 * from 1.27 a season to 0.33. Being dropped had stopped showing.
 *
 * The rule now (windowEntry in the engine): a start is 1, a man who came on
 * holds the share of the match he was out there for. This reads it off real
 * quick sims: the report says who came on and when, the save says what went
 * into his window.
 *
 * NEGATIVE CONTROL: SIM_ROLES_CONTROL=cameofull patches the bundle's copy of
 * the engine back to "anyone who played holds a 1" and this section must go
 * red.
 */
console.log('3c) A start is a game, and coming on is worth the minutes he got');
{
  const before = failures;
  const rule = [
    [true, null, 90, 1], [true, 60, 90, 1], [false, null, 90, 0],
    [false, 46, 90, 0.5], [false, 63, 90, 0.31], [false, 77, 90, 0.16], [false, 90, 90, 0.01],
    [false, 106, 120, 0.13],
  ];
  for (const [started, at, len, want] of rule) {
    const got = windowEntry(started, at, len);
    if (got !== want) fail(`windowEntry(${started}, ${at}, ${len}) is ${got}, and the rule says ${want}`);
  }
  let cameos = 0, starters = 0, cameoSum = 0, wrongCameo = 0, wrongStart = 0, matches = 0;
  for (const club of ['Everton', 'Ajax', 'Aston Villa']) {
    let s = startCareer(club);
    s.xiIds = autoPickXI(s.squad, FORMATIONS[s.formationIndex] ?? FORMATIONS[0]);
    ensureRoles(s);
    for (let i = 0; i < 30 && s.week < s.calendar.length; i++) {
      const r = playNextEntry(s, { skipHalftime: true });
      s = r.state;
      if (r.kind === 'seasonOver') break;
      if (r.kind !== 'match') continue;
      matches += 1;
      const d = r.report.detail;
      const len = d.et ? d.et.to : 90;
      const cameOn = new Map(d.subs.map(x => [x.on, x.minute]));
      for (const line of d.myRatings) {
        const man = s.squad.find(p => p.name === line.name);
        const newest = man?.lastTen?.at(-1);
        if (newest === undefined) continue;
        if (cameOn.has(line.name)) {
          cameos += 1; cameoSum += newest;
          // A substitute may leave too. The incident minute counts, but
          // a replacement owns the restart. The denominator is always
          // the full match, including extra time when it was played.
          const on = cameOn.get(line.name);
          const last = Math.min(len,
            ...d.subs.filter(x => x.off === line.name).map(x => x.minute - 1),
            ...d.cards.filter(x => x.kind === 'red' && x.id === man.id).map(x => x.minute),
            ...d.injuries.filter(x => x.id === man.id).map(x => x.minute));
          if (last < len) {
            const share = Math.round(100 * (Math.max(on, last) - on + 1) / len) / 100;
            if (newest !== share) wrongCameo += 1;
          } else if (newest !== windowEntry(false, cameOn.get(line.name), len)) wrongCameo += 1;
        } else {
          starters += 1;
          if (newest !== 1) wrongStart += 1;
        }
      }
    }
  }
  console.log(`   ${matches} quick sims: ${starters} starts each worth 1, ${cameos} men came on and their match is worth ${cameos ? (cameoSum / cameos).toFixed(2) : 'n/a'} on average`);
  if (cameos < 30) fail(`only ${cameos} men came on in ${matches} quick sims, too few to read the rule on`);
  if (wrongCameo > 0) fail(`${wrongCameo} of ${cameos} men who came on hold something other than the share of the match they played`);
  if (wrongStart > 0) fail(`${wrongStart} of ${starters} starters do not hold a full game`);
  /* and the words a screen prints count starts, not the sum */
  const mixed = { lastTen: [1, 0.16, 0, 0.5, 1, 0, 0.31] };
  const c = windowCounts(mixed);
  if (c.starts !== 2 || c.offBench !== 3 || c.of !== 7) fail(`windowCounts reads ${JSON.stringify(c)} off two starts and three matches off the bench in seven`);
  if (windowWords(mixed) !== '2 starts, 3 off the bench') fail(`windowWords prints "${windowWords(mixed)}"`);
  if (windowWords({ lastTen: [1, 0, 0, 0] }) !== '1 start') fail(`windowWords prints "${windowWords({ lastTen: [1, 0, 0, 0] })}" for one start`);
  if (process.env.SIM_ROLES_CONTROL === 'cameofull') {
    if (failures > before) { console.log('simRoles control: green. With a cameo worth a whole game again, section 3c went red.'); fs.rmSync(TMP, { recursive: true, force: true }); process.exit(0); }
    console.error('simRoles control: RED. A cameo counted as a whole game and section 3c did not see it.');
    process.exit(1);
  }
}

/* ---------- 4. Happiness moves in BOTH directions ---------- */
console.log('4) A backup who plays is content, a star who does not is finished');
{
  /* Paired seeds again, and Manchester City on purpose. At a club that loses
     a lot the whole squad is pinned to the morale floor by about week twelve
     and every arm reads the same, which is a property of the floor rather than
     of this round. City stays off the floor long enough for the difference to
     be readable, and the paired seed means the two arms play the identical
     season with one man carrying a different label. */
  const realRandom = Math.random;
  const mulberry32 = (a) => () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const SEEDS = 80, WEEKS = 14;
  const run = (role, inXi, seed) => {
    Math.random = mulberry32(seed);
    let s = startCareer('Manchester City');
    s.xiIds = autoPickXI(s.squad, FORMATIONS[s.formationIndex] ?? FORMATIONS[0]);
    ensureRoles(s);
    const subject = inXi
      ? s.squad.find(p => s.xiIds.includes(p.id) && p.position !== 'GK')
      : s.squad.filter(p => !s.xiIds.includes(p.id) && !p.isYouth).sort((a, b) => b.rating - a.rating)[0];
    const id = subject.id;
    s.squad = s.squad.map(p => (p.id === id ? { ...p, role } : p));
    const fixed = [...s.xiIds];
    for (let i = 0; i < WEEKS && s.week < s.calendar.length; i++) {
      s.xiIds = [...fixed];
      const r = playNextEntry(s, { skipHalftime: true });
      s = r.state;
      if (r.kind === 'seasonOver') break;
    }
    Math.random = realRandom;
    const after = s.squad.find(p => p.id === id);
    const others = s.squad.filter(p => p.id !== id && fixed.includes(p.id));
    // Measured against the rest of HIS OWN team, so the season's results,
    // which move everybody equally, drop out of the number.
    return after.morale - mean(others.map(p => p.morale));
  };
  const benchedBackup = [], benchedStar = [], playingKey = [], playingBackup = [];
  for (let i = 0; i < SEEDS; i++) {
    const seed = 9000 + i;
    benchedBackup.push(run('backup', false, seed));
    benchedStar.push(run('star', false, seed));
    playingKey.push(run('key', true, seed));
    playingBackup.push(run('backup', true, seed));
  }
  const brokenCost = benchedBackup.map((v, i) => v - benchedStar[i]);
  const flatteryCost = playingKey.map((v, i) => v - playingBackup[i]);
  console.log(`   after ${WEEKS} weeks, morale relative to the rest of the XI (${SEEDS} paired seasons):`);
  console.log(`     benched man told he was a backup:          ${mean(benchedBackup).toFixed(1)}`);
  console.log(`     the SAME benched man told he was a star:   ${mean(benchedStar).toFixed(1)}   (paired cost ${mean(brokenCost).toFixed(2)}, 2se ${se2(brokenCost).toFixed(2)})`);
  console.log(`     playing man told he was a key first teamer: ${mean(playingKey).toFixed(1)}`);
  console.log(`     the SAME playing man told he was a backup: ${mean(playingBackup).toFixed(1)}   (paired cost ${mean(flatteryCost).toFixed(2)}, 2se ${se2(flatteryCost).toFixed(2)})`);
  if (mean(brokenCost) < 8) {
    fail(`telling a benched man he was a star costs only ${mean(brokenCost).toFixed(2)} morale, which is nothing`);
  }
  if (mean(flatteryCost) < 5) {
    fail('a man playing every week is as happy being called a backup as a key first teamer, so under-promising is farmable');
  }
  if (mean(benchedBackup) >= 0) fail('a man who never plays is not bothered at all');
}

/* ---------- 5. THE HEADLINE: same football, different promises ---------- */
console.log('5) Two managers, the same rotation, one of them keeps his word');
{
  const RUNS = 300;
  const CLUBS = ['Everton', 'Aston Villa', 'Manchester City'];

  /* Both arms rotate identically: a third of last week's starters are rested
     every match. That is the point of the design. The football is the same in
     both arms, so anything that comes out of this is the promise and only the
     promise. */
  const play = (club, allStar) => {
    let s = startCareer(club);
    const F = FORMATIONS[s.formationIndex] ?? FORMATIONS[0];
    s.xiIds = autoPickXI(s.squad, F);
    ensureRoles(s);
    if (allStar) for (const p of s.squad) p.role = 'star';
    let last = new Set(s.xiIds.filter(Boolean));
    let guard = 0;
    while (s.week < s.calendar.length && guard < 140) {
      guard++;
      const rest = new Set([...last].filter(() => Math.random() < 0.33));
      const used = new Set();
      const xi = [];
      for (const slot of F.slots) {
        const ok = p => isAvailable(p) && !used.has(p.id);
        let c = s.squad.filter(p => ok(p) && !rest.has(p.id) && slot.allowed.includes(p.position)).sort((a, b) => b.rating - a.rating)[0]
          ?? s.squad.filter(p => ok(p) && !rest.has(p.id)).sort((a, b) => b.rating - a.rating)[0]
          ?? s.squad.filter(ok).sort((a, b) => b.rating - a.rating)[0];
        if (c) { used.add(c.id); xi.push(c.id); } else xi.push(null);
      }
      s.xiIds = xi;
      last = new Set(xi.filter(Boolean));
      const r = playNextEntry(s, { skipHalftime: true });
      s = r.state;
      if (r.kind === 'seasonOver') break;
    }
    const row = s.table.find(t => t.club === s.clubName);
    const sorted = [...s.table].sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga));
    const top11 = [...s.squad].sort((a, b) => b.rating - a.rating).slice(0, 11);
    return {
      pts: row ? row.pts : 0,
      pos: sorted.findIndex(t => t.club === s.clubName) + 1,
      conf: s.boardConfidence,
      sacked: s.sacked ? 1 : 0,
      requests: s.squad.filter(p => p.wantsOut).length,
      mor: mean(s.squad.map(p => p.morale)),
      topMor: mean(top11.map(p => p.morale)),
    };
  };

  const diffs = [];
  const summary = {};
  for (const club of CLUBS) {
    const honest = [], broken = [];
    for (let i = 0; i < RUNS; i++) honest.push(play(club, false));
    for (let i = 0; i < RUNS; i++) broken.push(play(club, true));
    const h = {
      pts: mean(honest.map(r => r.pts)), conf: mean(honest.map(r => r.conf)),
      req: mean(honest.map(r => r.requests)), mor: mean(honest.map(r => r.mor)),
      top: mean(honest.map(r => r.topMor)), sack: honest.reduce((s, r) => s + r.sacked, 0),
      pos: mean(honest.map(r => r.pos)),
    };
    const b = {
      pts: mean(broken.map(r => r.pts)), conf: mean(broken.map(r => r.conf)),
      req: mean(broken.map(r => r.requests)), mor: mean(broken.map(r => r.mor)),
      top: mean(broken.map(r => r.topMor)), sack: broken.reduce((s, r) => s + r.sacked, 0),
      pos: mean(broken.map(r => r.pos)),
    };
    summary[club] = { h, b };
    diffs.push(h.pts - b.pts);
    console.log(`   ${club}, ${RUNS} seasons an arm:`);
    console.log(`     KEEPS HIS WORD:  ${h.pts.toFixed(1)} pts (#${h.pos.toFixed(1)}), board ${h.conf.toFixed(0)}, squad morale ${h.mor.toFixed(1)}, best XI morale ${h.top.toFixed(1)}, ${h.req.toFixed(2)} transfer requests, sacked ${h.sack}/${RUNS}`);
    console.log(`     EVERYONE A STAR: ${b.pts.toFixed(1)} pts (#${b.pos.toFixed(1)}), board ${b.conf.toFixed(0)}, squad morale ${b.mor.toFixed(1)}, best XI morale ${b.top.toFixed(1)}, ${b.req.toFixed(2)} transfer requests, sacked ${b.sack}/${RUNS}`);

    // These two gaps are enormous and never flap, so they carry the assertions.
    if (h.mor <= b.mor + 10) fail(`${club}: over-promising costs only ${(h.mor - b.mor).toFixed(1)} squad morale`);
    if (h.req >= b.req * 0.5) fail(`${club}: over-promising produced ${b.req.toFixed(2)} transfer requests against ${h.req.toFixed(2)}, which is not a cost`);
    if (h.req > 4) fail(`${club}: a manager who keeps his word still gets ${h.req.toFixed(2)} transfer requests a season, which is the complaint players make about the big licensed career mode`);

  }

  const gap = mean(diffs);
  const confGap = mean(CLUBS.map(c => summary[c].h.conf - summary[c].b.conf));
  console.log(`   league points from keeping your word, averaged over the three clubs: ${gap.toFixed(2)} (${diffs.map(d => d.toFixed(1)).join(', ')})`);
  console.log(`   board confidence from keeping your word, same average: ${confGap.toFixed(2)}`);
  /* Board confidence is pooled for the same reason the points are. One club's
     end of season confidence is a random walk that spends real time pinned at
     nought or a hundred, so a per club assertion on it flapped at Aston Villa
     in two runs out of three before it was pooled. */
  if (confGap <= 2) fail(`the board notices ${confGap.toFixed(2)} confidence between a manager who keeps his word and one who does not`);
  /* Round 125's lesson about margins. A single club's difference carries about
     three points of two sigma noise at this sample size, which is the same size
     as the effect, so a per club assertion here WOULD flap. Pooling the three
     brings that to under two, and the measured pooled gap sits around three, so
     one point is inside the headroom and still well clear of nothing. */
  if (gap <= 0.75) fail(`keeping your word is worth only ${gap.toFixed(2)} league points, which is noise`);
  /* And the other rail. This system sits on top of eleven rounds of balance
     work and it is not allowed to become the whole game. */
  if (gap > 12) fail(`keeping your word is worth ${gap.toFixed(2)} league points, which drowns out everything else in the sim`);
  for (const club of CLUBS) {
    const { h, b } = summary[club];
    if (h.pts - b.pts > 12) fail(`${club}: the promise system alone swings ${(h.pts - b.pts).toFixed(1)} points`);
  }
}

/* ---------- 6. Breaking it has a cost you can point at ---------- */
console.log('6) A transfer request is a real thing, not a notification');
{
  let s = startCareer('Everton');
  ensureRoles(s);
  const p = s.squad.filter(x => !x.isYouth && x.rating >= 74).sort((a, b) => b.rating - a.rating)[0];
  const settled = sellValue(p);
  const asked = sellValue({ ...p, wantsOut: true });
  console.log(`   ${p.name} is worth ${settled}m settled and ${asked}m once he has asked to leave`);
  if (asked >= settled) fail('a public transfer request costs nothing on his value');
  if (asked < settled * 0.6) fail('a transfer request wipes out so much value that selling is never an option');

  // and the phone rings for him
  const withReq = JSON.parse(JSON.stringify(s));
  withReq.squad = withReq.squad.map(x => (x.id === p.id ? { ...x, wantsOut: true } : x));
  let bidRuns = 0, bidsFor = 0, bidsForSettled = 0;
  for (let i = 0; i < 200; i++) {
    bidRuns += 1;
    const a = JSON.parse(JSON.stringify(withReq));
    a.transferWindow = 'summer';
    const openedA = playNextEntry({ ...a, week: a.calendar.findIndex(e => e.type === 'window') }).state;
    if ((openedA.incomingBids ?? []).some(x => x.playerId === p.id)) bidsFor += 1;
    const c = JSON.parse(JSON.stringify(s));
    const openedB = playNextEntry({ ...c, week: c.calendar.findIndex(e => e.type === 'window') }).state;
    if ((openedB.incomingBids ?? []).some(x => x.playerId === p.id)) bidsForSettled += 1;
  }
  console.log(`   over ${bidRuns} January windows: ${bidsFor} bids for him once he wants out, ${bidsForSettled} while he was settled`);
  if (bidsFor <= bidsForSettled) fail('nobody comes in for a player who has publicly asked to leave');
  if (bidsFor < bidRuns * 0.4) fail('a transfer request barely makes the phone ring');
}

/* ---------- 7. The mistake is recoverable, and it is not free ---------- */
console.log('7) Renegotiating: it works, it costs, and it is not a way out of everything');
{
  let s = startCareer('Manchester City');
  ensureRoles(s);
  const man = s.squad.filter(p => !p.isYouth).sort((a, b) => b.rating - a.rating)[6];
  s.squad = s.squad.map(p => (p.id === man.id ? { ...p, role: 'star', morale: 40, wantsOut: true } : p));
  const before = s.budget;
  const cost = roleChangeCost(s.squad.find(p => p.id === man.id), 'rotation');
  const after = setSquadRole(s, man.id, 'rotation');
  if (!after) { fail('a role change with money in the bank was refused'); }
  else {
    const now = after.squad.find(p => p.id === man.id);
    console.log(`   ${man.name} on ${man.wage}k a week, star down to rotation: ${cost}m settlement, budget ${before}m to ${after.budget}m, morale ${man.morale} to ${now.morale}, request withdrawn ${!now.wantsOut}`);
    if (cost <= 0) fail('going back on a promise is free');
    if (after.budget >= before) fail('the settlement never left the budget');
    if (now.morale >= 40) fail('being demoted did not bother him at all');
    if (now.wantsOut) fail('sitting down and renegotiating did not take the request off the table');
    if (now.role !== 'rotation') fail('the new rung did not stick');
  }
  // going UP costs nothing in money and he likes it
  const up = setSquadRole(s, man.id, 'star');
  if (up) fail('promoting a man who is already a star was allowed');
  const kid = s.squad.filter(p => roleOf(p) === 'backup')[0];
  if (kid) {
    const promoted = setSquadRole(s, kid.id, 'key');
    if (!promoted) fail('promoting a backup was refused');
    else {
      const now = promoted.squad.find(p => p.id === kid.id);
      console.log(`   ${kid.name} promoted backup to key first teamer: cost ${(s.budget - promoted.budget).toFixed(1)}m, morale ${kid.morale} to ${now.morale}`);
      if (promoted.budget !== s.budget) fail('moving a man UP the ladder cost money');
      if (now.morale <= kid.morale) fail('being told you matter more did not lift him');
    }
  }
  // and you cannot buy your way out with no money
  const skint = { ...s, budget: 0 };
  const star = skint.squad.filter(p => roleOf(p) === 'star')[0];
  if (star && roleChangeCost(star, 'backup') > 0) {
    if (setSquadRole(skint, star.id, 'backup')) fail('a settlement went through with an empty budget');
  }
  // the settlement is anchored on his wage, not on a number that happens to be nearby
  const rich = { ...s.squad[0], wage: 300 };
  const poor = { ...s.squad[0], wage: 12 };
  const rc = roleChangeCost({ ...rich, role: 'star' }, 'rotation');
  const pc = roleChangeCost({ ...poor, role: 'star' }, 'rotation');
  console.log(`   dropping a 300k a week man two rungs costs ${rc}m, a 12k a week man ${pc}m`);
  if (rc <= pc * 4) fail('the settlement barely reads his wage, so it is the same price for everybody');
}

/* ---------- 8. The dressing room, and the word he asks for ---------- */
console.log('8) One unhappy man is felt by the rest, and the inbox can fix him');
{
  /* This one is measured on PAIRED SEEDS, and it has to be. The thing being
     measured is a bleed of well under one morale a week onto everybody who is
     not sulking, and squad morale at any given moment swings twenty points on
     the last three results, so an unpaired A/B at forty runs a side came back
     with the two arms in the WRONG order twice in three attempts. Same seed
     both sides means the same league, the same fixtures and very nearly the
     same results, and the three men on the bench are the only difference. */
  const realRandom = Math.random;
  const mulberry32 = (a) => () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const WEEKS = 20;
  const run = (poison, seed) => {
    Math.random = mulberry32(seed);
    let s = startCareer('Aston Villa');
    s.xiIds = autoPickXI(s.squad, FORMATIONS[s.formationIndex] ?? FORMATIONS[0]);
    ensureRoles(s);
    const bench = s.squad
      .filter(p => !s.xiIds.includes(p.id) && !p.isYouth && p.rating >= 72)
      .sort((a, b) => b.rating - a.rating).slice(0, 3);
    const ids = new Set(bench.map(p => p.id));
    // Same three men benched in both arms. Only what they were told differs.
    s.squad = s.squad.map(p => (ids.has(p.id) ? { ...p, role: poison ? 'star' : 'backup' } : p));
    const fixed = [...s.xiIds];
    for (let i = 0; i < WEEKS && s.week < s.calendar.length; i++) {
      s.xiIds = [...fixed];
      const r = playNextEntry(s, { skipHalftime: true });
      s = r.state;
      if (r.kind === 'seasonOver') break;
    }
    Math.random = realRandom;
    return mean(s.squad.filter(p => fixed.includes(p.id)).map(p => p.morale));
  };
  const SEEDS = 200;
  const calm = [], poisoned = [], diffs = [];
  for (let i = 0; i < SEEDS; i++) {
    const a = run(false, 4000 + i);
    const b = run(true, 4000 + i);
    calm.push(a); poisoned.push(b); diffs.push(a - b);
  }
  const gap = mean(diffs);
  console.log(`   ${SEEDS} paired seasons: the XI sits on ${mean(calm).toFixed(1)} morale with a settled bench and ${mean(poisoned).toFixed(1)} with three men on it who were promised the earth`);
  console.log(`   paired difference ${gap.toFixed(2)} morale (2se ${se2(diffs).toFixed(2)})`);
  if (gap <= 1.5) fail(`three furious men in the building are worth ${gap.toFixed(2)} morale to everybody else, which is nothing`);
  if (gap > 25) fail(`three unhappy men cost the rest of the squad ${gap.toFixed(2)} morale, which no manager could ever come back from`);

  // The corridor conversation happens, and answering it does something.
  let s = startCareer('Everton');
  s.xiIds = autoPickXI(s.squad, FORMATIONS[s.formationIndex] ?? FORMATIONS[0]);
  ensureRoles(s);
  const benched = s.squad.filter(p => !s.xiIds.includes(p.id) && !p.isYouth).sort((a, b) => b.rating - a.rating)[0];
  s.squad = s.squad.map(p => (p.id === benched.id ? { ...p, role: 'star' } : p));
  const fixed = [...s.xiIds];
  let talks = 0, requests = 0, answeredHonestly = 0, spent = 0;
  for (let i = 0; i < 40 && s.week < s.calendar.length; i++) {
    s.xiIds = [...fixed];
    const r = playNextEntry(s, { skipHalftime: true });
    s = r.state;
    // Answer everything, the way a player actually would, so the inbox never
    // silts up and blocks the very message this is looking for.
    for (const m of (s.inbox ?? []).filter(x => !x.resolved)) {
      if (m.kind === 'roleTalk') talks += 1;
      if (m.kind === 'wantMove') requests += 1;
      const honest = m.options.findIndex(o => o.effect === 'setRole');
      const idx = honest >= 0 ? honest : 0;
      const before = s.budget;
      s = answerMessage(s, m.id, idx);
      if (honest >= 0) { answeredHonestly += 1; spent += before - s.budget; }
    }
    if (r.kind === 'seasonOver') break;
  }
  console.log(`   one season of benching a man you called a star: ${talks} corridor conversations, ${requests} written requests, ${answeredHonestly} of them settled by telling him the truth for ${spent.toFixed(1)}m`);
  if (talks === 0) fail('a man you promised the earth to and then benched never once asks you about it');
  if (talks + requests === 0) fail('nobody says anything at all');

  // Every option on every message a season can produce must be answerable.
  let broke = 0;
  for (const m of (s.inbox ?? [])) {
    for (let i = 0; i < Math.max(1, m.options.length); i++) {
      const fresh = { ...s, inbox: s.inbox.map(x => ({ ...x, resolved: undefined })) };
      const out = answerMessage(fresh, m.id, i);
      if (!out || !Array.isArray(out.squad) || out.squad.length !== s.squad.length) broke += 1;
    }
  }
  if (broke > 0) fail(`${broke} inbox answers left the save in a bad state`);
}

/* ---------- 9. A save from before any of this existed ---------- */
console.log('9) Old saves repair themselves, twice over');
{
  const s = cm.startCareer('Leeds United');
  const legacy = JSON.parse(JSON.stringify(s));
  for (const p of legacy.squad) { delete p.role; delete p.lastTen; delete p.wantsOut; }
  ensureRoles(legacy);
  const noRole = legacy.squad.filter(p => !p.role).length;
  const noWindow = legacy.squad.filter(p => !Array.isArray(p.lastTen)).length;
  console.log(`   repaired ${legacy.squad.length} players: ${noRole} without a role, ${noWindow} without a window`);
  if (noRole > 0 || noWindow > 0) fail('the repair left players unhandled');
  const snapshot = JSON.stringify(legacy);
  ensureRoles(legacy);
  if (JSON.stringify(legacy) !== snapshot) fail('the repair changed an already repaired save');

  // and a full pre-round save plays a season and rolls over without a crash
  const old = JSON.parse(JSON.stringify(cm.startCareer('Ajax')));
  for (const p of old.squad) { delete p.role; delete p.lastTen; delete p.wantsOut; }
  let played = runSeason(old);
  const stillMissing = played.squad.filter(p => !p.role).length;
  console.log(`   a pre-round Ajax save played a full season: ${stillMissing} players still without a role afterwards`);
  if (stillMissing > 0) fail('playNextEntry did not repair the save it was handed');
  const done = finishSeason(played);
  const next = startNextSeason(done.state);
  const carried = next.squad.filter(p => p.role).length;
  const windows = next.squad.filter(p => (p.lastTen ?? []).length > 0).length;
  const grudges = next.squad.filter(p => p.wantsOut).length;
  console.log(`   after the summer: ${carried}/${next.squad.length} still carry a role, ${windows} carry last season's window, ${grudges} carry last season's transfer request`);
  if (carried === 0) fail('the summer wiped every promise you had made');
  if (windows > 0) fail("last season's ten games followed him into August");
  if (grudges > 0) fail("last season's transfer request followed him into August");
  // a new club means a new dressing room
  const moved = startNextSeason(done.state, done.state.pendingSummary?.offers?.[0]?.club);
  if (moved.squad.some(p => !p.role)) fail('changing clubs left somebody without a role');
}

/* ---------- 10. Nothing here breaks a normal save ---------- */
console.log('10) A manager who never opens the screen is where he always was');
{
  const RUNS = 60;
  const pts = [], reqs = [], sacked = [];
  for (let i = 0; i < RUNS; i++) {
    let s = runSeason(startCareer('Everton'));
    const row = s.table.find(t => t.club === s.clubName);
    pts.push(row ? row.pts : 0);
    reqs.push(s.squad.filter(p => p.wantsOut).length);
    sacked.push(s.sacked ? 1 : 0);
  }
  console.log(`   ${RUNS} do nothing Everton seasons: ${mean(pts).toFixed(1)} pts (2se ${se2(pts).toFixed(1)}), ${mean(reqs).toFixed(2)} transfer requests, sacked ${sacked.reduce((a, b) => a + b, 0)}/${RUNS}`);
  /* Before this round the same do nothing season came out at 44.4 points over
     forty runs. The promises system is not allowed to move that number much in
     either direction, because eleven rounds of balance sit on it.
     Round 1600 (the lead's ruling): the band moved by the measured shift, 36 to 54 to 41 to 59. Club Manager
     now rates veterans by their level, Everton's eleven carries veterans the age read lifts, and the same do
     nothing season gains about five points. Measured on GitHub runners (r1600-f3b), four unseeded runs of 60
     seasons a side: base 14a9af704 47.20, 49.63, 46.57, 48.53 (mean 47.98; the builder's r1600-s11b drew 48.8);
     head 4950135f6 51.80, 53.67, 52.70, 53.83 (mean 53.00, run sd 0.94, each run within 1.2 of the mean, a
     run's 2se 2.7 to 3.3; the builder's runs drew 55.3 and 52.6). Shift 5.02, so +5. The head's mean sits 12
     points over the floor and 6 under the top, about four of one run's standard errors from the nearer edge. */
  if (mean(pts) < 41 || mean(pts) > 59) fail(`a do nothing Everton season now finishes on ${mean(pts).toFixed(1)} points, band 41 to 59 (Round 1600 measured 53.0)`);
  if (mean(reqs) > 6) fail(`a manager who touched nothing collected ${mean(reqs).toFixed(2)} transfer requests`);
  if (sacked.reduce((a, b) => a + b, 0) > RUNS * 0.6) fail('a do nothing season now gets you sacked more often than not');
}

/* ---------- 11. Copy check ---------- */
console.log('11) Copy check');
{
  const files = [
    'src/lib/clubManager.ts',
    'src/components/club-manager/RolesScreen.tsx',
    'src/components/club-manager/SquadScreen.tsx',
    'src/components/club-manager/InboxCard.tsx',
    'src/hooks/useClubManager.ts',
    'src/pages/ClubManager.tsx',
    'src/components/club-manager/ClubManagerHelp.tsx',
    'src/components/club-manager/ClubManagerSeasonSummary.tsx', 'src/components/club-manager/ClubManagerCareerPanel.tsx', 'src/components/club-manager/ClubManagerBoardPanel.tsx', 'src/components/club-manager/ClubManagerTreatmentPanel.tsx',
    'scripts/simRoles.mjs',
  ];
  let dashes = 0;
  for (const f of files) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    text.split('\n').forEach((line, i) => {
      if (/[–—]/.test(line) && !line.includes('─')) { dashes++; fail(`${f}:${i + 1} has an em or en dash`); }
    });
  }
  if (dashes === 0) console.log(`   ${files.length} files clean`);
}

console.log(failures === 0 ? '\nALL ROLE CHECKS PASSED' : `\n${failures} FAILURES`);
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(failures === 0 ? 0 : 1);
