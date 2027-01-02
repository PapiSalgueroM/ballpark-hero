/* Club Manager: the books add up, the projection lands near the season it
   projects, prices move the fans and the board, and the sponsor desk pays
   what it says after a push.

   Round 467. His words: "Finances: ticket and concession pricing with fan
   and board reactions, sponsor offers (good and bad brands, local or global,
   negotiable), a full projected finances screen: player wages, staff wages,
   travel, transfer income, everything a club spends and earns." The desk is
   src/lib/clubManagerFinances.ts and this file holds it to those words.

   Sections:
     1) the line items sum to the totals, at every week of several seasons:
        income lines to income, spend lines to spend, result to the
        difference, actual and projected alike, and the closed ledger the
        same way.
     2) the kitty identity. A passive manager (no deals, no scouts, no
        builders, no staff changes) plays a whole season, and the kitty's
        movement equals tickets plus food plus sponsor money plus paid shirt net;
        Round 471's staff fees are a kitty line of their own and sit at zero
        for a manager who never changes his staff. Wages, staff and
        travel are in the ledger and NOT in that sum, which is what the
        screen says: the engine has never taken them out of the kitty and
        this section is what stops anybody quietly starting.
     3) the projection made at week N against the season's closed ledger,
        over clubs and seeds, reported as the relative error on income and
        on spend at weeks 5, 15 and 30. The bands below come from the
        distribution printed here.
     4) prices and the fans: a fresh save opens on 50 with a crowd
        multiplier of exactly 1; fair tickets and cheap food lift the mood
        and premium costs it, by the numbers the desk prints; the board
        moves one point the day a ticket price changes and not for food;
        twelve weeks of drift never overshoots the target; the crowd
        multiplier runs 0.9 to 1.1.
     5) the sponsor desk: four offers (three shapes plus the bad brand at
        1.35 times the safe cheque), deterministic per club and season, each
        push worth six percent, one push past the ceiling walks the brand,
        and signing pays the pushed figure into the kitty and the ledger.
        A bad brand costs six mood on the day and buys the board a point.
     6) an old save and a mangled block fail closed: nine wreckages repair
        to fresh books, a save from before the desk plays a season and its
        ledger fills, a garbage block loads through loadCareer, a stay closes
        the ledger into lastSeason with the fans carried, a move opens fresh.
     7) words match code: the comment stripped sources never write the
        kitty from a wage or a travel figure, and the screen says so.

   Negative controls (house rule: prove the checks can fail):
     CM_FINANCES_CONTROL=leak bundles a copy of the desk whose weekly tick
       takes the wage bill out of the kitty. Sections 2 and 7 must go red.
     CM_FINANCES_CONTROL=nosum bundles a copy whose income total is the sum
       plus one. Section 1 must go red.
     CM_FINANCES_CONTROL=nogate bundles a copy that never counts a home gate
       in the ledger. Sections 2 and 6 must go red.
     CM_FINANCES_CONTROL=samplemean bundles a copy whose projected gate is the
       average of the gates banked once three are in, the estimator Round 618
       retired. Section 3 must go red on the week 5 income bands.
     A control refuses to run if its rewrite did not find its text.

   Bands, re-measured 2026-09-15 on 6 clubs x 6 seeds over SIM_SEED 0 to 7 on
   the Round 612 tree (31 to 35 seasons reached the last day per run at weeks
   5 and 30; 25 to 29 at week 15, because a club outside Europe in an 18 club
   league never stops at week 15, so the week 15 p90 is the third worst run
   and the week 5 and 30 p90 the fourth): relative error of the projection
   against the closed ledger, income abs median 5.7 to 7.9 / 6.2 to 8.9 /
   1.5 to 3.3 percent and p90 11.2 to 14.0 / 12.2 to 14.5 / 5.7 to 7.8
   percent at weeks 5 / 15 / 30 (the signed median runs minus 5.7 to minus
   8.5 at weeks 5 and 15: the cup and European ties the projection never
   counts before they are drawn); spend abs median 0.2 / 0.1 to 0.2 / 0.0
   and p90 1.1 to 1.5 / 0.3 to 0.7 / 0.3 to 0.4 percent. The desk itself was
   untouched by Round 612 (its diff against main for
   src/lib/clubManagerFinances.ts was empty); Round 618 changed one line of
   it, the projected gate, which is now the engine's expected crowd times the
   price a head times the finance tree's edge, never the average of the gates
   banked (the last paragraph). Before Round 617 the bands were
   income median 14 / 14 / 6 and p90 25 / 26 / 13 percent, spend median 0.5 at
   every week and p90 2.5 / 2 / 1 percent. Each was roughly twice the eight seed mean of
   its statistic and 1.6 to 1.8 times the worst seed, except the spend p90
   bands at weeks 15 and 30, kept from 2026-09-05 at 2 and 1 (2.9 and 2.5
   times the worst run on file). What the wider income bands give up: an
   extra 5 points of under projection at the median now passes at weeks 5
   and 15 where 10 and 12 caught it, and the week 30 p90 fires at a 67
   percent growth of the tail where 9 fired at 15 percent. The main tree
   measured the same way on 2026-09-15 (SIM_SEED 0 to 2, 36 runs):
   income abs median 7.2 to 8.4 / 7.1 to 8.2 / 3.1 to 3.3 and p90 11.1 to
   14.5 / 12.4 to 13.3 / 5.5 to 6.5 percent, spend the same as above. The
   distribution the bands describe is the one main had, not a tighter one.

   Why the sample doubled and the bands moved, 2026-09-15. The first bands
   (income median 10 / 12 / 5 and p90 18 / 16 / 9, measured 2026-09-05 on 3
   seeds per club) were set three days before Round 507 made European ties
   two legged, which added an uncounted home leg per semi finalist and an
   uncounted European away trip per quarter finalist, and they were never
   re-measured. Run over SIM_SEED 0 to 8 on the tree before Round 612 and on
   the Round 612 tree, the old gate was red on 2 of 9 seeds before (a week 5
   median of 11.8 on seed 1, the old spend rule on seed 8) and on 3 of 9
   after: a coin toss on a healthy desk either way, with main at 11.1 to
   14.8 on the week 5 p90 over 18 runs today. What was behind the reds, none
   of it a wrong number in the desk: a p90 over 15 to 18 runs is the second
   worst run, so one club whose early gates ran high moved it ten points,
   and six seeds per club make it the fourth worst. The release tree's
   section 3 reds were clubs outside Europe, Ajax and Brentford, whose early
   gates stood in for the season and whose domestic cup home ties were not
   yet drawn. Round 612 changed which clubs are in Europe (Napoli in,
   Brentford and Newcastle out) and who the opponents are, not how often a
   run goes deep: over the seeds traced on both trees the knockout runs per
   season are the same and the release tree has slightly fewer home knockout
   ties per run. And roundPairs in the engine, before Round 617, handed every
   club but one a same venue run of up to nineteen league rounds (the club at
   shuffled slot k played k rounds at one venue and the rest at the other,
   mirrored after the turn), so a club whose home run came late projected a
   whole season from a few early gates through the desk's three gate switch
   (projectFinances, perHome): Ajax, tier 4 in the data (an attendance draw
   with a 23 percent spread), had banked seven gates by week 30 that ran 0.8
   sd high and projected 10 percent over. The schedule was Round 617's fix
   (re-measured below) and the estimator is Round 618's.

   Re-measured after Round 617 (the balanced fixture list), 2026-09-15, same
   sample, SIM_SEED 0 to 4: income abs median 6.3 to 10.4 / 7.0 to 10.4 /
   2.2 to 3.2 percent and p90 13.3 to 18.3 / 12.0 to 14.1 / 4.7 to 5.9 percent
   at weeks 5 / 15 / 30; spend unchanged. Week 30 tightened as expected, the
   late season estimate now averages a balanced sample. Week 5 loosened: with
   home and away alternating, most clubs have banked three gates by week 5 and
   the desk switches from the stature prior to the three gate mean, the
   noisier of the two (Round 618's fix). The bands follow the recipe above on
   this measurement: income median 17 / 17 / 6 and p90 31 / 26 / 11 percent,
   each 1.6 to 2.2 times the worst seed and about twice the mean, spend
   unchanged.

   Re-measured after Round 618 (the projected gate is the engine's expected
   crowd times the price a head times the finance tree's edge, never the
   banked average), 2026-09-16, same sample, SIM_SEED 0 to 4:
   income abs median 7.0 to 8.1 / 7.0 to 8.5 / 1.7 to 2.8 percent and p90 11.5 to 13.4 /
   11.6 to 13.5 / 4.5 to 5.2 percent at weeks 5 / 15 / 30 (post 617 with the banked
   average: p90 13.3 to 18.3 / 12.0 to 14.1 / 4.7 to 5.9); spend unchanged. The p90
   fell at every week and the week 30 median with it; the week 5 and 15 medians did
   not move, because they are the undrawn cup and European home ties the projection
   never counts, not the gate. Bands by the recipe: income median 15 / 16 / 5 and
   p90 24 / 24 / 10 percent (1.8 to 1.9 times the worst seed, about twice the mean).
   Those bands alone cannot tell the banked average from the expectation on one
   seed (the old estimator's p90 sat at 17 on the default seed), so section 3 also
   holds the projected gate itself: abs median 0.2 to 0.3 percent and p90 0.4 to 0.5 percent over five seeds, so the band is 1 percent, twice the worst seed.

   Run: node scripts/simClubManagerFinances.mjs
*/
/* Round 299: seeded stream, see scripts/lib/seedRandom.mjs. First import on purpose. */
import './lib/seedRandom.mjs';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT_URL = ROOT.replaceAll('\\', '/');
const TMP = os.tmpdir().replaceAll('\\', '/');
const CONTROL = process.env.CM_FINANCES_CONTROL || '';
/* Each control rewrites one exact piece of the desk; the run refuses if the
   text is not there, so a control can never pass by finding nothing. */
const REWRITES = {
  leak: {
    fixed: '  s.playerWages = round3(s.playerWages + wageBill(state) / 1000);',
    broken: '  s.playerWages = round3(s.playerWages + wageBill(state) / 1000);\n  state.budget = round2(state.budget - wageBill(state) / 1000);',
    note: 'NEGATIVE CONTROL ON: the weekly tick takes wages out of the kitty',
  },
  nosum: {
    fixed: "  const incomeProjected = sum(income, 'projected');",
    broken: "  const incomeProjected = round2(sum(income, 'projected') + 1);",
    note: 'NEGATIVE CONTROL ON: the income total is the sum plus one',
  },
  nogate: {
    fixed: '  s.homeGames += 1;',
    broken: '  s.homeGames += 0;',
    note: 'NEGATIVE CONTROL ON: the ledger never counts a home gate',
  },
  samplemean: {
    fixed: '  const perHome = (crowd * perFan * gateEdge(state)) / 1e6;',
    broken: '  const gateSoFar = s.tickets + s.concessions;\n  const perHome = s.homeGames >= 3\n    ? gateSoFar / s.homeGames\n    : (crowd * perFan) / 1e6;',
    note: 'NEGATIVE CONTROL ON: the projected gate is the average of the gates banked once three are in',
  },
  /* ROUND 626. This is the control section 9 exists for, and it is the exact
     experiment that proved Round 618's headline claim was unverified: multiply
     the expected crowd by 1.10 and every check in this file passed, with the
     drift unchanged (it is a ratio of the estimator against itself) and the
     week 5 income error IMPROVING from 7.4 percent to 3.1, because the
     projection under projects and an over estimated gate cancels the bias.
     Section 9 measures the level against the crowd the engine actually drew,
     so it cannot be fooled that way. */
  gatelevel: {
    fixed: '  return Math.round(cappedDrawMean(lo, hi, ticket * ground * fans, CROWD_CAP));',
    broken: '  return Math.round(cappedDrawMean(lo, hi, ticket * ground * fans, CROWD_CAP) * 1.1);',
    note: 'NEGATIVE CONTROL ON: the expected home crowd is inflated by ten percent',
  },
};
if (CONTROL && !(CONTROL in REWRITES)) {
  console.error(`CM_FINANCES_CONTROL=${CONTROL} is not a control this harness knows`);
  process.exit(1);
}

let failures = 0;
const fail = m => { failures += 1; console.error('  FAIL: ' + m); };
const lf = s => s.replaceAll('\r\n', '\n');
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; };
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);

/* ---- bundle the engine and the desk, regressed when a control is on ---- */
let deskPath = `${ROOT_URL}/src/lib/clubManagerFinances.ts`;
if (CONTROL) {
  const src = lf(fs.readFileSync(path.join(ROOT, 'src/lib/clubManagerFinances.ts'), 'utf8'));
  const { fixed, broken, note } = REWRITES[CONTROL];
  if (!src.includes(fixed)) { console.error(`control cannot run: clubManagerFinances.ts is not in the shape CM_FINANCES_CONTROL=${CONTROL} rewrites`); process.exit(1); }
  deskPath = `${TMP}/clubManagerFinances.${CONTROL}.ts`;
  fs.writeFileSync(deskPath, src.replace(fixed, broken));
  console.log(note);
}
const ENTRY = `${TMP}/clubManagerFinances.entry.mjs`;
const BUNDLE = `${TMP}/clubManagerFinances.bundle.mjs`;
fs.writeFileSync(ENTRY, `
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
export const engine = await import('${ROOT_URL}/src/lib/clubManager.ts');
export const desk = await import('${deskPath}');
export const fac = await import('${ROOT_URL}/src/lib/clubManagerFacilities.ts');
`);
const aliases = [`--alias:@/lib/clubManagerFinances=${deskPath}`, `--alias:@=${ROOT_URL}/src`];
execSync(`"${ROOT}/node_modules/.bin/esbuild" "${ENTRY}" --bundle --format=esm --platform=node --outfile="${BUNDLE}" --log-level=error ${aliases.join(' ')}`, { stdio: 'inherit' });
const mod = await import(pathToFileURL(BUNDLE).href);
const cm = mod.engine;
const fin = mod.desk;
const { startCareer, playNextEntry, finishSeason, startNextSeason, loadCareer, sponsorOffers, signSponsor, fixtureFor } = cm;
const {
  projectFinances, closeLedger, booksOf, ensureBooks, isValidBooks, tickBooks, fanCrowdMult, gateMoodTarget,
  setTicketPolicy, setConcessionTier, sponsorTable, pushSponsor, acceptSponsor, FAN_MOOD_START,
  SPONSOR_PUSH_STEP, BAD_SPONSOR_MULT, BAD_SPONSOR_MOOD,
} = fin;
const { upgradeFacility } = mod.fac;

function makeStream(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* SIM_SEED moves every stream this harness owns, so a threshold can be
   re-measured on a fresh sample on purpose (the seedRandom convention). */
const SEED_OFFSET = (Number(process.env.SIM_SEED) || 0) * 7919;
const withStream = (seed, fn) => {
  const saved = Math.random;
  Math.random = makeStream(seed + SEED_OFFSET);
  try { return fn(); } finally { Math.random = saved; }
};
const clone = s => JSON.parse(JSON.stringify(s));
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* Clubs come off the playable lists, never from memory: startCareer takes
   any name and builds a world around it, and a name that is not in its
   league's list plays the whole season as byes. The floor club is the first
   tier 4 club on the 8m budget floor in the real leagues. */
const { playableClubs, REAL_LEAGUES } = cm;
const floorClub = (() => {
  for (const l of REAL_LEAGUES) for (const c of playableClubs(l.id)) if (c.budget <= 8 && c.tier === 4) return c.name;
  throw new Error('no floor club in the playable lists');
})();
for (const name of ['Real Madrid', 'Manchester City', 'Arsenal', 'Brentford', 'Napoli', 'Ajax', 'Newcastle', 'Everton']) {
  if (!REAL_LEAGUES.some(l => playableClubs(l.id).some(c => c.name === name))) { console.error(`${name} is not a playable club any more`); process.exit(1); }
}
const complete = s => s.week >= s.calendar.length;
// Read the calendar independently of the running ledger and the projection.
// An additional tournament night does not advance wages or sponsorship.
const payrollWeeks = s => s.calendar.slice(0, s.week).filter(entry => !entry.night).length;

/** Plays a season with a passive manager, calling `at(state)` before every entry. */
function playSeason(s, at) {
  let guard = 0;
  while (guard < 120 && s.week < s.calendar.length && !s.sacked) {
    guard++;
    if (at) at(s);
    const r = playNextEntry(s, { skipHalftime: true });
    s = r.state;
    if (r.kind === 'seasonOver') break;
  }
  return s;
}

function checkSums(p, where) {
  const sum = (lines, k) => Math.round(lines.reduce((n, l) => n + l[k], 0) * 100) / 100;
  if (!near(sum(p.income, 'actual'), p.incomeActual, 0.011)) fail(`${where}: income lines to date sum to ${sum(p.income, 'actual')}, total says ${p.incomeActual}`);
  if (!near(sum(p.income, 'projected'), p.incomeProjected, 0.011)) fail(`${where}: projected income lines sum to ${sum(p.income, 'projected')}, total says ${p.incomeProjected}`);
  if (!near(sum(p.spend, 'actual'), p.spendActual, 0.011)) fail(`${where}: spend lines to date sum to ${sum(p.spend, 'actual')}, total says ${p.spendActual}`);
  if (!near(sum(p.spend, 'projected'), p.spendProjected, 0.011)) fail(`${where}: projected spend lines sum to ${sum(p.spend, 'projected')}, total says ${p.spendProjected}`);
  if (!near(p.incomeActual - p.spendActual, p.resultActual, 0.011)) fail(`${where}: result to date is not income minus spend`);
  if (!near(p.incomeProjected - p.spendProjected, p.resultProjected, 0.011)) fail(`${where}: projected result is not income minus spend`);
  for (const l of [...p.income, ...p.spend]) {
    if (!Number.isFinite(l.actual) || !Number.isFinite(l.projected) || l.actual < 0 || l.projected < 0) fail(`${where}: line ${l.id} reads ${l.actual} / ${l.projected}`);
    if (l.projected + 0.011 < l.actual) fail(`${where}: line ${l.id} projects ${l.projected} below the ${l.actual} already on the books`);
  }
}

/* ---------- 1. The line items sum to the totals ---------- */
console.log('1) Every projection and every closed ledger adds up, week after week');
{
  let checked = 0, sacked = 0, finals = 0;
  /* Eight clubs, not four. Every assertion below is per club and unchanged;
     what needed widening is the SAMPLE, because the two guards under the
     loop want 120 weekly projections and two seasons that reach the last
     day, and a season only reaches the last day if the manager is not
     sacked first. Four careers cannot carry that: measured over 125 seeded
     first seasons the manager is sacked in 12.8 percent of them on this
     tree and 10.4 percent on the tree before Rounds 470 to 474, so a fixed
     set of four is one unlucky draw away from red on healthy code, which is
     exactly what the Rounds 470 to 474 merge produced (3 of the 4 sacked,
     115 projections, 1 final, while every sum and every ledger identity in
     the section passed). Eight clubs is the same check on twice the
     evidence. */
  const section1Clubs = ['Real Madrid', 'Manchester City', 'Arsenal', floorClub, 'Everton', 'Napoli', 'Brentford', 'Atlético Madrid'];
  for (const [i, club] of section1Clubs.entries()) {
    withStream(10 + i, () => {
      const end = playSeason(startCareer(club), s => { checkSums(projectFinances(s), `${club} week ${s.week}`); checked++; });
      const c = closeLedger(end);
      if (!near(c.tickets + c.concessions + c.sponsor + c.transferIn + (c.shirts?.paidPence ?? 0) / 100_000_000, c.income, 0.011)) fail(`${club}: closed income does not sum`);
      if (!near(c.playerWages + c.staffWages + c.travel + c.transferOut + c.facilities + c.staffFees, c.spend, 0.011)) fail(`${club}: closed spend does not sum`);
      if (!near(c.income - c.spend, c.result, 0.011)) fail(`${club}: closed result is not income minus spend`);
      if (!complete(end)) { sacked++; return; }
      finals++;
      const p = projectFinances(end);
      if (!near(p.incomeProjected, c.income, 0.011) || !near(p.spendProjected, c.spend, 0.011)) fail(`${club}: with nothing left to play the projection (${p.incomeProjected}/${p.spendProjected}) is not the ledger (${c.income}/${c.spend})`);
    });
  }
  if (checked < 120) fail(`only ${checked} weekly projections checked`);
  if (finals < 2) fail(`only ${finals} seasons reached the last day (${sacked} sacked)`);
  console.log(`   ${checked} weekly projections and ${section1Clubs.length} closed ledgers, every total the sum of its lines; on the ${finals} seasons that reached the last day the final projection equals the ledger (${sacked} sacked early)`);
}

/* ---------- 2. The kitty identity ---------- */
console.log('2) Tickets, food, sponsor and paid shirt net move the kitty; wages stay in the ledger');
{
  for (const [i, club] of ['Real Madrid', 'Manchester City', 'Brentford', 'Napoli'].entries()) {
    withStream(20 + i, () => {
      let s = startCareer(club);
      const start = s.budget;
      s = acceptSponsor(s, 'safe') ?? s;
      const end = playSeason(s);
      const c = closeLedger(end);
      const kittyLines = c.tickets + c.concessions + c.sponsor + c.transferIn + (c.shirts?.paidPence ?? 0) / 100_000_000 - c.transferOut - c.facilities - c.staffFees;
      const moved = end.budget - start;
      if (!near(moved, kittyLines, 0.6)) fail(`${club}: the kitty moved ${moved.toFixed(2)}m, the kitty lines say ${kittyLines.toFixed(2)}m`);
      if (!(c.playerWages > 0 && c.staffWages > 0 && c.travel > 0)) fail(`${club}: the ledger has no running costs (${c.playerWages}/${c.staffWages}/${c.travel})`);
      if (c.weeks !== payrollWeeks(end)) fail(`${club}: ${c.weeks} weeks charged for ${payrollWeeks(end)} weeks over ${end.week} calendar entries`);
      if (c.homeGames + c.awayTrips < Math.floor(c.weeks * 0.6)) fail(`${club}: only ${c.homeGames} home and ${c.awayTrips} away in the ledger over ${c.weeks} weeks`);
      console.log(`   ${club}: kitty ${start.toFixed(1)}m to ${end.budget.toFixed(1)}m (${moved >= 0 ? '+' : ''}${moved.toFixed(2)}m), kitty lines ${kittyLines.toFixed(2)}m; wages ${c.playerWages.toFixed(1)}m, staff ${c.staffWages.toFixed(1)}m, travel ${c.travel.toFixed(2)}m stayed in the ledger over ${c.weeks} weeks, ${c.homeGames} home, ${c.awayTrips} away`);
    });
  }
}

/* ---------- 3. The projection against the season ---------- */
console.log('3) The projection at week N against the closed ledger, over clubs and seeds');
{
  const AT = [5, 15, 30];
  const err = { income: { 5: [], 15: [], 30: [] }, spend: { 5: [], 15: [], 30: [] } };
  /* Round 618: the gate the projection multiplies the certain home games by,
     read back off the tickets and food lines at week 2 and at week 5. It is
     the engine's expected crowd at today's prices, so between those weeks it
     moves only with the fans' mood; the banked average it replaced jumped by
     the luck of three draws the moment the third gate landed. */
  const drift = [];
  const CLUBS = ['Real Madrid', 'Manchester City', 'Arsenal', 'Brentford', 'Napoli', 'Ajax'];
  let runs = 0, sackedRuns = 0;
  for (const [i, club] of CLUBS.entries()) {
    for (let seed = 0; seed < 6; seed++) {
      withStream(1000 + i * 10 + seed, () => {
        const snaps = {};
        const end = playSeason(startCareer(club), s => {
          const week = payrollWeeks(s);
          if ((AT.includes(week) || week === 2) && !snaps[week]) snaps[week] = projectFinances(s);
        });
        /* A sacking ends the season early and the projection was made for a
           season that plays out, so those runs are counted and left out. */
        if (!complete(end)) { sackedRuns++; return; }
        const c = closeLedger(end);
        for (const w of AT) {
          const p = snaps[w];
          if (!p) continue;
          err.income[w].push((p.incomeProjected - c.income) / Math.max(1, c.income));
          err.spend[w].push((p.spendProjected - c.spend) / Math.max(1, c.spend));
        }
        const gateOf = p => {
          if (!p || !(p.homeGamesLeft > 0)) return null;
          const t = p.income.find(l => l.id === 'tickets'), fd = p.income.find(l => l.id === 'concessions');
          return ((t.projected - t.actual) + (fd.projected - fd.actual)) / p.homeGamesLeft;
        };
        const g2 = gateOf(snaps[2]), g5 = gateOf(snaps[5]);
        if (g2 && g5) drift.push(Math.abs(g5 - g2) / g2);
        runs++;
      });
    }
  }
  for (const w of AT) {
    const ai = err.income[w].map(Math.abs), as = err.spend[w].map(Math.abs);
    console.log(`   week ${w}: income error median ${(median(err.income[w]) * 100).toFixed(1)}% (abs median ${(median(ai) * 100).toFixed(1)}%, p90 ${(pct(ai, 0.9) * 100).toFixed(1)}%), spend error median ${(median(err.spend[w]) * 100).toFixed(1)}% (abs median ${(median(as) * 100).toFixed(1)}%, p90 ${(pct(as, 0.9) * 100).toFixed(1)}%) over ${ai.length} runs`);
  }
  console.log(`   ${runs} seasons reached the last day, ${sackedRuns} ended in a sacking and are left out`);
  if (runs < 24) fail(`only ${runs} seasons projected`);
  /* Bands: [abs median, p90] of the relative error, roughly twice the mean
     and 1.6 to 2.2 times the worst of SIM_SEED 0 to 4 measured 2026-09-16
     after Round 618 (see the header) rather than beside them; the spend p90
     at weeks 15 and 30 kept from 2026-09-05. */
  const BAND = { income: { 5: [0.15, 0.24], 15: [0.16, 0.24], 30: [0.05, 0.10] }, spend: { 5: [0.005, 0.025], 15: [0.005, 0.02], 30: [0.005, 0.01] } };
  for (const w of AT) {
    for (const side of ['income', 'spend']) {
      const abs = err[side][w].map(Math.abs);
      const [med, p90] = BAND[side][w];
      if (!(median(abs) <= med)) fail(`week ${w} ${side}: abs median error ${(median(abs) * 100).toFixed(1)}% is over the ${med * 100}% band`);
      if (!(pct(abs, 0.9) <= p90)) fail(`week ${w} ${side}: p90 error ${(pct(abs, 0.9) * 100).toFixed(1)}% is over the ${p90 * 100}% band`);
    }
  }
  /* Round 618: the projected gate is a forecast, not a running average. Measured on the
     expectation (SIM_SEED 0 to 4, 2026-09-16): abs median 0.2 to 0.3 percent and p90 0.4 to 0.5 percent over five seeds, so the band is 1 percent, twice the worst seed. Under the samplemean control
     the banked average takes over at the third gate and this goes red. */
  console.log(`   the projected gate at week 5 against week 2: abs median ${(median(drift) * 100).toFixed(1)}%, p90 ${(pct(drift, 0.9) * 100).toFixed(1)}% over ${drift.length} runs`);
  if (drift.length < 20) fail(`only ${drift.length} runs had a projected gate at both week 2 and week 5`);
  if (!(pct(drift, 0.9) <= 0.01)) fail(`the projected gate moved ${(pct(drift, 0.9) * 100).toFixed(1)}% at the p90 between week 2 and week 5, over the ${0.01 * 100}% band`);
  /* And the income projection tightens as the season goes on, which is the whole point of projecting from actuals.
     Spend is not held to that comparison since 2026-09-15. Its week 5 residual is small and mostly one club's
     wage bill moving during the season (the week 5 p90 of 1.1 to 1.6 percent is Manchester City over projecting
     spend with no European tie in sight). Its week 30 residual is a different number: the away leg of a European
     semi final or final not yet drawn, at Europe's travel rate, 0.3 to 0.4 percent of a season's spend when it
     happens, and on some clubs out of Europe an over projection of about 0.4 to 0.5 percent whose cause is not
     traced. Whether the week 30 median landed on those or on zero depended on how many of the sampled clubs
     carried a residual, not on the desk, so the rule was a coin toss on the sample. The spend claim is the band
     above instead: within half a percent at the median from week 5 on. */
  const tight = side => median(err[side][30].map(Math.abs)) <= median(err[side][5].map(Math.abs));
  if (!tight('income')) fail('the income projection is no tighter at week 30 than at week 5');
}

/* ---------- 4. Prices, the fans and the board ---------- */
console.log('4) Prices move the fans and the board by the numbers the desk prints');
{
  const s = startCareer('Everton');
  const b = booksOf(s);
  if (b.fanMood !== FAN_MOOD_START) fail(`a fresh save opens on ${b.fanMood} mood, not ${FAN_MOOD_START}`);
  if (fanCrowdMult(s) !== 1) fail(`a fresh save's crowd multiplier is ${fanCrowdMult(s)}, not exactly 1`);
  if (gateMoodTarget(s) !== FAN_MOOD_START) fail(`a fresh save's mood target is ${gateMoodTarget(s)}`);
  const conf = s.boardConfidence;
  const fair = setTicketPolicy(s, 0);
  if (!near(booksOf(fair).fanMood, b.fanMood + 3, 0.001)) fail(`fair tickets moved the fans ${booksOf(fair).fanMood - b.fanMood}, promised +3`);
  if (fair.boardConfidence !== conf - 1) fail(`fair tickets moved the board ${fair.boardConfidence - conf}, promised -1`);
  const prem = setTicketPolicy(s, 2);
  if (!near(booksOf(prem).fanMood, b.fanMood - 4, 0.001)) fail(`premium tickets moved the fans ${booksOf(prem).fanMood - b.fanMood}, promised -4`);
  if (prem.boardConfidence !== conf + 1) fail(`premium tickets moved the board ${prem.boardConfidence - conf}, promised +1`);
  const same = setTicketPolicy(s, 1);
  if (booksOf(same).fanMood !== b.fanMood || same.boardConfidence !== conf) fail('setting the price you already had moved something');
  if (booksOf(s).fanMood !== b.fanMood) fail('setTicketPolicy mutated the state it was handed');
  const cheap = setConcessionTier(s, 0);
  if (!near(booksOf(cheap).fanMood, b.fanMood + 2, 0.001) || cheap.boardConfidence !== conf) fail('cheap food did not move the fans +2 and the board 0');
  const dear = setConcessionTier(s, 2);
  if (!near(booksOf(dear).fanMood, b.fanMood - 3, 0.001) || dear.boardConfidence !== conf) fail('premium food did not move the fans -3 and the board 0');
  const drift = (st, weeks) => { const c = clone(st); for (let i = 0; i < weeks; i++) tickBooks(c); return c; };
  const warm = setConcessionTier(setTicketPolicy(s, 0), 0);
  const cold = setConcessionTier(setTicketPolicy(s, 2), 2);
  const warmT = gateMoodTarget(warm), coldT = gateMoodTarget(cold);
  if (warmT !== FAN_MOOD_START + 13) fail(`fair tickets and cheap food put the target on ${warmT}, designed ${FAN_MOOD_START + 13}`);
  if (coldT !== FAN_MOOD_START - 14) fail(`premium everything put the target on ${coldT}, designed ${FAN_MOOD_START - 14}`);
  const w12 = drift(warm, 12), c12 = drift(cold, 12);
  const wm = booksOf(w12).fanMood, cmood = booksOf(c12).fanMood;
  if (!(wm > booksOf(warm).fanMood + 5 && wm <= warmT)) fail(`twelve warm weeks took the mood to ${wm} against a target of ${warmT}`);
  if (!(cmood < booksOf(cold).fanMood - 5 && cmood >= coldT)) fail(`twelve cold weeks took the mood to ${cmood} against a target of ${coldT}`);
  const floor = { ...s, books: { ...booksOf(s), fanMood: 0 } };
  const ceil = { ...s, books: { ...booksOf(s), fanMood: 100 } };
  if (!near(fanCrowdMult(floor), 0.9, 0.0001) || !near(fanCrowdMult(ceil), 1.1, 0.0001)) fail(`the crowd multiplier runs ${fanCrowdMult(floor)} to ${fanCrowdMult(ceil)}, designed 0.9 to 1.1`);
  const winning = { ...s, form: ['W', 'W', 'W', 'W', 'W'] };
  const losing = { ...s, form: ['L', 'L', 'L', 'L', 'L'] };
  if (gateMoodTarget(winning) !== FAN_MOOD_START + 10 || gateMoodTarget(losing) !== FAN_MOOD_START - 10) fail(`five wins and five defeats put the target on ${gateMoodTarget(winning)} and ${gateMoodTarget(losing)}`);
  console.log(`   fresh save 50 mood, crowd x1; fair tickets +3 fans -1 board, premium -4 fans +1 board, cheap food +2, premium food -3; twelve weeks warm ${wm} (target ${warmT}), cold ${cmood} (target ${coldT}); crowd x0.9 to x1.1; five wins +10 on the target`);
}

/* ---------- 5. The sponsor desk ---------- */
console.log('5) Four offers, a six percent push, a brand that walks, and a signing that pays the pushed figure');
{
  const s = startCareer('Brentford');
  const table = sponsorTable(s);
  const good = table.filter(o => o.rep === 'good');
  const bad = table.find(o => o.rep === 'bad');
  if (table.length !== 4 || good.length !== 3 || !bad) fail(`the desk holds ${table.length} offers, ${good.length} good`);
  const safe = table.find(o => o.id === 'safe');
  if (!safe || !bad) fail('no safe or bad offer to compare');
  else if (!near(bad.perSeason, Math.round(safe.perSeason * BAD_SPONSOR_MULT * 10) / 10, 0.011)) fail(`the bad brand pays ${bad.perSeason}, the safe cheque is ${safe.perSeason}, designed x${BAD_SPONSOR_MULT}`);
  if (!table.every(o => o.reach === 'local' || o.reach === 'global')) fail('an offer has no reach');
  if (!table.some(o => o.reach === 'local') || !table.some(o => o.reach === 'global')) fail('the desk is all local or all global');
  if (JSON.stringify(sponsorTable(s)) !== JSON.stringify(table)) fail('the same club drew two different desks');
  const engineOffers = sponsorOffers(s);
  for (const o of good) {
    const e = engineOffers.find(x => x.id === o.id);
    if (!e || e.perSeason !== o.perSeason || e.brand !== o.brand) fail(`${o.id}: the desk's offer differs from the engine's before any push`);
  }
  if (new Set(table.map(o => o.brand)).size !== 4) fail('two offers share a brand');
  /* Push once: six percent up. Push until the brand walks. */
  const once = pushSponsor(s, 'safe');
  const after1 = sponsorTable(once).find(o => o.id === 'safe');
  if (!after1 || !near(after1.perSeason, Math.round(safe.perSeason * (1 + SPONSOR_PUSH_STEP) * 10) / 10, 0.011)) fail(`one push took the safe offer to ${after1?.perSeason}, expected six percent over ${safe.perSeason}`);
  if (after1 && after1.pushed !== 1) fail('the push was not counted');
  if (sponsorTable(s).find(o => o.id === 'safe').pushed !== 0) fail('pushSponsor mutated the state it was handed');
  let st = s, walkedAt = 0, guard = 0;
  while (guard++ < 6) {
    const next = pushSponsor(st, 'safe');
    if (!next) break;
    st = next;
    if (!sponsorTable(st).some(o => o.id === 'safe')) { walkedAt = guard; break; }
  }
  if (!walkedAt) fail('six pushes never walked the brand');
  else if (walkedAt !== safe.ceilingRounds + 1) fail(`the brand walked on push ${walkedAt}, its ceiling was ${safe.ceilingRounds} pushes`);
  if (!booksOf(st).walked.includes('safe')) fail('the walked brand is not on the books');
  if (pushSponsor(st, 'safe') !== null) fail('a walked brand took another push');
  if (sponsorTable(st).length !== 3) fail(`after the walk ${sponsorTable(st).length} offers remain, expected 3`);
  /* Sign after a push: the pushed figure lands in the kitty and the ledger. */
  const pushed = sponsorTable(once).find(o => o.id === 'safe');
  const before = once.budget;
  const signed = acceptSponsor(once, 'safe');
  if (!signed) fail('could not sign a pushed offer');
  else {
    if (!near(signed.budget - before, pushed.perSeason, 0.011)) fail(`signing paid ${(signed.budget - before).toFixed(2)}, the desk said ${pushed.perSeason}`);
    if (signed.sponsor?.perSeason !== pushed.perSeason) fail('the deal on the wall is not the pushed figure');
    if (signed.sponsor?.rep !== 'good' || !signed.sponsor?.reach) fail('the deal lost its reputation or reach');
    if (!near(booksOf(signed).season.sponsor, pushed.perSeason, 0.011)) fail('the ledger did not record the sponsor money');
    if (acceptSponsor(signed, 'performance') !== null) fail('a club signed two sponsors');
    if (pushSponsor(signed, 'performance') !== null) fail('a club with a deal pushed an offer');
  }
  if (acceptSponsor(s, 'not-an-offer') !== null) fail('an unknown offer id signed something');
  /* The bad brand. */
  const conf = s.boardConfidence, mood = booksOf(s).fanMood;
  const dirty = acceptSponsor(s, 'bad');
  if (!dirty) fail('could not sign the bad brand');
  else {
    if (dirty.sponsor?.rep !== 'bad') fail('the bad deal is not marked bad');
    if (!near(booksOf(dirty).fanMood, mood - 6, 0.001)) fail(`the bad brand moved the fans ${booksOf(dirty).fanMood - mood}, promised -6`);
    if (dirty.boardConfidence !== conf + 1) fail(`the bad brand moved the board ${dirty.boardConfidence - conf}, promised +1`);
    if (gateMoodTarget(dirty) !== gateMoodTarget(s) + BAD_SPONSOR_MOOD) fail(`the bad shirt moved the mood target ${gateMoodTarget(dirty) - gateMoodTarget(s)}, designed ${BAD_SPONSOR_MOOD}`);
    if (!near(dirty.budget - s.budget, bad.perSeason, 0.011)) fail('the bad brand did not pay what it said');
  }
  /* The engine's own three shape signing still works beside the desk. */
  if (!signSponsor(s, 'long')) fail('the engine\'s own signSponsor stopped working');
  console.log(`   Brentford: safe ${safe.perSeason}m (${safe.reach}), bad ${bad.perSeason}m; one push ${after1?.perSeason}m, walked on push ${walkedAt} (ceiling ${safe.ceilingRounds}); a bad shirt is -6 fans, +1 board, ${BAD_SPONSOR_MOOD} on the target`);
}

/* ---------- 6. Old saves and wreckage ---------- */
console.log('6) A save from before the desk, and a mangled block, both open fresh books and play');
{
  const base = startCareer('Newcastle');
  const WRECK = ['garbage', '{"v":1,"fan', 42, {}, null, [], { v: 99 }, { v: 1, concessionTier: 3, fanMood: 50, season: {}, lastSeason: null, pushed: {}, walked: [] }, { v: 1, concessionTier: 1, fanMood: 500, season: {}, lastSeason: null, pushed: {}, walked: [] }];
  for (const w of WRECK) {
    if (isValidBooks(w)) fail(`wreckage ${JSON.stringify(w)} passed as valid`);
    const s = { ...clone(base), books: w };
    const b = ensureBooks(s);
    if (!isValidBooks(b) || b.fanMood !== FAN_MOOD_START || b.concessionTier !== 1 || b.season.weeks !== 0) fail(`wreckage ${JSON.stringify(w)} repaired to ${JSON.stringify(b).slice(0, 80)}`);
  }
  const old = { ...clone(base), books: undefined };
  /* Every match the season played, judged on the state it was played from: a
     call to playNextEntry consumes the weeks the club is not involved in and
     then at most one match of its own, so each consumed entry is read off the
     state before the call. The ledger must hold exactly these. */
  let homePlayed = 0, awayPlayed = 0;
  const played = withStream(31, () => {
    let s = old, guard = 0;
    while (guard < 120 && s.week < s.calendar.length && !s.sacked) {
      guard++;
      const before = s;
      const r = playNextEntry(s, { skipHalftime: true });
      s = r.state;
      for (let w = before.week; w < s.week; w++) {
        const fx = fixtureFor(before, before.calendar[w]);
        if (fx?.home === true) homePlayed++;
        else if (fx?.home === false) awayPlayed++;
      }
      if (r.kind === 'seasonOver') break;
    }
    return s;
  });
  const c = closeLedger(played);
  /* Filled means every week played was charged and every match went in: the ledger's home gates and away
     trips equal the fixtures the season really played at home and away (a neutral final is neither). Until
     2026-09-15 this wanted five home gates, which hung on the fixture list rather than on the books: a club's
     shuffled slot can send it away for its first fifteen league rounds (roundPairs, see the header), so on
     SIM_SEED=0 and 4 a season a sacking cut short at week 17 or 21 held one home gate with the books exactly
     right, and the check was red on a healthy desk. */
  if (!(c.weeks === payrollWeeks(played) && c.playerWages > 0 && c.homeGames === homePlayed && c.awayTrips === awayPlayed)) fail(`an old save's ledger did not fill (${c.weeks} weeks of ${payrollWeeks(played)}, ${c.homeGames} home gates for ${homePlayed} home fixtures, ${c.awayTrips} away trips for ${awayPlayed} away fixtures, ${c.playerWages}m wages)`);
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  store.set('dukb-club-manager-save', JSON.stringify({ ...played, books: 'garbage' }));
  const loaded = loadCareer();
  if (!loaded) fail('a save with a garbage books block refused to load');
  else if (!isValidBooks(loaded.books)) fail('loadCareer handed back an invalid books block');
  /* The summer. */
  const warm = setTicketPolicy(played, 0);
  const { state: closed } = withStream(32, () => finishSeason(warm));
  const stay = withStream(33, () => startNextSeason(closed));
  const sb = booksOf(stay);
  if (!sb.lastSeason) fail('staying did not close the ledger into lastSeason');
  else if (!near(sb.lastSeason.income, closeLedger(closed).income, 0.011)) fail('lastSeason is not the season just closed');
  if (sb.season.weeks !== 0 || sb.season.tickets !== 0) fail('the new season opened with an old ledger');
  if (sb.fanMood !== booksOf(closed).fanMood) fail('the fans did not carry over a stay');
  if (sb.concessionTier !== booksOf(closed).concessionTier) fail('the food price did not carry over a stay');
  const moved = withStream(34, () => startNextSeason(closed, 'Ajax'));
  if (moved.clubName === 'Ajax' && moved.books !== undefined) fail('the manager took the books to Ajax in a suitcase');
  /* And a sponsor's summer money lands in the NEW season's ledger. */
  const withDeal = acceptSponsor(clone(closed), 'safe');
  if (withDeal) {
    const next = withStream(35, () => startNextSeason(withDeal));
    const deal = withDeal.sponsor;
    if (!near(booksOf(next).season.sponsor, deal.perSeason, 0.011)) fail(`the summer's sponsor money reads ${booksOf(next).season.sponsor} in the new ledger, the deal pays ${deal.perSeason}`);
  } else fail('could not sign a deal at the season end');
  const probe = { ...clone(base), books: undefined };
  booksOf(probe);
  if (probe.books !== undefined) fail('booksOf wrote into the state it was handed');
  console.log(`   ${WRECK.length} wreckages repaired to fresh books; an old save filled ${c.weeks} weeks, ${c.homeGames} home gates for ${homePlayed} home fixtures, ${c.awayTrips} away trips for ${awayPlayed}, ${c.playerWages.toFixed(1)}m wages; garbage loads; stay closes and carries, move drops; summer sponsor money lands in the new ledger`);
}

/* ---------- 7. Words match code ---------- */
console.log('7) The kitty is never written from a wage or a travel figure, and the screen says so');
{
  const strip = s => lf(s).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const desk = strip(fs.readFileSync(deskPath, 'utf8'));
  const engine = strip(fs.readFileSync(path.join(ROOT, 'src/lib/clubManager.ts'), 'utf8'));
  const leaks = [];
  for (const [name, src] of [['clubManagerFinances.ts', desk], ['clubManager.ts', engine]]) {
    for (const line of src.split('\n')) {
      if (/\bbudget\s*(=|\+=|-=)/.test(line) && /wageBill|staffWagesWeekly|travelCost|playerWages|staffWages/.test(line)) leaks.push(`${name}: ${line.trim()}`);
    }
  }
  for (const l of leaks) fail(`the kitty is written from a running cost: ${l}`);
  const screen = lf(fs.readFileSync(path.join(ROOT, 'src/components/club-manager/FinancesScreen.tsx'), 'utf8'));
  if (!/never leave the kitty/.test(screen)) fail('the finances screen no longer says wages and travel never leave the kitty');
  const guide = lf(fs.readFileSync(path.join(ROOT, 'src/data/gameContent/clubManagement.ts'), 'utf8'));
  if (!/never leave the transfer kitty/.test(guide)) fail('the guide no longer says wages and travel never leave the transfer kitty');
  const DASH = /[–—]/;
  for (const [name, src] of [['clubManagerFinances.ts', desk], ['clubManagerFacilities.ts', lf(fs.readFileSync(path.join(ROOT, 'src/lib/clubManagerFacilities.ts'), 'utf8'))], ['FinancesScreen.tsx', screen], ['FacilitiesScreen.tsx', lf(fs.readFileSync(path.join(ROOT, 'src/components/club-manager/FacilitiesScreen.tsx'), 'utf8'))]]) {
    if (DASH.test(src)) fail(`a dash in ${name}`);
  }
  console.log(`   0 kitty writes from a running cost across the desk and the engine; the screen and the guide both say so; no dashes in the four new files`);
}

/* ROUND 626: THE GATE ESTIMATOR IS HELD TO THE LEVEL OF THE ENGINE'S OWN DRAW.
   Round 618's whole claim is that the projected gate is the crowd the engine
   expects. Nothing checked that. The only thing it added was the week 2 against
   week 5 drift, which is the estimator divided by itself, so multiplying
   expectedHomeCrowd by any constant leaves it exactly unchanged: it tests
   stability and never level. The income band cannot catch it either, because
   the projection systematically under projects, so an over estimated gate
   cancels the bias rather than exposing it.

   Proved before this section was written: multiplying the return of
   expectedHomeCrowd by 1.10 left the harness printing PASS, with drift
   unchanged and the week 5 income error IMPROVING from 7.4 percent to 3.1. The
   harness's own numbers got better as the estimator got worse, which is the
   worst possible failure mode: the next person to re-measure the bands would
   read a broken estimator as an improvement and tighten around it. It also
   meant cappedDrawMean, the clipped mean arithmetic that is the part of Round
   618 which actually changes the number, had no check and no control anywhere.

   HOW THE ACTUAL CROWD IS RECOVERED without a second copy of the crowd model.
   matchAttendance is not exported, but concession income is linear in
   attendance (noteHomeGate books attendance times concessionPerFan over 1e6,
   and the min against the gate never binds because a ticket costs more than a
   pie), so the season's mean attendance comes straight back out of the books
   the engine wrote. The expectation is averaged over the same season, because
   fan mood moves the crowd during it and comparing a season average against a
   single opening week reading would measure the mood drift rather than the
   estimator. */
console.log('9) the projected gate is the level of the crowd the engine actually draws');
{
  const CLUBS_L = ['Real Madrid', 'Manchester City', 'Arsenal', 'Brentford', 'Napoli', 'Ajax'];
  const errs = [];
  let skipped = 0;
  for (let i = 0; i < CLUBS_L.length; i += 1) {
    for (let seed = 0; seed < 5; seed += 1) {
      withStream(5000 + i * 31 + seed * 7, () => {
        const exps = [];
        const end = playSeason(startCareer(CLUBS_L[i]), s => { exps.push(fin.expectedHomeCrowd(s)); });
        if (!complete(end) || !exps.length) { skipped += 1; return; }
        const b = booksOf(end).season;
        if (!(b.homeGames > 0) || !(b.concessions > 0)) { skipped += 1; return; }
        const perFan = fin.concessionPerFan(end);
        if (!(perFan > 0)) { skipped += 1; return; }
        const actualMean = (b.concessions * 1e6) / (b.homeGames * perFan);
        const expectedMean = mean(exps);
        errs.push((expectedMean - actualMean) / actualMean);
      });
    }
  }
  const abs = errs.map(Math.abs);
  console.log(`   ${errs.length} seasons, ${skipped} skipped: expectation against the crowd actually drawn, median ${(median(errs) * 100).toFixed(1)}%, abs median ${(median(abs) * 100).toFixed(1)}%, p90 ${(pct(abs, 0.9) * 100).toFixed(1)}%`);
  if (errs.length < 20) fail(`only ${errs.length} seasons produced a comparable gate level`);
  /* Bands from measured headroom on this branch, not from a number that felt
     right. A season is about nineteen home games, so the sample mean carries
     real spread of its own and the band has to sit above that without leaving
     room for the 10 percent error the control plants. */
  if (!(median(abs) <= 0.06)) fail(`the projected gate is ${(median(abs) * 100).toFixed(1)}% off the crowd the engine actually draws at the median, over the 6% band, so it is not the engine's expectation`);
  if (!(pct(abs, 0.9) <= 0.09)) fail(`the projected gate is ${(pct(abs, 0.9) * 100).toFixed(1)}% off the drawn crowd at the p90, over the 9% band`);
}

console.log('');
if (failures > 0) {
  console.error(`simClubManagerFinances: ${failures} failure${failures === 1 ? '' : 's'}`);
  process.exit(1);
}
console.log('simClubManagerFinances: PASS. The books add up, the projection lands, prices move the fans and the board, and the sponsor desk pays what it says.');
