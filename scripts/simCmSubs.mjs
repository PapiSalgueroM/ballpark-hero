/* Round 1331: five changes in three stoppages where the league and season really had them, three before.

   Bundles the real engine (src/lib/clubManager.ts) the way simCmQuickSubs does and plays it. Sections,
   chosen with --part=a,b (default: every section this file holds):
     ledger    scripts/data/cmSubsRuleSources.json has two sources on two hosts for every law line and
               every league fact, none on a wiki host, each dated and quoted; the module's rows equal
               the ledger's.
     rule      through changeLive: a 2005-06 Everton match takes a third change and refuses a fourth;
               a 2026-27 Liverpool match takes two at half time, then one each at 60, 70 and 80, and
               refuses a sixth; with one change at the break and three stoppages used, a change at a
               fourth minute is refused but a second change at the third stoppage's minute is taken; a
               change at 45 and its board is in play and uses a stoppage (the interval starts at 46); the
               season read is the world's start year: a 2020 era Premier League career plays three in its
               2021-22 season and five in its 2022-23 one.
     double    two changes at the break before extra time, after the last stoppage, with a reload.
     extratime the break before extra time is free for my changes: a 2026-27 Arsenal knockout second leg,
               one change at half time and three in play at 60, 70 and 80; on SUBS_ET_NIGHTS nights that
               go to extra time a change at the break (90) is taken and one at 95 refused.
     cutover   the Hot Seat daily the day before HOT_SEAT_RULES_FROM plays the base rules, the daily ON
               that date the current ones.
     oppextratime  the same knockout night on SUBS_ET_SEEDS seeds: the other dugout's unused changes carry
               on into extra time (the break before it is free), at least ET_MIN a night.
     opponent  over a quick sim fleet (2026-27 Liverpool, Barcelona and Bayern on the current rules and
               again on the base rules, 2005-06 Everton and 2015-16 Real Madrid; SUBS_SEEDS seeds of
               SUBS_MATCHES matches each), the other dugout never passes its rule's changes or stoppages,
               and under five makes more changes than on the base rules by at least OPP_GAP.
     coach     over the same fleet, the quick sim coach never passes the rule, writes no stoppage mark
               under three, and keeps a change and a stoppage back with every change he makes for legs;
               prints his mean changes a match under each rule (no real world average is claimed).
     press     over a quick sim fleet, every bigGame or derby question asked at a whistle names the next
               fixture's opponent (a second meeting with the same club is allowed), and every bigGame one
               ("on paper are a level above you") is true of that fixture by the engine's own matchEdge,
               over that fleet and a wider bigGame fleet (SUBS_EDGE_SEEDS seeds); the 2026-10-12 Hot Seat
               daily at Westerlo still asks about Cercle Brugge (it is dated before the rules), and a stamped
               free run on its seed asks about Gent. Prints the count of each question kind, and the base's
               beside it when SUBS_BASE is set.
               Round 1600 (2026-10-30): a question counts as asked at a whistle only when its id is new
               there. The engine hands back a fresh copy of the state on every call, so the old test (not
               the same object as the one pending before) let a question asked when the January window
               opened, still pending at the next whistle, through as a whistle question: on the age world
               Brentford's window question at seed 9211 was "Arsenal on paper are a level above you", true
               of Arsenal when it was asked (the next match then) and judged against Brighton, the match
               after (probe r1600-pp). And the free run plays on the curve 1 view, the world the 2026-10-12
               daily is dealt on (dated before CM_DAILY_NEW_NUMBERS_FROM), so the two runs differ in their
               rules alone, as they did before the flip; the free run on today's world is printed, not
               asserted (it asks the sack question there, which comes before a big game).
   With SUBS_BASE=<a checkout of the commit this branch started from> three more run (the default then):
     legacy    Everton 2005-06, Barcelona 2015-16 and Liverpool 2026-27 (quick sims with the coach and with
               noCoach) and two Hot Seat style careers, seeds 0 to SUBS_LEGACY_SEEDS-1, SUBS_LEGACY_SEASONS
               seasons, matchRules 'base' on the head side only: every save byte (that key taken off) and
               the count of draws equal to the base engine's.
     three     the 2005-06 and 2015-16 careers on the current rules, the press read put back to the old
               week in memory: equal to the base byte for byte (the rule table changes nothing in three).
     hotseat   the 30 dailies before HOT_SEAT_RULES_FROM (2026-09-24 on) play the base rules and replay
               exactly as on the base; a free run saved without the stamp too; the career carried on to
               Club Manager carries no matchRules.

   Controls (SUBS_CONTROL=<name>), each asserting its anchor is present first and printing how many
   checks it turned red; a control that fires nothing is a failed run:
     onesource  one league fact loses a source in memory: ledger red.
     oldcap     the rule answers three everywhere (the plan's control): the 2026 checks red.
     nostops    the stoppage check off: rule red.
     htstop     half time counts as a stoppage: rule red.
     ht45       a change at 45 counts as the interval: rule red.
     yearplus   the rule read with the season's end year: rule red.
     etbreak    the break before extra time costs a stoppage: extratime red.
     cutover    the cutover day itself plays the base rules: cutover red.
     pressedge  the bigGame edge judged against the match just played (no fixture handed in): press red.
     etfrozen   the break before extra time is not free for the other dugout: oppextratime red.
     opproom    the other dugout's room back to MAX_HALFTIME_SUBS less the changes made: opponent red.
     coachall   the coach keeps nothing back (his three keep back lines opened): coach red.
     pressold   the press at the whistle reads the match just played again: press red.
     legacyleak matchRuleOf ignores matchRules: legacy red (needs SUBS_BASE).
     pressnew   the base rules' press reads the next week too: legacy red (needs SUBS_BASE).
     nodate     rulesOf ignores HOT_SEAT_RULES_FROM: hotseat red on every date (needs SUBS_BASE).

   Exit 0 green, 1 red or a control fired, 2 could not run, 3 a control did not fire. */
import './lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE = 'src/lib/clubManager.ts';
const LEDGER = 'scripts/data/cmSubsRuleSources.json';
const CONTROL = process.env.SUBS_CONTROL ?? '';
const partArg = process.argv.find(a => a.startsWith('--part='));
const HS_FILE = 'src/lib/managerHotSeat.ts';
/* The base arm's sections run only with SUBS_BASE, a checkout of the commit this branch started from. */
const BASE_PARTS = ['legacy', 'three', 'hotseat'];
const ALL_PARTS = ['ledger', 'rule', 'extratime', 'cutover', 'oppextratime', 'opponent', 'coach', 'press', 'double', ...(process.env.SUBS_BASE ? BASE_PARTS : [])];
/** The engine sections past rule register here as they are defined below. */
const SECTIONS = {};

const CONTROLS = {
  onesource: { part: 'ledger' },
  oldcap: { part: 'rule', from: '  return subsRuleFor(subsLeagueBase(careerLeagueOf(career).id), worldYear(career));', to: '  return { subs: MAX_SUBS, stops: null, partial: false };' },
  nostops: { part: 'rule', from: '  if (inPlay && !sharesStop(live, m, p) && stopsUsed(live) >= rule.stops!) return false;', to: '' },
  htstop: { part: 'rule', from: '  if (!live.h2Drawn && minute >= 46) return true;', to: '  if (false) return true;' },
  ht45: { part: 'rule', from: '  if (!live.h2Drawn && minute >= 46) return true;', to: '  if (!live.h2Drawn && minute >= 45) return true;' },
  yearplus: { part: 'rule', from: '  return subsRuleFor(subsLeagueBase(careerLeagueOf(career).id), worldYear(career));', to: '  return subsRuleFor(subsLeagueBase(careerLeagueOf(career).id), worldYear(career) + 1);' },
  etbreak: { part: 'extratime', from: '  return !!live.et && minute === live.et.from && !(plus && plus > 0);', to: '  return false;' },
  cutover: { part: 'cutover', file: HS_FILE, from: "  if (setup.daily) return setup.daily < HOT_SEAT_RULES_FROM ? 'base' : undefined;", to: "  if (setup.daily) return setup.daily <= HOT_SEAT_RULES_FROM ? 'base' : undefined;" },
  pressedge: { part: 'press', from: '    const edge = matchEdge(state, fromWeek === undefined ? undefined : fx);', to: '    const edge = matchEdge(state);' },
  etfrozen: { part: 'oppextratime', from: '  if (stopsLeft !== null && stopsLeft <= 0 && !etBreak) return made;', to: '  if (stopsLeft !== null && stopsLeft <= 0) return made;' },
  legacyleak: { part: 'legacy', from: "  if (career.matchRules === 'base') return { subs: MAX_SUBS, stops: null, partial: false };", to: '' },
  pressnew: { part: 'legacy', from: "  maybeAskPress(state, state.matchRules === 'base' ? undefined : live.week + 1);", to: '  maybeAskPress(state, live.week + 1);' },
  pressold: { part: 'press', from: "  maybeAskPress(state, state.matchRules === 'base' ? undefined : live.week + 1);", to: '  maybeAskPress(state);' },
  nodate: { part: 'hotseat', file: HS_FILE, from: "  if (setup.daily) return setup.daily < HOT_SEAT_RULES_FROM ? 'base' : undefined;", to: '  if (setup.daily) return undefined;' },
  opproom: { part: 'opponent', from: '  const room = rule.subs - made.length;', to: '  const room = MAX_HALFTIME_SUBS - made.length;' },
  coachall: { part: 'coach', patches: [
    ['    if (live.subsUsed >= rule.subs - 1 || (live.minute ?? 0) > at || benchFor(state).length < 2) return false;',
      '    if (live.subsUsed >= rule.subs || (live.minute ?? 0) > at || benchFor(state).length < 2) return false;'],
    ['    if (rule.stops !== null && (stopsLeftOf(state) ?? 0) - (isBreakChange(live, at) || sharesStop(live, at) ? 0 : 1) < 1) return false;',
      '    if (rule.stops !== null && (stopsLeftOf(state) ?? 0) - (isBreakChange(live, at) || sharesStop(live, at) ? 0 : 1) < 0) return false;'],
    ['if (state.live!.subsUsed >= rule.subs - 1 || (rule.stops !== null', 'if (state.live!.subsUsed >= rule.subs || (rule.stops !== null'],
  ] },
};
if (CONTROL && !CONTROLS[CONTROL]) { console.log(`unknown control ${CONTROL}`); process.exit(2); }
const PARTS = CONTROL ? [CONTROLS[CONTROL].part] : partArg ? partArg.slice(7).split(',') : ALL_PARTS;

/** Every draw any seeded call made, so two engines can be held to the same count. */
export const DRAWS = { n: 0 };
export function withSeed(seed, fn) {
  const previous = Math.random, previousNow = Date.now;
  Date.now = () => 1791302400000;
  let a = seed >>> 0;
  Math.random = () => {
    DRAWS.n += 1;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try { return fn(); } finally { Math.random = previous; Date.now = previousNow; }
}

const results = [];
function check(part, name, ok, detail = '') {
  results.push({ part, name, ok: !!ok });
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${part}] ${name}${detail ? ` (${detail})` : ''}`);
}

const require = createRequire(import.meta.url);
/** Manager Hot Seat, bundled with each engine (the engine module is the key). */
const HS = new WeakMap();
/** Round 1600: runs a stretch of calls on the curve 1 view of each engine's bundle (src/data/clubManagerWorldRosters.ts
 *  onCurve1View), or as they are on a src tree from before the view. */
const VIEW = new WeakMap();
const setView = mod => VIEW.set(mod.cm, mod.onCurve1View ? fn => mod.onCurve1View(mod.CM_CURVE1_VIEW, fn) : fn => fn());
/** Where each engine bundle was written, so a fresh copy of it can be loaded. */
const OUT = new WeakMap();
/** The engine (src/lib/clubManager.ts as `text`) bundled with Manager Hot Seat beside it. `srcRoot` is the
 *  src tree everything else comes from (SUBS_BASE's for the base arm); `hsText` a patched Hot Seat file. */
async function bundleEngine(text, name, folder, { srcRoot = path.join(root, 'src'), hsText = null } = {}) {
  const output = path.join(folder, `${name}.cjs`);
  const entry = path.join(folder, `${name}-entry.ts`);
  // Keep the engine at its original path. Its relative imports must come
  // from the same checkout as its @ imports, even in a control run.
  srcRoot = path.resolve(srcRoot);
  const alias = { '@': srcRoot };
  const overrides = new Map([[path.join(srcRoot, 'lib/clubManager.ts'), text]]);
  if (hsText !== null) overrides.set(path.join(srcRoot, 'lib/managerHotSeat.ts'), hsText);
  const plugins = [{
    name: 'manager-source',
    setup(bundle) {
      bundle.onLoad({ filter: /(?:clubManager|managerHotSeat)\.ts$/ }, ({ path: file }) => {
        const contents = overrides.get(file);
        if (contents !== undefined) return { contents, loader: 'ts', resolveDir: path.dirname(file) };
      });
    },
  }];
  const view = existsSync(path.join(srcRoot, 'data', 'clubManagerCurve1View.ts'))
    ? "export { onCurve1View } from '@/data/clubManagerWorldRosters';\nexport { CM_CURVE1_VIEW } from '@/data/clubManagerCurve1View';\n" : '';
  await writeFile(entry, "export * as cm from '@/lib/clubManager';\nexport * as hs from '@/lib/managerHotSeat';\n" + view);
  await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'cjs', outfile: output, logLevel: 'silent', alias, plugins, nodePaths: [path.join(root, 'node_modules')] });
  const mod = require(output);
  HS.set(mod.cm, mod.hs);
  setView(mod);
  OUT.set(mod.cm, output);
  return mod.cm;
}
async function bundleRule(folder) {
  const output = path.join(folder, 'rule.cjs');
  await build({ entryPoints: [path.join(root, 'src/lib/clubManagerSubsRule.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: output, logLevel: 'silent' });
  return require(output);
}

/* ---------------- section ledger ---------------- */
const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const bare = h => String(h).toLowerCase().replace(/^www\./, '');
export function ledgerLines(ledger) {
  const factSources = f => (typeof f.sources === 'string' ? ledger.shared?.[f.sources] : f.sources) ?? [];
  return [
    ...ledger.laws.map(l => ({ what: `law ${l.id}`, sources: l.sources ?? [] })),
    ...ledger.rows.flatMap(r => (r.facts ?? []).map(f => ({ what: `${r.league}: ${f.claim}`, sources: factSources(f) }))),
  ];
}
function ledgerSection(ledger, rule) {
  const P = 'ledger';
  const wiki = v => /wiki|fandom/i.test(String(v));
  const lines = ledgerLines(ledger);
  check(P, 'the ledger holds law lines and league rows', ledger.laws.length >= 3 && ledger.rows.length >= 5, `${ledger.laws.length} laws, ${ledger.rows.length} rows`);
  for (const row of ledger.rows) check(P, `${row.league}: has at least one sourced fact`, (row.facts ?? []).length >= 1);
  for (const l of lines) {
    const hosts = new Set(l.sources.map(x => bare(x.host)));
    const bad = l.sources.filter(x => !x.url || !bare(new URL(x.url).hostname).endsWith(bare(x.host)) || !isDate(x.read) || !isDate(x.published)
      || String(x.quote ?? '').length < 12 || wiki(x.host) || wiki(x.url));
    check(P, `${l.what}: two sources on two hosts, dated, quoted, no wiki`, l.sources.length >= 2 && hosts.size >= 2 && bad.length === 0,
      `${l.sources.length} sources, ${hosts.size} hosts, ${bad.length} malformed`);
  }
  const sortObj = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  const rows = Object.fromEntries(ledger.rows.map(r => [r.league, r.fiveFrom]));
  check(P, 'the module rows equal the ledger rows', JSON.stringify(sortObj(rows)) === JSON.stringify(sortObj(Object.fromEntries(rule.CM_SUBS_FIVE_FROM))));
  check(P, 'the module partial list equals the ledger', [...ledger.partial.leagues].sort().join() === [...rule.CM_SUBS_PARTIAL].sort().join());
}

/* ---------------- section rule ---------------- */
const isGk = (s, id) => s.squad.find(p => p.id === id)?.position === 'GK';
function legalPair(cm, s, m, index = 0) {
  const live = s.live;
  const gone = cm.liveGoneIds(live, m);
  const cameOn = new Set((live.subs ?? []).map(x => x.onId));
  const reds = new Set([...(live.h1Cards ?? []), ...(live.h2Cards ?? [])].filter(c => c.kind === 'red' && c.minute <= m).map(c => c.id));
  const outs = live.onPitch.filter(id => !gone.has(id) && !isGk(s, id) && !cameOn.has(id) && !reds.has(id));
  const ins = cm.benchFor(s).filter(p => !gone.has(p.id) && p.position !== 'GK');
  return outs.length > index && ins.length > index ? { outId: outs[index], inId: ins[index].id } : null;
}
function sub(cm, s, m, plus) {
  const pair = legalPair(cm, s, m);
  if (!pair) throw new Error(`no legal pair at ${m}`);
  return cm.changeLive(s, m, { kind: 'sub', ...pair }, plus);
}
/** A fresh career at this club and era, played to its first match's half time. */
export function toHalftime(cm, club, era, seed) {
  let s = withSeed(seed, () => (era ? cm.startCareer(club, era) : cm.startCareer(club)));
  s.squad = s.squad.map(p => ({ ...p, fitness: 100, morale: 70, injuryWeeks: 0, suspendedMatches: 0 }));
  for (let i = 0; i < 12; i++) {
    const r = withSeed(seed + 1 + i, () => cm.playNextEntry(s));
    if (r.kind === 'halftime') return r.state;
    s = r.state;
  }
  throw new Error(`${club} ${era ?? 'now'}: no half time in 12 entries`);
}
const ruleText = r => `${r.subs}/${r.stops ?? 'none'}`;
function ruleSection(cm) {
  const P = 'rule';
  // 2005-06 Everton: three, whenever you like.
  let s = toHalftime(cm, 'Everton', 'era2005', 501);
  check(P, '2005-06 Everton plays three with no stoppage limit', ruleText(cm.matchRuleOf(s)) === '3/none', ruleText(cm.matchRuleOf(s)));
  s = sub(cm, s, 46);
  s = s && cm.startSecondHalf(s);
  s = s && sub(cm, s, 60);
  s = s && sub(cm, s, 70);
  check(P, '2005-06 Everton takes a third change', !!s && s.live.subsUsed === 3);
  check(P, '2005-06 Everton refuses a fourth', !!s && sub(cm, s, 80) === null);
  check(P, '2005-06 writes no stoppage marks', !!s && (s.live.subs ?? []).every(x => !('stop' in x)));
  // 2026-27 Liverpool: two at half time, then 60, 70 and 80.
  const ht = toHalftime(cm, 'Liverpool', null, 2601);
  check(P, '2026-27 Liverpool plays five in three stoppages', ruleText(cm.matchRuleOf(ht)) === '5/3', ruleText(cm.matchRuleOf(ht)));
  let a = sub(cm, ht, 46);
  a = a && sub(cm, a, 46);
  check(P, '2026-27 two changes at half time use no stoppage', !!a && a.live.subsUsed === 2 && cm.stopsUsed(a.live) === 0);
  a = a && cm.startSecondHalf(a);
  for (const m of [60, 70, 80]) a = a && sub(cm, a, m);
  check(P, '2026-27 takes one each at 60, 70 and 80: five changes, three stoppages', !!a && a.live.subsUsed === 5 && cm.stopsUsed(a.live) === 3,
    a ? `${a.live.subsUsed} changes, ${cm.stopsUsed(a.live)} stoppages` : 'refused');
  check(P, '2026-27 refuses a sixth', !!a && sub(cm, a, 85) === null);
  // One at the break, three stoppages used: a fourth minute is refused, the third stoppage's minute is not.
  let b = sub(cm, ht, 46);
  b = b && cm.startSecondHalf(b);
  for (const m of [60, 70, 80]) b = b && sub(cm, b, m);
  check(P, '2026-27 one at the break then 60, 70, 80: four changes, three stoppages', !!b && b.live.subsUsed === 4 && cm.stopsUsed(b.live) === 3);
  check(P, '2026-27 refuses a change at a fourth minute', !!b && sub(cm, b, 85) === null);
  const shared = b && sub(cm, b, 80);
  check(P, '2026-27 takes a second change at the third stoppage\'s minute', !!shared && shared.live.subsUsed === 5 && cm.stopsUsed(shared.live) === 3);
  /* Review minor 5: 45 is the first half's last minute and its board, in play; the interval starts at 46. */
  const at45 = sub(cm, ht, 45, 1);
  check(P, '2026-27 a change at 45+1 (the first half\'s board) is in play and uses a stoppage', !!at45 && at45.live.subsUsed === 1 && cm.stopsUsed(at45.live) === 1,
    at45 ? `${at45.live.subsUsed} changes, ${cm.stopsUsed(at45.live)} stoppages` : 'refused');
  // The base rules (an older Hot Seat day) are three with no limit whatever the season.
  check(P, 'matchRules base plays three with no limit', ruleText(cm.matchRuleOf({ ...ht, matchRules: 'base' })) === '3/none');
  // 2020-21: England three, Spain five.
  const pl20 = withSeed(2020, () => cm.startCareer('Liverpool', 'era2020'));
  const ll20 = withSeed(2021, () => cm.startCareer('Barcelona', 'era2020'));
  check(P, '2020-21 Premier League plays three', ruleText(cm.matchRuleOf(pl20)) === '3/none', ruleText(cm.matchRuleOf(pl20)));
  check(P, '2020-21 La Liga plays five in three', ruleText(cm.matchRuleOf(ll20)) === '5/3', ruleText(cm.matchRuleOf(ll20)));
  /* Review MAJOR 4: the season the rule is read for is the world's START year, the way worldYear counts it
     (the era's start year plus the seasons played). 2020-21 alone cannot see an off by one (2021 is three
     too), so the same career is read in its second season (2021-22, three in the ledger) and its third
     (2022-23, five). */
  for (const [season, want] of [[2, '3/none'], [3, '5/3']]) {
    const later = { ...pl20, season };
    const year = cm.worldYear(later);
    check(P, `a 2020 era Premier League career in season ${season} (${year}-${String(year + 1).slice(2)}) plays ${want}`,
      year === 2019 + season && ruleText(cm.matchRuleOf(later)) === want, `${year}: ${ruleText(cm.matchRuleOf(later))}`);
  }
}

/* ---------------- section extratime (review MAJOR 2) ---------------- */
/* The break before extra time is free for my changes, as the help and What's New promise. Only a Champions
   League knockout night plays extra time, so this walks a 2026-27 Arsenal career (seed 4107, fixed steps) to the
   second leg of its first knockout tie, the walk the review's probe used (remote check r1331-run-e: 60 of 60
   nights took the change at the break and refused the one at 95 on the head; with the break's clause taken out
   of isBreakChange, 60 of 60 refused the break). Each night: one change at half time, three in play at 60, 70
   and 80 (four changes, three stoppages), then on the nights that go to extra time a change at 90 (the break)
   and, separately, one at 95 (a fourth stoppage). */
const ET_NIGHTS = Number(process.env.SUBS_ET_NIGHTS ?? 12);
// Start with the original Arsenal seed. A sacked manager can still have
// a knockout placeholder on the calendar. Require a played first leg
// and a close aggregate before drawing any of the second-leg seeds.
function arsenalKnockout(cm, modern = false) {
  for (let seed = 4107; seed < 4117; seed++) {
    let pre = withSeed(seed, () => cm.startCareer('Arsenal', undefined, undefined, undefined, undefined, undefined,
      modern ? undefined : { noWorldComps: true }));
    for (let step = 1; step < 90; step++) {
      const next = pre.calendar[pre.week];
      if (!next || pre.sacked || pre.uclExit) break;
      if (next.type === (modern ? 'uclNight' : 'uclKo') && cm.entryInvolvesMe(pre, next)) {
        const leg = cm.secondLegContext(pre, pre.week, 0, 0);
        if (leg) {
          if (Math.abs(leg.leg1Mine - leg.leg1Theirs) > 1) break;
          console.log('   Arsenal return leg', next.type, seed, pre.week, leg.leg1Mine, leg.leg1Theirs);
          return pre;
        }
      }
      const result = withSeed(seed * 31 + step, () => cm.playNextEntry(pre, { skipHalftime: true, noCoach: true }));
      if (result.kind === 'seasonOver') break;
      pre = result.state;
    }
  }
  throw new Error('No active Arsenal second leg with a first-leg margin of one goal or less');
}
function extratimeSection(cm) {
  for (const modern of [false, true]) checkExtraTime(cm, modern);
}
function checkExtraTime(cm, modern) {
  const P = 'extratime';
  const pre = arsenalKnockout(cm, modern);
  const rule = cm.matchRuleOf(pre);
  if (modern) check(P, 'the world competition return leg has five changes in three windows',
    pre.calendar[pre.week]?.type === 'uclNight' && ruleText(rule) === '5/3', ruleText(rule));
  else check(P, 'the walk reaches a knockout second leg in a five change season', pre.calendar[pre.week]?.type === 'uclKo' && ruleText(rule) === '5/3', `${pre.calendar[pre.week]?.type} ${ruleText(rule)}`);
  let nights = 0, taken90 = 0, kept90 = 0, refused95 = 0;
  for (let k = 0; k < 2000 && nights < ET_NIGHTS; k++) {
    const seed = 2600 + k;
    const ht = withSeed(seed, () => cm.playNextEntry(pre));
    if (ht.kind !== 'halftime' || !ht.state.live || !legalPair(cm, ht.state, 46)) continue;
    let s = sub(cm, ht.state, 46);
    s = s && withSeed(seed + 500000, () => cm.startSecondHalf(s));
    for (const m of [60, 70, 80]) s = s && legalPair(cm, s, m) ? withSeed(seed + m, () => sub(cm, s, m)) : null;
    if (!s || s.live.subsUsed !== 4 || cm.stopsUsed(s.live) !== 3) continue;
    const et = withSeed(seed + 900000, () => cm.startExtraTime(s));
    if (!et?.live?.et || !legalPair(cm, et, 90) || !legalPair(cm, et, 95)) continue;
    nights += 1;
    const at90 = withSeed(seed + 90, () => sub(cm, et, 90));
    if (at90) { taken90 += 1; if (cm.stopsUsed(at90.live) === 3) kept90 += 1; }
    if (withSeed(seed + 95, () => sub(cm, et, 95)) === null) refused95 += 1;
  }
  console.log(`   ${nights} nights to extra time with three stoppages used: the change at the break taken ${taken90} (stoppages still three ${kept90}), the change at 95 refused ${refused95}`);
  check(P, `enough nights go to extra time to judge (${ET_NIGHTS})`, nights >= ET_NIGHTS, `${nights}`);
  check(P, 'with three stoppages used, a change at the break before extra time is taken and uses none', nights > 0 && taken90 === nights && kept90 === nights, `${taken90} taken, ${kept90} at three stoppages, of ${nights}`);
  check(P, 'a change at 95, a fourth stoppage, is refused', nights > 0 && refused95 === nights, `${refused95} of ${nights}`);
}

/* ---------------- section cutover (review minor 6) ---------------- */
/* A daily ON the cutover date plays the current rules, the day before it the base ones (rulesOf compares ISO
   dates, so an off by one there would put the whole cutover day on the old rules with every other date right). */
function cutoverSection(cm) {
  const P = 'cutover';
  const hs = HS.get(cm);
  const from = hs.HOT_SEAT_RULES_FROM;
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  for (const [date, want] of [[d.toISOString().slice(0, 10), 'base'], [from, undefined]]) {
    const day = withSeed(1, () => hs.dailyHotSeat(date));
    const run = withSeed(2, () => hs.replayHotSeat({ club: day.club, seed: day.seed, daily: day.daily }, []));
    check(P, `the ${date} daily plays the ${want ? 'base' : 'current'} rules`, day.daily === date && run.state.matchRules === want, `matchRules ${run.state.matchRules}`);
  }
}
/* Section oppextratime: the other dugout's unused changes carry on into extra time (brief decisions 1(b) and 2;
   the RUN and READ reviews' MAJOR). The same knockout night on SUBS_ET_SEEDS seeds, to the whistle and into extra
   time where it is level. Under five a side that used its three stoppages by 90 still has changes, and they go on
   at the break before extra time (minute 90, no stoppage), as mine do. Checked: no night passes five changes or
   three stoppages in play; their mean changes in extra time (the break's included) at least ET_MIN. Measured by
   the builder (remote check r1331-et2, 1500 seeds each): seed base 1700, 259 nights, 1.06 a night; 5000, 252
   nights, 0.98; 9000, 241 nights, 0.99. With the etfrozen control in, 0.00 (178 of 259 nights had changes left and
   made none, r1331-run-p et-owed on the round's head); the base rules made 0.79 a night (r1331-et). ET_MIN 0.5. */
const ET_SEEDS = Number(process.env.SUBS_ET_SEEDS ?? 1500);
const ET_SEED_BASE = Number(process.env.SUBS_ET_SEED_BASE ?? 1700);
const ET_MIN = Number(process.env.SUBS_ET_MIN ?? 0.5);
function oppExtratimeSection(cm) {
  for (const modern of [false, true]) checkOpponentExtraTime(cm, modern);
}
function checkOpponentExtraTime(cm, modern) {
  const P = 'oppextratime';
  const pre = arsenalKnockout(cm, modern);
  const rule = cm.matchRuleOf(pre);
  if (modern) check(P, 'the world competition return leg has five changes in three windows',
    pre.calendar[pre.week]?.type === 'uclNight' && ruleText(rule) === '5/3', ruleText(rule));
  else check(P, 'the walk reaches a knockout second leg in a five change season', pre.calendar[pre.week]?.type === 'uclKo' && ruleText(rule) === '5/3', `${pre.calendar[pre.week]?.type} ${ruleText(rule)}`);
  let nights = 0, over = 0, inEt = 0, atBreak = 0, frozen = 0;
  for (let k = 0; k < ET_SEEDS; k++) {
    const seed = ET_SEED_BASE + k;
    const ht = withSeed(seed, () => cm.playNextEntry(pre));
    if (ht.kind !== 'halftime' || !ht.state.live) continue;
    const on = withSeed(seed + 500000, () => cm.startSecondHalf(ht.state));
    const et = on && withSeed(seed + 900000, () => cm.startExtraTime(on));
    if (!et?.live?.et) continue;
    nights += 1;
    const opp = et.live.oppSubs ?? [];
    const breakAt = et.live.et.from;
    const stopsInPlay = new Set(opp.filter(s => s.minute !== breakAt).map(s => s.minute)).size;
    if (opp.length > rule.subs || stopsInPlay > rule.stops) over += 1;
    const late = opp.filter(s => s.minute >= breakAt).length;
    inEt += late;
    atBreak += opp.filter(s => s.minute === breakAt).length;
    if (late === 0 && opp.length < rule.subs) frozen += 1;
  }
  const mean = inEt / Math.max(1, nights);
  console.log(`   ${nights} of ${ET_SEEDS} nights went to extra time: ${mean.toFixed(2)} changes from them in extra time a night (${atBreak} at the break), ${frozen} nights with changes left and none made`);
  check(P, 'enough nights go to extra time to judge', nights >= 100, `${nights}`);
  check(P, 'the other dugout never passes five changes or three stoppages in play, the break before extra time free', over === 0, `${over} of ${nights}`);
  check(P, `their unused changes carry on into extra time: at least ${ET_MIN} a night`, mean >= ET_MIN, mean.toFixed(2));
}
// Three in-play changes and no half-time change leave exactly two
// substitutes and no windows for the interval before extra time.
function doubleSection(cm) {
  for (const modern of [false, true]) {
    const pre = arsenalKnockout(cm, modern);
    const format = pre.calendar[pre.week].type;
    let nights = 0, accepted = 0, refused = 0, reloaded = 0;
    for (let k = 0; k < 2000 && nights < ET_NIGHTS; k++) {
      const seed = 2600 + k;
      const ht = withSeed(seed, () => cm.playNextEntry(pre));
      if (ht.kind !== 'halftime' || !ht.state.live) continue;
      let s = withSeed(seed + 500000, () => cm.startSecondHalf(ht.state));
      for (const m of [60, 70, 80]) s = s && legalPair(cm, s, m) ? withSeed(seed + m, () => sub(cm, s, m)) : null;
      if (!s || s.live.subsUsed !== 3 || cm.stopsUsed(s.live) !== 3) continue;
      const et = withSeed(seed + 900000, () => cm.startExtraTime(s));
      if (!et?.live?.et) continue;
      const first = legalPair(cm, et, 90), second = legalPair(cm, et, 90, 1);
      if (!first || !second || ![first, second].every(pair =>
        !cm.liveGoneIds(et.live, 95).has(pair.outId) && !cm.liveGoneIds(et.live, 95).has(pair.inId))) continue;
      nights++;
      const both = { kind: 'doubleSub', first, second };
      const old = JSON.stringify(et);
      const before = DRAWS.n;
      if (withSeed(seed + 95, () => cm.changeLive(et, 95, both)) === null &&
        DRAWS.n === before && JSON.stringify(et) === old) refused++;
      const at90 = withSeed(seed + 90, () => cm.changeLive(et, 90, both));
      if (!at90 || at90.live.subsUsed !== 5 || cm.stopsUsed(at90.live) !== 3) continue;
      const subs = at90.live.subs.slice(-2);
      if (![first, second].every(({ outId, inId }, i) => subs[i].minute === 90 && !subs[i].stop &&
        subs[i].offId === outId && subs[i].onId === inId && at90.live.onPitch[et.live.onPitch.indexOf(outId)] === inId)) continue;
      accepted++;
      const restored = cm.loadCareer(JSON.stringify(cm.trimCareer(at90)));
      if (restored?.live?.et && cm.subsLeftOf(restored) === 0 && cm.stopsLeftOf(restored) === 0 &&
        JSON.stringify(restored.live.onPitch) === JSON.stringify(at90.live.onPitch) &&
        JSON.stringify(restored.live.subs) === JSON.stringify(at90.live.subs)) reloaded++;
    }
    check('double', format + ' reached enough tied return legs', nights >= ET_NIGHTS && nights > 0, String(nights));
    check('double', format + ' accepts both at the interval without a new stop', accepted === nights, String(accepted));
    check('double', format + ' refuses both at 95 without a draw or mutation', refused === nights, String(refused));
    check('double', format + ' retains both changes through reload', reloaded === nights, String(reloaded));
  }
}
// Keep the historical fleet and its original assertions independent. Run with --part=touchline.
function touchlineSection(cm) {
  for (const modern of [false, true]) {
    const pre = arsenalKnockout(cm, modern);
    let nights = 0;
    for (let seed = 2600; seed < 4600 && nights < ET_NIGHTS; seed++) {
      const ht = withSeed(seed, () => cm.playNextEntry(pre));
      if (ht.kind !== 'halftime') continue;
      const second = withSeed(seed + 500000, () => cm.startSecondHalf(ht.state));
      const protect = withSeed(seed + 75, () => cm.changeLive(second, 75, { kind: 'manageClock', plan: 'protect' }));
      assert.ok(protect);
      if (!cm.isExtraTimeDue(protect)) continue;
      const pair = legalPair(cm, protect, 85);
      assert.ok(pair);
      const waiting = cm.changeLive(protect, 85, { kind: 'warmup', start: true, playerId: pair.inId });
      const et = withSeed(seed + 900000, () => cm.startExtraTime(waiting));
      assert.equal(et.live.et.to, 120);
      const atBreak = cm.loadCareer(JSON.stringify(cm.trimCareer(et)));
      assert.equal(atBreak.live.clockOrders.second.plan, 'protect');
      assert.ok(!atBreak.live.clockOrders.extra);
      assert.equal(cm.changeLive(atBreak, 90, { kind: 'manageClock', plan: 'hurry' }), null);
      const subbed = withSeed(seed + 95, () => cm.changeLive(atBreak, 95, { kind: 'sub', ...pair }));
      assert.equal(subbed.live.subs.at(-1).warmedFrom.minute, 85);
      const push = withSeed(seed + 96, () => cm.changeLive(subbed, 96, { kind: 'manageClock', plan: 'hurry' }));
      const saved = cm.loadCareer(JSON.stringify(cm.trimCareer(push)));
      assert.deepEqual(saved.live.clockOrders, { second: { minute: 75, plan: 'protect' }, extra: { minute: 96, plan: 'hurry' } });
      assert.equal(cm.changeLive(saved, 110, { kind: 'manageClock', plan: 'protect' }), null);
      const seen = cm.playedBy(96);
      for (const key of ['h2Play', 'h2My', 'h2Opp', 'h2Cards', 'h2OppCards', 'h2Injuries', 'oppSubs']) {
        assert.deepEqual(saved.live[key].filter(seen), subbed.live[key].filter(seen));
      }
      const result = withSeed(seed + 120, () => cm.resumeMatch(saved));
      for (const marker of ['Slow it down', 'Hurry up', 'warmed up']) {
        assert.equal(result.report.events.filter(line => line.includes(marker)).length, 1, marker);
      }
      nights++;
    }
    check('touchline', (modern ? 'world' : 'original') + ' knockout returns keep both orders and the prepared sub through two reloads',
      nights >= ET_NIGHTS, String(nights));
  }
}
SECTIONS.touchline = touchlineSection;

SECTIONS.double = doubleSection;
SECTIONS.extratime = extratimeSection;
SECTIONS.cutover = cutoverSection;
SECTIONS.oppextratime = oppExtratimeSection;

/* ---------------- the quick sim fleet (sections opponent and coach) ---------------- */
/* Five change careers in 2026-27 (England, Spain, Germany), the same careers on the base rules, and two
   three change eras. SEEDS and MATCHES are environment knobs; the bands below were set at the defaults. */
const SEEDS = Number(process.env.SUBS_SEEDS ?? 8);
const MATCHES = Number(process.env.SUBS_MATCHES ?? 14);
const SEED_BASE = Number(process.env.SUBS_SEED_BASE ?? 7100);
const FIVE = [['Liverpool', null], ['Barcelona', null], ['Bayern Munich', null]];
const THREE = [['Everton', 'era2005'], ['Real Madrid', 'era2015']];
const fleetCache = new Map();
const keyOf = (minute, plus) => `${minute}|${plus ?? 0}`;
/** Every match of the fleet: the rule, my changes (with their stoppage marks), my injuries, their changes. */
export function quickFleet(cm) {
  if (fleetCache.has(cm)) return fleetCache.get(cm);
  const careers = [];
  for (let k = 0; k < SEEDS; k++) {
    for (const [club, era] of FIVE) careers.push({ club, era, seed: SEED_BASE + 37 * k, base: false, kind: 'five' });
    for (const [club, era] of FIVE) careers.push({ club, era, seed: SEED_BASE + 37 * k, base: true, kind: 'base' });
    for (const [club, era] of THREE) careers.push({ club, era, seed: SEED_BASE + 37 * k, base: false, kind: 'three' });
  }
  const rows = [];
  for (const c of careers) {
    let s = withSeed(c.seed, () => (c.era ? cm.startCareer(c.club, c.era) : cm.startCareer(c.club)));
    if (c.base) s.matchRules = 'base';
    let played = 0;
    for (let i = 0; played < MATCHES && i < MATCHES * 4; i++) {
      const r = withSeed(c.seed * 1000 + i, () => cm.playNextEntry(s));
      if (r.kind === 'seasonOver') break;
      if (r.kind !== 'halftime') { s = r.state; continue; }
      const rule = cm.matchRuleOf(r.state);
      const coached = withSeed(c.seed * 1000 + i + 500, () => cm.coachQuickMatch(r.state));
      const live = coached.live;
      const fin = withSeed(c.seed * 1000 + i + 700, () => cm.resumeMatch(coached));
      rows.push({
        kind: c.kind, club: c.club, rule, mine: live.subs ?? [],
        injuries: [...(live.h1Injuries ?? []), ...(live.h2Injuries ?? [])],
        opp: fin.report?.detail?.oppSubs ?? [], named: !!live.oppXi,
      });
      s = fin.state;
      played += 1;
    }
  }
  fleetCache.set(cm, rows);
  return rows;
}
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/* Section opponent. The band was first set at 1.5 from one seed base at 3 seeds (r1331-s3c: gap 1.82, opproom
   control 1.15), and the review's pointer to "other seed bases" found nothing behind it. Measured there (remote
   check r1331-fx1, 3 seeds, about 115 matches a side): gap 1.68 at seed base 5000 and 1.38 at 9000, red on
   healthy code; control 1.00 and 0.78. A coin toss, so the fleet grew to 8 seeds (about 300 matches a side) and
   was measured at four seed bases (r1331-fx2): gap 1.68, 1.60, 1.49, 1.69 at 7100, 5000, 9000, 3000; with the
   opproom control in, 1.02, 0.92, 0.89, 1.10. OPP_GAP 1.3 sits half way between the lowest gap and the highest
   control. The fourth or fifth change check (0 matches under opproom at every base) is the stronger signal. */
const OPP_GAP = Number(process.env.SUBS_OPP_GAP ?? 1.3);
function opponentSection(cm) {
  const P = 'opponent';
  const rows = quickFleet(cm).filter(r => r.named);
  let over = 0;
  for (const r of rows) {
    /* Their changes in play are drawn at 56 to 88 and in extra time from 91, so a change at 90 is one made at the
       break before extra time, which uses no stoppage (section oppextratime). */
    const stops = new Set(r.opp.filter(s => s.minute !== 90).map(s => s.minute)).size;
    if (r.opp.length > r.rule.subs || (r.rule.stops !== null && stops > r.rule.stops)) over += 1;
  }
  check(P, 'the other dugout never passes its rule\'s changes or stoppages', over === 0, `${over} of ${rows.length} matches over`);
  const five = rows.filter(r => r.kind === 'five'), base = rows.filter(r => r.kind === 'base');
  const m5 = mean(five.map(r => r.opp.length)), m3 = mean(base.map(r => r.opp.length));
  console.log(`   the other dugout: ${m5.toFixed(2)} changes a match under five (${five.length} matches), ${m3.toFixed(2)} on the base rules (${base.length})`);
  check(P, `under five they make more changes than on the base rules, by at least ${OPP_GAP}`, five.length >= 20 && base.length >= 20 && m5 - m3 >= OPP_GAP, `gap ${(m5 - m3).toFixed(2)}`);
  const fourPlus = five.filter(r => r.opp.length > 3).length;
  check(P, 'under five some matches see a fourth or fifth change from them', fourPlus > 0, `${fourPlus} of ${five.length}`);
  const doubled = five.filter(r => r.opp.length > new Set(r.opp.map(s => s.minute)).size).length;
  console.log(`   ${fourPlus} of ${five.length} five change matches saw them make four or five; ${doubled} had a double change`);
}

/* Section coach. */
function coachSection(cm) {
  const P = 'coach';
  const rows = quickFleet(cm);
  let over = 0, kept = 0, marks = 0, legs = 0;
  for (const r of rows) {
    const stops = new Set(r.mine.filter(s => s.stop).map(s => keyOf(s.minute, s.plus))).size;
    if (r.mine.length > r.rule.subs || (r.rule.stops !== null && stops > r.rule.stops)) over += 1;
    if (r.rule.stops === null && r.mine.some(s => 'stop' in s)) marks += 1;
    const seen = new Set();
    r.mine.forEach((s, i) => {
      if (s.stop) seen.add(keyOf(s.minute, s.plus));
      const injured = r.injuries.some(j => j.id && j.id === s.offId && j.minute <= s.minute);
      if (injured) return;
      legs += 1;
      /* A change at the break costs no stoppage, so only a change in play must leave one. */
      if (i + 1 > r.rule.subs - 1 || (r.rule.stops !== null && s.stop && seen.size > r.rule.stops - 1)) kept += 1;
    });
  }
  check(P, 'the coach never passes the rule\'s changes or stoppages', over === 0, `${over} of ${rows.length} matches over`);
  check(P, 'a three change match carries no stoppage marks', marks === 0, `${marks} matches marked`);
  check(P, 'every change he makes for legs keeps a change and a stoppage back', kept === 0 && legs > 0, `${kept} of ${legs} changes for legs kept nothing back`);
  for (const kind of ['five', 'base', 'three']) {
    const k = rows.filter(r => r.kind === kind);
    console.log(`   the coach: ${mean(k.map(r => r.mine.length)).toFixed(2)} changes a match, ${kind} (${k.length} matches)`);
  }
}
SECTIONS.opponent = opponentSection;
SECTIONS.coach = coachSection;

/* ---------------- the base arm (sections legacy, three, hotseat) ---------------- */
const SUBS_BASE = process.env.SUBS_BASE ?? '';
const LEGACY_SEEDS = Number(process.env.SUBS_LEGACY_SEEDS ?? 5);
const LEGACY_SEASONS = Number(process.env.SUBS_LEGACY_SEASONS ?? 2);
const strip = s => { const c = JSON.parse(JSON.stringify(s)); delete c.matchRules; return c; };
const hashOf = v => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
const QUICK = { coach: { skipHalftime: true }, noCoach: { skipHalftime: true, noCoach: true } };
const HOT_STYLE = { skipHalftime: true, noCoach: true, noBook: true };
/** A career played LEGACY_SEASONS seasons on one engine: the hash of its end state (matchRules taken off)
 *  and the draws it took. `base` sets matchRules 'base' after every call (a season roll may drop it). */
function playSeasons(cm, { club, era, seed, opts, base }) {
  DRAWS.n = 0;
  let s = withSeed(seed, () => (era ? cm.startCareer(club, era) : cm.startCareer(club)));
  const setBase = () => { if (base) s.matchRules = 'base'; };
  setBase();
  for (let season = 0; season < LEGACY_SEASONS; season++) {
    for (let i = 0; i < 140; i++) {
      const r = withSeed(seed * 7919 + season * 997 + i + 1, () => cm.playNextEntry(s, opts));
      s = r.state;
      setBase();
      if (r.kind === 'seasonOver') break;
    }
    if (season + 1 < LEGACY_SEASONS) { s = withSeed(seed * 31 + season + 5, () => cm.startNextSeason(cm.finishSeason(s).state)); setBase(); }
  }
  return { hash: hashOf(strip(s)), draws: DRAWS.n, at: `season ${s.season} week ${s.week}` };
}
/** A fresh copy of an engine bundle, the way a page load gets one: the engine keeps counters at module level
 *  (question ids, the like), so two engines compared byte for byte must each start every run from a fresh
 *  module, or a run one of them played earlier shows up as a difference. */
async function freshEngine(cm) {
  const output = OUT.get(cm);
  delete require.cache[require.resolve(output)];
  const mod = require(output);
  HS.set(mod.cm, mod.hs);
  setView(mod);
  OUT.set(mod.cm, output);
  await mod.cm.ensureAllEraRosters();
  return mod.cm;
}
async function compareArms(P, label, head, base, runs) {
  let bad = 0, first = '';
  for (const r of runs) {
    const h = playSeasons(await freshEngine(head), { ...r, base: label === 'legacy' });
    const b = playSeasons(await freshEngine(base), { ...r, base: false });
    if (h.hash !== b.hash || h.draws !== b.draws) { bad += 1; first ||= `${r.club} ${r.era ?? 'now'} seed ${r.seed} ${r.mode}: head ${h.hash} ${h.draws} draws, base ${b.hash} ${b.draws} draws (${h.at})`; }
  }
  check(P, `${runs.length} careers, every save byte and every draw equal to SUBS_BASE`, bad === 0 && runs.length > 0, bad ? `${bad} differ; first ${first}` : '');
}
async function legacySection(cm, { base }) {
  const runs = [];
  for (let seed = 0; seed < LEGACY_SEEDS; seed++) {
    for (const [club, era] of [['Everton', 'era2005'], ['Barcelona', 'era2015'], ['Liverpool', null]]) {
      for (const mode of Object.keys(QUICK)) runs.push({ club, era, seed, mode, opts: QUICK[mode] });
    }
    for (const club of ['Westerlo', 'Nottingham Forest']) runs.push({ club, era: null, seed, mode: 'hotseat', opts: HOT_STYLE });
  }
  await compareArms('legacy', 'legacy', cm, base, runs);
}
async function threeSection(cm, { base, threeHead }) {
  const runs = [];
  for (let seed = 0; seed < LEGACY_SEEDS; seed++) {
    for (const [club, era] of [['Everton', 'era2005'], ['Barcelona', 'era2015']]) {
      for (const mode of Object.keys(QUICK)) runs.push({ club, era, seed, mode, opts: QUICK[mode] });
    }
  }
  await compareArms('three', 'three', threeHead, base, runs);
}

/* Section press: every bigGame or derby question asked at a whistle names the next fixture's opponent. */
const PRESS_MATCHES = Number(process.env.SUBS_PRESS_MATCHES ?? 30);
const PRESS_FLEET = { seeds: Number(process.env.SUBS_PRESS_SEEDS ?? 3), base: 8300, step: 41, matches: PRESS_MATCHES,
  clubs: [['Liverpool', null], ['Everton', null], ['Barcelona', null], ['Everton', 'era2005'], ['Burnley', null]] };
/* The wider fleet for the bigGame edge (the review's probe shape, remote check r1331-run-p: 23 bigGame questions
   on the head, every one true; 12 of 21 untrue with the fixture dropped from matchEdge). Measured here: at the
   defaults 31 judged, 0 untrue (r1331-fx1); with SUBS_EDGE_SEEDS=24, 74 judged, 0 untrue, the closest at -6.01
   (r1331-fx2), so the handed back state reads the whistle's edge exactly; control pressedge 13 of 26 untrue. */
const EDGE_FLEET = { seeds: Number(process.env.SUBS_EDGE_SEEDS ?? 8), base: 9100, step: 37, matches: 38,
  clubs: [['Liverpool', null], ['Everton', null], ['Barcelona', null], ['Burnley', null], ['Brentford', null], ['Getafe', null]] };
function pressFleet(cm, onAsk, fleet = PRESS_FLEET) {
  const kinds = {};
  for (let k = 0; k < fleet.seeds; k++) {
    for (const [club, era] of fleet.clubs) {
      let s = withSeed(fleet.base + fleet.step * k, () => (era ? cm.startCareer(club, era) : cm.startCareer(club)));
      for (let i = 0, played = 0; played < fleet.matches && i < fleet.matches * 3; i++) {
        const before = s.press?.pending ?? null;
        const week = s.week;
        const last = cm.nextFixture(s);
        const intlBefore = JSON.stringify(s.intl ?? null);
        const r = withSeed(fleet.base + fleet.step * k + 1000 * i, () => cm.playNextEntry(s, { skipHalftime: true }));
        if (r.kind === 'seasonOver') break;
        s = r.state;
        if (r.kind !== 'match') continue;
        played += 1;
        const q = s.press?.pending ?? null;
        /* Round 1600: new at this whistle means a new id (the state is a fresh copy every call; see the header) */
        if (!q || q.id === before?.id || s.press.lastWeek !== week) continue;
        kinds[q.kind] = (kinds[q.kind] ?? 0) + 1;
        if (onAsk && (q.kind === 'bigGame' || q.kind === 'derby')) onAsk(q, cm.nextFixtureFrom ? cm.nextFixtureFrom(s, s.week) : null, last, s, JSON.stringify(s.intl ?? null) !== intlBefore);
      }
    }
  }
  return kinds;
}
// The pre-match-story game asked about the next opponent. The current
// game also has breaking news from cup exits. Keep the original challenge
// against the actual release, and test the new story separately.
async function archivedWesterlo(folder) {
  const rev = '119486f108376393a216783d120665d48be4fb4f';
  // For shallow checkouts, SUBS_PRESS_BASE can point to a local copy of this release.
  const held = process.env.SUBS_PRESS_BASE;
  let srcRoot;
  if (held) {
    srcRoot = path.resolve(held, 'src');
  } else {
    const archive = path.join(folder, 'westerlo.tar');
    execFileSync('git', ['archive', '--output', archive, rev, 'src/lib', 'src/data',
      'scripts/lib/cmAges.mjs', 'scripts/lib/cmValueCurve.mjs'], { cwd: root, env: { ...process.env, GIT_NO_LAZY_FETCH: '1' } });
    execFileSync('tar', ['-xf', archive, '-C', folder]);
    srcRoot = path.join(folder, 'src');
  }
  const engine = await readFile(path.join(srcRoot, 'lib/clubManager.ts'), 'utf8');
  const seat = await readFile(path.join(srcRoot, 'lib/managerHotSeat.ts'), 'utf8');
  if (createHash('sha256').update(engine).digest('hex') !== 'd3ff2a227577cbdd030f989107d201c7d51740a9bf650eec58c28ab816dd074d'
    || createHash('sha256').update(seat).digest('hex') !== '8c52aff5152357ee0a3a1cd69167d8e19b1d90c627cf31b8906c9870e110ba3a') {
    throw new Error('SUBS_PRESS_BASE needs the unedited release ' + rev);
  }
  const archived = await bundleEngine(engine, 'westerlo', folder, { srcRoot });
  await archived.ensureAllEraRosters();
  return archived;
}

// Only the isolated archive instance is used here. The October deal
// predates the K League and specialist fullbacks as well as the age curve.
function archivedFreeRun(archived, daily, acts) {
  const seat = HS.get(archived);
  const original = { ...archived.DAILY_START };
  try {
    Object.assign(archived.DAILY_START, seat.dailyStartOptions(daily.daily));
    return seat.onStaticWorld(() => withSeed(3, () => seat.replayHotSeat({
      club: daily.club, seed: daily.seed, rules: 1331,
    }, acts)), daily.daily);
  } finally {
    delete archived.DAILY_START.kLeagueActive;
    Object.assign(archived.DAILY_START, original);
  }
}

async function pressSection(cm, { base, folder }) {
  const P = 'press';
  let asked = 0, wrong = 0, first = '';
  /* Review MAJOR 1: the bigGame line claims "on paper are a level above you", which the engine asks only at
     matchEdge - EDGE_LEVEL (7) <= -6. The name alone cannot see the edge judged against the match just played,
     so every bigGame asked at a whistle is held to the engine's own edge against the fixture it names, read on
     the state the match handed back. That state is the whistle's for everything matchEdge reads except on a
     week an international break starts or a rest ends (runIntlBreaks runs after the press and can move the
     eleven), so a question whose match moved the career's international record is counted and not judged.
     `closest` is the largest edge - 7 seen, printed as the headroom. */
  const EDGE_LEVEL = 7;
  let big = 0, untrue = 0, firstUntrue = '', closest = -Infinity, unjudged = 0;
  const judge = (q, next, last, s, intlMoved) => {
    if (q.kind !== 'bigGame') return;
    if (intlMoved) { unjudged += 1; return; }
    big += 1;
    const edge = next?.kind === 'match' ? cm.matchEdge(s, next) : null;
    if (edge !== null) closest = Math.max(closest, edge - EDGE_LEVEL);
    if (edge === null || edge - EDGE_LEVEL > -6) { untrue += 1; firstUntrue ||= `"${q.text.slice(0, 50)}" at edge ${edge?.toFixed(1)} against ${next?.opponent} (${last?.opponent} just played)`; }
  };
  const kinds = pressFleet(cm, (q, next, last, s, intlMoved) => {
    asked += 1;
    const lastOpp = last?.kind === 'match' ? last.opponent : null;
    const nextOpp = next?.kind === 'match' ? next.opponent : null;
    const ok = nextOpp !== null && q.text.includes(nextOpp) && (nextOpp === lastOpp || !lastOpp || !q.text.includes(lastOpp));
    if (!ok) { wrong += 1; first ||= `${q.kind}: "${q.text}" with ${lastOpp} just played and ${nextOpp} next`; }
    judge(q, next, last, s, intlMoved);
  });
  check(P, 'every bigGame or derby question asked at a whistle names the next fixture\'s opponent', asked > 0 && wrong === 0, `${wrong} of ${asked} wrong${first ? `; first ${first}` : ''}`);
  pressFleet(cm, judge, EDGE_FLEET);
  console.log(`   bigGame at the whistle: ${big} judged over both fleets (${unjudged} more on an international break week, not judged), ${untrue} untrue of the fixture named; the closest edge - 7 ${closest.toFixed(2)} (the line needs -6 or less)`);
  check(P, 'every bigGame question asked at a whistle is true of the fixture it names (edge - 7 <= -6)', big >= 10 && untrue === 0, `${untrue} of ${big} untrue${firstUntrue ? `; first ${firstUntrue}` : ''}`);
  console.log(`   question kinds at the whistle, head: ${JSON.stringify(kinds)}`);
  if (base) console.log(`   question kinds at the whistle, base: ${JSON.stringify(pressFleet(base, null))}`);
  const hs = HS.get(cm);
  const daily = withSeed(1, () => hs.dailyHotSeat('2026-10-12'));
  const acts = [{ t: 'match', m: 'balanced', talk: null }, { t: 'match', m: 'balanced', talk: null }];
  const dayRun = withSeed(2, () => hs.replayHotSeat({ club: daily.club, seed: daily.seed, daily: daily.daily }, acts));
  const archived = await archivedWesterlo(folder);
  const seat = HS.get(archived);
  const original = withSeed(1, () => seat.dailyHotSeat(daily.daily));
  const heldDay = withSeed(2, () => seat.replayHotSeat(original, acts));
  const freeRun = archivedFreeRun(archived, original, acts);
  const resultsOf = run => JSON.stringify(run.log.map(m => [m.opponent, m.myGoals, m.oppGoals]));
  check(P, 'both releases deal the same daily and the two archived runs play the same matches',
    original.seed === daily.seed && original.club === daily.club && original.daily === daily.daily
    && resultsOf(heldDay) === resultsOf(dayRun) && resultsOf(freeRun) === resultsOf(dayRun)
    && heldDay.state.press?.pending?.text === dayRun.state.press?.pending?.text, resultsOf(heldDay));
  const stamped = { club: daily.club, seed: daily.seed, rules: 1331 };
  const before = VIEW.get(cm)(() => withSeed(3, () => hs.replayHotSeat(stamped, [])));
  const current = VIEW.get(cm)(() => withSeed(3, () => hs.replayHotSeat(stamped, acts)));
  const story = before.state.press;
  check(P, 'the current stamped run opens with the Belgian Cup loss and expires it after four weeks',
    story?.pending?.kind === 'cupExit' && story.pending.text.includes('Sint-Truiden')
    && current.state.week - 1 - story.lastWeek > 4 && !current.state.press?.pending
    && current.state.press?.ducked === story.ducked + 1
    && current.log.at(-1)?.opponent === 'Cercle Brugge' && cm.nextFixture(current.state).opponent === 'Gent',
    JSON.stringify([story?.pending?.kind, story?.pending?.text, story?.lastWeek, story?.ducked,
      current.state.week, current.state.press?.ducked, current.log.at(-1)?.opponent, cm.nextFixture(current.state).opponent]));
  const freeLive = withSeed(3, () => hs.replayHotSeat({ club: daily.club, seed: daily.seed, rules: 1331 }, acts));
  const dayQ = dayRun.state.press?.pending?.text ?? '(none)', freeQ = freeRun.state.press?.pending?.text ?? '(none)';
  console.log(`   2026-10-12 daily at ${daily.club}: "${dayQ}"; the stamped free run on its seed, on the daily's world: "${freeQ}"`);
  console.log(`   the same free run on today's world (printed, not asserted): "${freeLive.state.press?.pending?.text ?? '(none)'}"`);
  check(P, 'the 2026-10-12 daily still asks about Cercle Brugge (it is dated before the rules)', daily.club === 'Westerlo' && dayQ.includes('Cercle Brugge'));
  check(P, 'a stamped free run on the same seed asks about Gent after Cercle Brugge', freeQ.includes('Gent') && !freeQ.includes('Cercle Brugge'));
}

/* Section hotseat: the 30 dailies before the cutover and an unstamped free run replay exactly as on SUBS_BASE. */
async function hotseatSection(cm, { base }) {
  const P = 'hotseat';
  const hs0 = HS.get(cm);
  const SCRIPT = Array.from({ length: 6 }, () => ({ t: 'match', m: 'balanced', talk: null }));
  const from = hs0.HOT_SEAT_RULES_FROM;
  const dates = [];
  for (let d = new Date(Date.UTC(2026, 8, 24)); dates.length < 30; d.setUTCDate(d.getUTCDate() + 1)) dates.push(d.toISOString().slice(0, 10));
  let bad = 0, unmarked = 0, first = '';
  for (const date of dates) {
    const hs = HS.get(await freshEngine(cm)), hb = HS.get(await freshEngine(base));
    const sh = hs.dailyHotSeat(date), sb = hb.dailyHotSeat(date);
    const h = withSeed(11, () => hs.replayHotSeat({ club: sh.club, seed: sh.seed, daily: sh.daily }, SCRIPT));
    const b = withSeed(11, () => hb.replayHotSeat({ club: sb.club, seed: sb.seed, daily: sb.daily }, SCRIPT));
    if (date < from && h.state.matchRules !== 'base') unmarked += 1;
    const same = sh.club === sb.club && hashOf(strip(h.state)) === hashOf(strip(b.state)) && h.points === b.points && JSON.stringify(h.log) === JSON.stringify(b.log);
    if (!same) { bad += 1; first ||= `${date} ${sh.club}`; }
  }
  check(P, `the cutover ${from} falls after the 30 dates (${dates[0]} to ${dates.at(-1)})`, dates.at(-1) < from);
  check(P, 'every daily before the cutover plays the base rules', unmarked === 0, `${unmarked} of 30 unmarked`);
  check(P, 'every daily before the cutover replays exactly as on SUBS_BASE', bad === 0, bad ? `${bad} differ, first ${first}` : '');
  const free = { club: 'Westerlo', seed: 424242 };
  const hs = HS.get(await freshEngine(cm)), hb = HS.get(await freshEngine(base));
  const fh = withSeed(12, () => hs.replayHotSeat(free, SCRIPT)), fb = withSeed(12, () => hb.replayHotSeat(free, SCRIPT));
  check(P, 'a free run saved without the stamp replays exactly as on SUBS_BASE', hashOf(strip(fh.state)) === hashOf(strip(fb.state)) && fh.points === fb.points);
  const carried = hs.handoverState(fh);
  check(P, 'the career carried on to Club Manager carries no matchRules', !('matchRules' in carried));
}
SECTIONS.legacy = legacySection;
SECTIONS.three = threeSection;
SECTIONS.press = pressSection;
SECTIONS.hotseat = hotseatSection;

/* ---------------- main ---------------- */
async function main() {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'simCmSubs-'));
  const source = await readFile(path.join(root, ENGINE), 'utf8');
  const ledger = JSON.parse(await readFile(path.join(root, LEDGER), 'utf8'));
  let text = source;
  const hsSource = await readFile(path.join(root, HS_FILE), 'utf8');
  let hsText = hsSource;
  const spec = CONTROLS[CONTROL];
  for (const [from, to] of spec?.patches ?? (spec?.from !== undefined ? [[spec.from, spec.to]] : [])) {
    const inHs = spec.file === HS_FILE;
    const n = (inHs ? hsText : text).split(from).length - 1;
    if (n !== 1) { console.log(`control ${CONTROL}: its anchor is in ${spec.file ?? ENGINE} ${n} times, not once; could not run`); process.exit(2); }
    if (inHs) hsText = hsText.replace(from, to); else text = text.replace(from, to);
  }
  if (CONTROL === 'onesource') {
    const fact = ledger.rows.find(r => r.league === 'premier')?.facts?.[0];
    if (!fact || !Array.isArray(fact.sources) || fact.sources.length < 2) { console.log('control onesource: no two sourced Premier League fact to cut; could not run'); process.exit(2); }
    fact.sources = fact.sources.slice(0, 1);
  }
  const needsEngine = PARTS.some(p => p !== 'ledger');
  const cm = needsEngine ? await bundleEngine(text, CONTROL || 'head', folder, { hsText: hsText === hsSource ? null : hsText }) : null;
  const ctx = { folder, source, text, base: null, threeHead: null };
  if (PARTS.some(p => BASE_PARTS.includes(p))) {
    if (!SUBS_BASE) { console.log('the base arm needs SUBS_BASE, a checkout of the base commit; could not run'); process.exit(2); }
    const baseText = await readFile(path.join(SUBS_BASE, ENGINE), 'utf8');
    ctx.base = await bundleEngine(baseText, 'base', folder, { srcRoot: path.join(SUBS_BASE, 'src') });
    await ctx.base.ensureAllEraRosters();
  } else if (SUBS_BASE && PARTS.includes('press')) {
    ctx.base = await bundleEngine(await readFile(path.join(SUBS_BASE, ENGINE), 'utf8'), 'base', folder, { srcRoot: path.join(SUBS_BASE, 'src') });
    await ctx.base.ensureAllEraRosters();
  }
  if (PARTS.includes('three')) {
    /* Section three: the current rules with the press read put back to the old week, so only the rule table can differ. */
    const pressLine = "  maybeAskPress(state, state.matchRules === 'base' ? undefined : live.week + 1);";
    if (text.split(pressLine).length - 1 !== 1) { console.log('section three: the press line is not in the engine once; could not run'); process.exit(2); }
    ctx.threeHead = await bundleEngine(text.replace(pressLine, '  maybeAskPress(state);'), 'three', folder, { hsText: hsText === hsSource ? null : hsText });
    await ctx.threeHead.ensureAllEraRosters();
  }
  /* The past seasons' squads load on demand in the game; every era this file plays is loaded first. */
  if (cm) await cm.ensureAllEraRosters();
  globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} };
  const rule = await bundleRule(folder);
  for (const part of PARTS) {
    if (part === 'ledger') ledgerSection(ledger, rule);
    else if (part === 'rule') ruleSection(cm);
    else if (SECTIONS[part]) await SECTIONS[part](cm, ctx);
    else { console.log(`unknown part ${part}`); process.exit(2); }
  }
  const red = results.filter(r => !r.ok);
  if (CONTROL) {
    if (red.length) { console.log(`control ${CONTROL} FIRED: ${red.length} of ${results.length} checks red`); process.exit(1); }
    console.log(`control ${CONTROL} DID NOT FIRE: all ${results.length} checks stayed green`); process.exit(3);
  }
  console.log(`simCmSubs ${red.length ? 'RED' : 'GREEN'}: ${results.length - red.length} of ${results.length} checks green (parts ${PARTS.join(', ')})`);
  process.exit(red.length ? 1 : 0);
}
main().catch(e => { console.log(`simCmSubs could not run: ${e?.stack ?? e}`); process.exit(2); });
