/* Round 619: free agents and contract termination in Club Manager.
 *
 * Contract: docs/design/round-619-free-agents-contract.md, from the owner's
 * footer report.
 *
 * WHAT THIS HARNESS IS FOR. The round has one claim it lives or dies on:
 * ending a contract must COST. wageBill reduced over state.squad alone before
 * this round, so a released man's wage left the bill the instant he left the
 * squad, the cap loosened on every release, and sacking your worst contracts
 * would have beaten selling them or playing them. Section 1 is therefore the
 * section that proves the round. Section 2 proves the settlement is sized as
 * the design says: about half of what keeping him would have cost, over the
 * weeks his deal had left (capped at two seasons), both as cap room and as
 * money. A settlement cut from 108 weeks to 16 is exactly the kind of release
 * that starts beating keeping, and section 2 is what goes red on it.
 *
 * Sections 11 to 15 came out of the adversarial review of the first build:
 * a release has to leave the squad the way every other exit does, nobody can
 * be in the squad and the pool at once, a new save needs free agents that are
 * made up rather than real men moved off real clubs, the projection has to
 * bill a settlement only for the weeks it has left, and the contracts card has
 * to agree with the engine on every button it shows.
 *
 * Sections 16 and 17 came out of the review of the second build: the made up
 * journeymen were valued like squad players and signed for nothing, so signing
 * all six and selling them banked real money every summer; and a man you
 * released came back through the market the season after, while the copy said
 * he never would.
 *
 * Section 13's job move checks came out of the review of the third build: the
 * old club's journeymen followed the manager to a new job, so at a smaller
 * club every one of them refused to sign for a whole season.
 *
 * House rules as everywhere: never assert on a maximum, never assert non
 * significance, bands from measured headroom, and a control per check that
 * provably fires. Every control asserts its anchor appears EXACTLY once in the
 * line ending normalised source before it rewrites it. Each turns exactly the
 * checks listed red and nothing else; the ones that reach several checks
 * break something those checks all genuinely depend on (no settlement at all,
 * a bill blind to settlements, interest switched off, the released list
 * ignored, no signing on fee taken, no journeymen anybody can sign, a fill
 * that forgets every man you released).
 *
 * CONTROLS (FA_CONTROL=name):
 *   nosev          a release writes no settlement                    -> sections 1, 2, 7 and 8
 *   billblind      the wage bill ignores settlements                 -> sections 1, 2 and 14
 *   shortsev       settlements capped at 0.3 seasons, not 2          -> section 2
 *   openall        startNegotiation stops checking the window        -> section 3
 *   offeropen      makeOffer stops checking the window               -> section 3
 *   bidopen        acceptBid stops checking the window               -> section 3
 *   keenall        every free agent will sign for anyone             -> sections 4, 9 and 18
 *   nodecay        the made up journeymen never clear out            -> section 4
 *   nodecaywire    the rollover skips the decay                      -> section 4
 *   olddelete      every man is deleted two summers after he arrived
 *                  again, the bug Round 1597 took out                -> section 4
 *   nosummer       the rollover skips the list's summer, so nobody
 *                  on it ages                                        -> section 4
 *   nodedupe       the pool accepts a duplicate                      -> section 5
 *   noretired      a retired name can enter the pool                 -> section 5
 *   stalekeep      an old pool record survives a fresh release       -> section 5
 *   nomigrate      an old save's settlement list is not repaired     -> section 6
 *   nanbill        the bill of an unrepaired save is not a number    -> section 6
 *   noloadpool     loading a save does not fill the free agent list  -> section 6
 *   weekkey        the week keyed countdown guard is back            -> section 7
 *   tickwild       a week is counted off twice                       -> section 7
 *   countfirst     the countdown runs before the week is charged     -> section 7
 *   resignnow      a verified natural expiry is refused this season -> section 9
 *   resignreleased the signing rule forgets everyone you released    -> sections 9 and 17
 *   livefree       a release works with a match paused               -> section 11
 *   gkfree         a release skips the shared squad rules            -> section 11
 *   refsleft       a release leaves his XI slot, jobs and bids       -> section 11
 *   buykeeps       a man bought off the market stays in the pool     -> section 12
 *   fillkeeps      a man the summer fill signed stays in the pool    -> section 12
 *   fillreleased   the summer fill signs a man you released, from
 *                  the pool and from the made up fallback list       -> section 12, both of those checks
 *   inventedletgo  the fallback list alone forgets who you released  -> section 12, the fallback check
 *   fillwage       the summer fill ignores a journeyman's asking wage -> section 12
 *   faid           signFreeAgent builds ids that can repeat          -> section 12
 *   nojourneymen   the pool is never topped up                       -> sections 13 and 16
 *   movekeeps      the old club's journeymen follow a job move       -> section 13, both move checks
 *   goodjourneymen journeymen rated above the club's level           -> sections 13 and 16
 *   unflagged      journeymen not flagged as made up                 -> sections 13 and 18
 *   realname       a journeyman wears a real player's name           -> section 13
 *   novalue        journeymen priced with no value, so wages go wild -> section 13
 *   projall        the projection bills a settlement all season      -> section 14
 *   cardrelease    the card ignores the engine's release refusal     -> section 15
 *   cardsign       the card ignores the engine's signing refusal     -> section 15
 *   termsdrift     a signing commits a wage the card did not quote   -> section 15
 *   onetap         Release fires on the first tap                    -> section 15
 *   nofee          a signing takes no signing on fee from the kitty  -> sections 15 and 16
 *   jmworth        journeymen valued like squad players again        -> section 16
 *   feefloor       the signing on fee can drop to 0.1m               -> sections 16 and 18
 *   marketreleased the market lists a man you released               -> section 17
 *   buyreleased    a deal signs a man you released                   -> section 17
 *   noreleasedlist a release is not written to the permanent list    -> section 17
 *   ownclub        my own club's men are on my market again          -> section 17, the own club check
 *   blocklist      the signing rule reads only the pool record       -> section 17
 *   ledgersquad    a man on a baked squad is in the ledger as free   -> section 18, the ledger and day one checks
 *   noseed         a new modern career is never seeded               -> section 18, day one
 *   realcount      the real men count as journeymen in the top up    -> section 18, the summer top up check
 *   eraseed        era saves are seeded too                          -> section 18, the once check
 *   worldseed      a job move's fresh club is seeded too             -> section 18, the once check
 *   rollseed       every summer seeds them again                     -> section 18, the once check
 *   elevenopen     interest forgets the eleventh best line           -> section 18, the cover and line checks
 *   elevenmine     the eleventh best line holds your ex-players too  -> section 18, the ex-player check
 *   realflip       a real free agent signs on for the plain fee      -> section 18, the sell on check
 *   curvecopy      the generator keeps its own rating curve again    -> section 18, the one curve check
 *
 * Section 18 is Round 1033: real footballers two sources said had no club
 * (scripts/data/cmFreeAgents2026.json) open a modern career in the pool, once,
 * and the pool stays cover with them in it. Journeyman checks in sections 13
 * and 16 read the made up men only (isJourneyman).
 */

import './lib/seedRandom.mjs';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildFreeAgents, renderFile } from './genClubManagerFreeAgents.mjs';
import { ageRead } from './lib/cmValueCurve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT_URL = ROOT.replaceAll('\\', '/');
const CONTROL = process.env.FA_CONTROL || '';

let failures = 0;
const fail = (m) => { failures += 1; console.log(`   FAIL ${m}`); };
const ok = (m) => console.log(`   ok   ${m}`);

/* Walk up for the binary so this runs from a worktree too, which the harnesses
   that hardcode ROOT/node_modules cannot. The same walk finds node_modules for
   React, which the card render in section 15 bundles. */
function findEsbuild() {
  const exe = process.platform === 'win32' ? 'esbuild.cmd' : 'esbuild';
  let dir = ROOT;
  for (let i = 0; i < 6; i += 1) {
    const p = path.join(dir, 'node_modules', '.bin', exe);
    if (fs.existsSync(p)) return p;
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  throw new Error('esbuild not found walking up from ' + ROOT);
}
const ESBUILD = findEsbuild();
const NM = path.dirname(path.dirname(ESBUILD)).replaceAll('\\', '/');

/* Per run temp dir: concurrent runs sharing a fixed name have silently mixed
   two source trees in this repo. */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'freeagents-'));
const TMP_URL = TMP.replaceAll('\\', '/');
const BUNDLE = path.join(TMP, 'bundle.cjs');

const lf = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replaceAll('\r\n', '\n');
const sources = {
  engine: lf('src/lib/clubManager.ts'),
  fin: lf('src/lib/clubManagerFinances.ts'),
  card: lf('src/components/club-manager/ContractsCard.tsx'),
  pool: lf('src/components/club-manager/FreeAgentPool.tsx'),
  faData: lf('src/data/clubManagerFreeAgents2026.ts'),
};
/* Round 1033: the ledger the real free agents come from, and the roster
   names a ledger man must never be among. */
const LEDGER = JSON.parse(lf('scripts/data/cmFreeAgents2026.json'));
const ROSTER_SRC = lf('src/data/clubManagerRosters.ts');

/* Every control asserts its anchor exists EXACTLY ONCE before it edits, so a
   control that matches nothing (or the wrong one of two) cannot leave this
   green for the wrong reason. */
function rewrite(which, file, anchor, replacement) {
  const count = sources[file].split(anchor).length - 1;
  if (count !== 1) {
    console.log(`   FAIL control ${which} anchor appears ${count} times in ${file}, so it would not change exactly one thing`);
    process.exit(1);
  }
  sources[file] = sources[file].replace(anchor, () => replacement);
  console.log(`   [control ${which} applied to ${file}]`);
}

const COUNTDOWN = '  if (state.severance && state.severance.length) {\n    state.severance = state.severance\n      .map(r => ({ ...r, weeksLeft: r.weeksLeft - 1 }))\n      .filter(r => r.weeksLeft > 0);\n  }\n';

if (CONTROL === 'nosev') {
  rewrite('nosev', 'engine',
    "severance: [...(career.severance ?? []), { name: p.name, weekly: sev.weekly, weeksLeft: sev.weeksLeft }],",
    'severance: [...(career.severance ?? [])],');
} else if (CONTROL === 'billblind') {
  rewrite('billblind', 'engine',
    'return career.squad.reduce((s, p) => s + (p.wage ?? wageFor(p)), 0) + severanceBill(career);',
    'return career.squad.reduce((s, p) => s + (p.wage ?? wageFor(p)), 0);');
} else if (CONTROL === 'shortsev') {
  rewrite('shortsev', 'engine',
    'export const SEVERANCE_CAP_SEASONS = 2;',
    'export const SEVERANCE_CAP_SEASONS = 0.3;');
} else if (CONTROL === 'openall') {
  rewrite('openall', 'engine',
    'export function startNegotiation(career: CareerState, mp: MarketPlayer): CareerState | null {\n  if (career.transferWindow === null) return null;',
    'export function startNegotiation(career: CareerState, mp: MarketPlayer): CareerState | null {\n  if (false) return null;');
} else if (CONTROL === 'offeropen') {
  rewrite('offeropen', 'engine',
    "  if (neg.phase === 'terms') return null;\n  if (career.transferWindow === null) return null;",
    "  if (neg.phase === 'terms') return null;\n  if (false) return null;");
} else if (CONTROL === 'bidopen') {
  rewrite('bidopen', 'engine',
    '  if (!bid) return null;\n  if (career.transferWindow === null) return null;',
    '  if (!bid) return null;\n  if (false) return null;');
} else if (CONTROL === 'keenall') {
  rewrite('keenall', 'engine',
    '  return fa.rating <= mine - 6 && (fa.fromMyClub === true || fa.rating <= eleventhBestRating(career.squad));',
    '  return true;');
} else if (CONTROL === 'elevenopen') {
  rewrite('elevenopen', 'engine',
    '  return fa.rating <= mine - 6 && (fa.fromMyClub === true || fa.rating <= eleventhBestRating(career.squad));',
    '  return fa.rating <= mine - 6;');
} else if (CONTROL === 'elevenmine') {
  rewrite('elevenmine', 'engine',
    '  return fa.rating <= mine - 6 && (fa.fromMyClub === true || fa.rating <= eleventhBestRating(career.squad));',
    '  return fa.rating <= mine - 6 && fa.rating <= eleventhBestRating(career.squad);');
} else if (CONTROL === 'realflip') {
  rewrite('realflip', 'engine',
    "  const floor = fa.reason === 'unattached' && !fa.generated ? Math.max(FREE_AGENT_MIN_FEE, fa.value ?? 0) : FREE_AGENT_MIN_FEE;",
    '  const floor = FREE_AGENT_MIN_FEE;');
} else if (CONTROL === 'realcount') {
  rewrite('realcount', 'engine',
    "  let have = pool.filter(f => f.reason === 'unattached' && f.generated).length;",
    "  let have = pool.filter(f => f.reason === 'unattached').length;");
} else if (CONTROL === 'noseed') {
  rewrite('noseed', 'engine',
    '  if (!world && !historic && startYearsOn === 0) seedRealFreeAgents(state);',
    '');
} else if (CONTROL === 'eraseed') {
  rewrite('eraseed', 'engine',
    '  if (!world && !historic && startYearsOn === 0) seedRealFreeAgents(state);',
    '  if (!world) seedRealFreeAgents(state);');
} else if (CONTROL === 'worldseed') {
  rewrite('worldseed', 'engine',
    '  if (!world && !historic && startYearsOn === 0) seedRealFreeAgents(state);',
    '  if (!historic) seedRealFreeAgents(state);');
} else if (CONTROL === 'rollseed') {
  /* The summer seeds them again, the way a rollover would if it called the
     day one seed after its own top up. */
  rewrite('rollseed', 'engine',
    'export function decayFreeAgents(pool: FreeAgent[], nextSeason: number, gone: Set<string>): FreeAgent[] {\n  return pool',
    'export function decayFreeAgents(pool: FreeAgent[], nextSeason: number, gone: Set<string>): FreeAgent[] {\n  return [...pool.filter(f => !CM_REAL_FREE_AGENTS.some(r => r.name === f.name)), ...CM_REAL_FREE_AGENTS.map(r => ({ name: r.name, position: r.position, age: r.age, rating: r.rating, value: r.value, since: nextSeason - 1, reason: \'unattached\' as const }))]');
} else if (CONTROL === 'ledgersquad') {
  /* A man on a baked 2026 squad written into the ledger as unattached, and
     the file regenerated from it, ignoring the generator's own refusal. */
  const baked = [...ROSTER_SRC.matchAll(/\bn: '([^']+)'/g)].map(m => m[1]);
  const pick = baked[Math.floor(baked.length / 2)];
  LEDGER.unattached = [...LEDGER.unattached, { name: pick, tablePosition: 'Central Midfield', age: 27, valueUsd: 4000000, sources: LEDGER.unattached[0].sources.map((s, i) => ({ ...s, publisher: `control ${i}` })) }];
  LEDGER.population += 1;
  sources.faData = renderFile(LEDGER, buildFreeAgents(LEDGER, ROSTER_SRC).rows);
  console.log(`   [control ledgersquad: ${pick}, on a baked squad, written into the ledger and the file]`);
} else if (CONTROL === 'nodecay') {
  rewrite('nodecay', 'engine',
    '.filter(f => !gone.has(f.name) && (!isJourneyman(f) || nextSeason - f.since < 2))',
    '.filter(f => !gone.has(f.name))');
} else if (CONTROL === 'olddelete') {
  rewrite('olddelete', 'engine',
    '.filter(f => !gone.has(f.name) && (!isJourneyman(f) || nextSeason - f.since < 2))',
    '.filter(f => !gone.has(f.name) && nextSeason - f.since < 2)');
} else if (CONTROL === 'nosummer') {
  rewrite('nosummer', 'engine',
    '  const poolSummer = summerFreeAgents(career);',
    '  const poolSummer = { pool: career.freeAgents ?? [], retired: [] as { name: string; age: number; rating: number }[], left: [] as { name: string; age: number; rating: number }[] };');
} else if (CONTROL === 'nodecaywire') {
  rewrite('nodecaywire', 'engine',
    'const carried = decayFreeAgents(career.freeAgents ?? [], career.season + 1, gone);',
    'const carried = career.freeAgents ?? [];');
} else if (CONTROL === 'nodedupe') {
  rewrite('nodedupe', 'engine',
    '  return [...pool.filter(x => x.name !== fa.name), fa];',
    '  return [...pool, fa];');
} else if (CONTROL === 'noretired') {
  rewrite('noretired', 'engine',
    '  if ((state.retiredNames ?? []).includes(fa.name)) return pool;\n',
    '');
} else if (CONTROL === 'stalekeep') {
  rewrite('stalekeep', 'engine',
    '  return [...pool.filter(x => x.name !== fa.name), fa];',
    '  if (pool.some(x => x.name === fa.name)) return pool;\n  return [...pool.filter(x => x.name !== fa.name), fa];');
} else if (CONTROL === 'nomigrate') {
  rewrite('nomigrate', 'engine',
    '  if (fresh) state.freeAgents = [];\n  if (!Array.isArray(state.severance)) state.severance = [];',
    '  if (false) state.severance = [];');
} else if (CONTROL === 'nanbill') {
  rewrite('nanbill', 'engine',
    'return (career.severance ?? []).reduce((s, r) => s + r.weekly, 0);',
    'return career.severance ? career.severance.reduce((s, r) => s + r.weekly, 0) : NaN;');
} else if (CONTROL === 'noloadpool') {
  rewrite('noloadpool', 'engine',
    '    ensureFreeAgents(parsed);\n',
    '');
} else if (CONTROL === 'weekkey') {
  /* The second draft's guard, exactly: count down only when the week has
     moved on since the last countdown. It is the real drift the review found. */
  rewrite('weekkey', 'engine',
    '  if (state.severance && state.severance.length) {\n    state.severance = state.severance',
    '  if (state.severance && state.severance.length && (state as { k619?: number }).k619 !== state.week) {\n    (state as { k619?: number }).k619 = state.week;\n    state.severance = state.severance');
} else if (CONTROL === 'tickwild') {
  rewrite('tickwild', 'engine',
    '      .map(r => ({ ...r, weeksLeft: r.weeksLeft - 1 }))\n      .filter(r => r.weeksLeft > 0);\n  }\n  /* Round 471',
    '      .map(r => ({ ...r, weeksLeft: r.weeksLeft - 2 }))\n      .filter(r => r.weeksLeft > 0);\n  }\n  /* Round 471');
} else if (CONTROL === 'countfirst') {
  rewrite('countfirst', 'engine', COUNTDOWN, '');
  rewrite('countfirst', 'engine',
    '  tickFacilities(state);\n  tickBooks(state);',
    `${COUNTDOWN}  tickFacilities(state);\n  tickBooks(state);`);
} else if (CONTROL === 'resignnow') {
  rewrite('resignnow', 'engine',
    "  if (fa.fromMyClub && fa.since === career.season && !(fa.reason === 'expired' && canonical)) return 'justLeft';",
    "  if (fa.fromMyClub && fa.since === career.season) return 'justLeft';");
} else if (CONTROL === 'resignreleased') {
  rewrite('resignreleased', 'engine',
    "  if (releasedByYou(fa) || releasedByYouNames(career).has(fa.name)) return 'releasedByYou';",
    "  if (false) return 'releasedByYou';");
} else if (CONTROL === 'blocklist') {
  rewrite('blocklist', 'engine',
    "  if (releasedByYou(fa) || releasedByYouNames(career).has(fa.name)) return 'releasedByYou';",
    "  if (releasedByYou(fa)) return 'releasedByYou';");
} else if (CONTROL === 'livefree') {
  rewrite('livefree', 'engine',
    "  if (career.live) return 'midMatch';",
    "  if (false) return 'midMatch';");
} else if (CONTROL === 'gkfree') {
  rewrite('gkfree', 'engine',
    '  if (!canLeaveSquad(career, p)) {\n    /* canLeaveSquad is the gate.',
    '  if (false) {\n    /* canLeaveSquad is the gate.');
} else if (CONTROL === 'refsleft') {
  rewrite('refsleft', 'engine',
    '    xiIds: career.xiIds.map(id => (id === playerId ? null : id)),\n    setPieces: setPiecesWithout(career.setPieces, playerId),\n    incomingBids: (career.incomingBids ?? []).filter(b => b.playerId !== playerId),\n    severance: [...(career.severance ?? []), { name: p.name, weekly: sev.weekly, weeksLeft: sev.weeksLeft }],',
    '    severance: [...(career.severance ?? []), { name: p.name, weekly: sev.weekly, weeksLeft: sev.weeksLeft }],');
} else if (CONTROL === 'buykeeps') {
  rewrite('buykeeps', 'engine',
    '    freeAgents: (career.freeAgents ?? []).filter(f => f.name !== mp.name),\n',
    '');
} else if (CONTROL === 'fillkeeps') {
  rewrite('fillkeeps', 'engine',
    "    return out.filter(f => !inSquad.has(f.name)).flatMap(f => {\n      const departed = f.reason === 'expired' && f.since === season\n        ? rosterExits.find(exit => exit.kind === 'release' && exit.player.name === f.name)?.player : undefined;\n      const linked = freeAgentRecord(rosterCareer, { ...f, ...(departed?.worldRosterKey ? { worldRosterKey: departed.worldRosterKey } : {}) }, departed?.id);\n      if (linked && (linked.status !== 'released' || linked.owner !== null)) return [];\n      return [linked ? { ...f, worldRosterKey: linked.key } : f];\n    });",
    "    return out.flatMap(f => {\n      const departed = f.reason === 'expired' && f.since === season\n        ? rosterExits.find(exit => exit.kind === 'release' && exit.player.name === f.name)?.player : undefined;\n      const linked = freeAgentRecord(rosterCareer, { ...f, ...(departed?.worldRosterKey ? { worldRosterKey: departed.worldRosterKey } : {}) }, departed?.id);\n      if (linked?.status === 'retired') return [];\n      return [linked ? { ...f, worldRosterKey: linked.key } : f];\n    });");
} else if (CONTROL === 'fillreleased') {
  rewrite('fillreleased', 'engine',
    '  const letGo = new Set(released);',
    '  const letGo = new Set<string>();');
} else if (CONTROL === 'inventedletgo') {
  /* The verifier's control on the second build: the fallback list's half of
     the rule, which no check could see. */
  rewrite('inventedletgo', 'engine',
    '    .filter(p => !letGo.has(p.name) && !taken.has(p.name) && !retired.has(p.name) && band(p.rating)',
    '    .filter(p => !taken.has(p.name) && !retired.has(p.name) && band(p.rating)');
} else if (CONTROL === 'fillwage') {
  rewrite('fillwage', 'engine',
    '    player.wage = askingWage.get(mp.name) ?? wageFor(player);',
    '    player.wage = wageFor(player);');
} else if (CONTROL === 'faid') {
  rewrite('faid', 'engine',
    "    id: freeSquadId(career.squad, restored?.id ?? `fa-${slug(fa.name)}-s${career.season}`),",
    "    id: restored?.id ?? `fa-${slug(fa.name)}-s${career.season}`,");
} else if (CONTROL === 'nojourneymen') {
  rewrite('nojourneymen', 'engine',
    '  if (have >= FREE_AGENT_POOL_TARGET) return;',
    '  return;');
} else if (CONTROL === 'movekeeps') {
  rewrite('movekeeps', 'engine',
    "    let out = moving ? carried.filter(f => f.reason !== 'unattached') : carried;",
    "    let out = carried;");
} else if (CONTROL === 'goodjourneymen') {
  rewrite('goodjourneymen', 'engine',
    '    const rating = clamp(Math.round(level) - cInt(`${seed}|r`, 20, 26), 40, 99);',
    '    const rating = clamp(Math.round(level) + 2, 40, 99);');
} else if (CONTROL === 'unflagged') {
  rewrite('unflagged', 'engine',
    '      generated: true,\n      since: state.season,',
    '      since: state.season,');
} else if (CONTROL === 'novalue') {
  rewrite('novalue', 'engine',
    "      wage: freeAgentTerms({ name, position, age, rating, value: worth, since: state.season, reason: 'unattached' }).wage,",
    "      wage: freeAgentTerms({ name, position, age, rating, value: undefined, since: state.season, reason: 'unattached' }).wage,");
} else if (CONTROL === 'jmworth') {
  rewrite('jmworth', 'engine',
    '      value: JOURNEYMAN_VALUE,\n',
    '      value: worth,\n');
} else if (CONTROL === 'feefloor') {
  rewrite('feefloor', 'engine',
    "  const fee = Math.max(floor, Math.round(wage * years * 0.045 * 10) / 10, renewal?.fee ?? 0);",
    "  const fee = Math.max(0.1, Math.round(wage * years * 0.045 * 10) / 10, renewal?.fee ?? 0);");
} else if (CONTROL === 'nofee') {
  rewrite('nofee', 'engine',
    '    budget: Math.round((career.budget - fee) * 10) / 10,\n    squad: [...career.squad, player],\n    freeAgents: pool.filter(x => x.name !== fa.name),',
    '    squad: [...career.squad, player],\n    freeAgents: pool.filter(x => x.name !== fa.name),');
} else if (CONTROL === 'marketreleased') {
  /* Release AZ fix pass 3 (the lead's finding 3): both anchors below went stale at Round 634 (02f7a00a put
     the loan filter after this one, 1606068d made the deal check return a reason), so these two controls
     aborted on every head before this train. Each now cuts the same rule from today's line. */
  rewrite('marketreleased', 'engine',
    ' && !released.has(p.name) && !onLoanOut.some(mine => sameManNearAge(mine, p)));',
    ' && !onLoanOut.some(mine => sameManNearAge(mine, p)));');
} else if (CONTROL === 'buyreleased') {
  rewrite('buyreleased', 'engine',
    '  if (releasedByYouNames(career).has(mp.name)) return `You released ${mp.name}. He will not sign for you again.`;\n  /* Round 634: nor a man you have out on loan',
    '  /* Round 634: nor a man you have out on loan');
} else if (CONTROL === 'ownclub') {
  /* Release AZ fix pass 4: the market lists my own club's world roster again, ledger or none (Round 1339: the
     rule now holds in every career, so the anchor is the one line that drops my club). */
  rewrite('ownclub', 'engine',
    '  if (!held) return fallback.filter(p => p.club !== career.clubName);\n',
    '  if (!held) return fallback;\n');
  rewrite('ownclub', 'engine',
    '    if (club === current.clubName) continue;\n',
    '');
} else if (CONTROL === 'noreleasedlist') {
  rewrite('noreleasedlist', 'engine',
    '    releasedNames: (career.releasedNames ?? []).includes(p.name)\n      ? career.releasedNames\n      : [...(career.releasedNames ?? []), p.name],\n',
    '');
} else if (CONTROL === 'projall') {
  rewrite('projall', 'fin',
    '  const wagesLeft = round2((squadWeekly * weeksLeft + settlementsLeft) / 1000);',
    '  const wagesLeft = round2((wageBill(state) / 1000) * weeksLeft);');
} else if (CONTROL === 'cardrelease') {
  rewrite('cardrelease', 'card',
    '              const block = releaseBlock(career, p);',
    '              const block = null as ReleaseBlock | null;');
} else if (CONTROL === 'cardsign') {
  rewrite('cardsign', 'pool',
    "    const block = freeAgentBlock(career, f, years);",
    "    const block = null as FreeAgentBlock | null;");
} else if (CONTROL === 'termsdrift') {
  rewrite('termsdrift', 'engine',
    "  const { wage, years, fee } = freeAgentTerms(fa, career, selectedYears);",
    "  const { wage, years, fee } = { ...freeAgentTerms(fa, career, selectedYears), wage: freeAgentTerms(fa, career, selectedYears).wage + 1 };");
} else if (CONTROL === 'onetap') {
  rewrite('onetap', 'card',
    '                      onClick={() => setConfirmId(confirming ? null : p.id)}',
    '                      onClick={() => onRelease(p.id)}');
} else if (CONTROL === 'realname') {
  /* Filled in below, once the real names are loaded: the control needs a real
     name nothing in this world already uses, or the used set re-rolls it. */
} else if (CONTROL === 'curvecopy') {
  /* Applied in section 18, where the generator's source is read. */
} else if (CONTROL) {
  console.log(`   FAIL unknown control ${CONTROL}`);
  process.exit(1);
}

const SRC = `${TMP_URL}/clubManager.ts`;
const FIN = `${TMP_URL}/clubManagerFinances.ts`;
const CARD = `${TMP_URL}/ContractsCard.tsx`;
const FA_POOL = TMP_URL + '/FreeAgentPool.tsx';

/* The finance module and the card import the engine through the alias, which
   would be the untouched file on disk. Pointing both at the rewritten copy
   keeps one engine behind everything this harness calls, so a card control
   and an engine control are measured against the same rules. */
const toEngine = (s) => s.replaceAll("from '@/lib/clubManager'", `from '${SRC}'`);

/* Round 1033: the real free agent file the engine reads, through one path the
   harness controls, so the ledgersquad control can hand the engine a ledger
   with a baked squad man in it and section 18 sees the engine's own pool. */
const FA_DATA = `${TMP_URL}/clubManagerFreeAgents2026.ts`;
const FA_IMPORT = "import { CM_REAL_FREE_AGENTS } from '@/data/clubManagerFreeAgents2026';";

// These copies live outside src. Resolve their sibling imports from the
// original directories while retaining the mutated engine and pool above.
function resolveSiblings(source, directory) {
  return source.replace(/(\bfrom\s+|\bimport\(\s*)(['"])\.\//g, (_, prefix, quote) =>
    prefix + quote + ROOT_URL + '/src/' + directory + '/');
}

function bundle(outfile) {
  if (sources.engine.split(FA_IMPORT).length !== 2) { console.log('   FAIL the engine no longer imports the real free agent file the way section 18 expects'); process.exit(1); }
  fs.writeFileSync(FA_DATA, sources.faData);
  fs.writeFileSync(SRC, resolveSiblings(sources.engine, 'lib').replace(FA_IMPORT, `import { CM_REAL_FREE_AGENTS } from '${FA_DATA}';`));
  fs.writeFileSync(FIN, resolveSiblings(toEngine(sources.fin), 'lib'));
  const poolImport = "from '@/components/club-manager/FreeAgentPool'";
  if (sources.card.split(poolImport).length !== 2) { console.log('   FAIL the card no longer imports exactly one shared free-agent pool'); process.exit(1); }
  fs.writeFileSync(FA_POOL, resolveSiblings(toEngine(sources.pool), 'components/club-manager'));
  fs.writeFileSync(CARD, resolveSiblings(toEngine(sources.card), 'components/club-manager').replace(poolImport, 'from ' + JSON.stringify(FA_POOL)));
  fs.writeFileSync(path.join(TMP, 'entry.mjs'), `
export * as cm from '${SRC}';
export * as fin from '${FIN}';
export { ContractsCard } from '${CARD}';
export { readWorldRoster } from '${ROOT_URL}/src/lib/clubManagerWorldRoster.ts';
export { HISTORIC_ROSTERS } from '${ROOT_URL}/src/lib/clubManagerEras.ts';
export { CM_REAL_FREE_AGENTS } from '${FA_DATA}';
import React from '${NM}/react/index.js';
import { renderToStaticMarkup } from '${NM}/react-dom/server.node.js';
export const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
`);
  execSync(`"${ESBUILD}" "${path.join(TMP, 'entry.mjs')}" --bundle --format=cjs --platform=node --jsx=automatic --outfile="${outfile}" --alias:@=${JSON.stringify(`${ROOT_URL}/src`)} --log-level=error`, {
    stdio: 'pipe',
    env: { ...process.env, NODE_PATH: NM },
  });
}

globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

if (CONTROL === 'realname') {
  /* The control needs a real name that nothing in this world already uses,
     or the used set re-rolls it away and the control changes nothing: a man
     from a historic era who is not in the 2026 rosters. Read off a first
     bundle of the untouched source, written to its own file so the require
     cache cannot hand it back as the real bundle. */
  const PRE = path.join(TMP, 'pre.cjs');
  bundle(PRE);
  const pre = createRequire(import.meta.url)(PRE);
  /* Round 832: the era squads load with the era; fetch them before reading them. */
  await pre.cm.ensureAllEraRosters();
  const now = new Set(Object.values(pre.cm.CM_ROSTERS).flat().map(p => p.n));
  const realName = Object.values(pre.HISTORIC_ROSTERS).flatMap(w => Object.values(w).flat()).map(p => p.n).find(n => !now.has(n));
  if (!realName) { console.log('   FAIL control realname found no historic name outside the 2026 world'); process.exit(1); }
  rewrite('realname', 'engine',
    '    let name = makeGeneratedName(seed);\n    for (let j = 1; used.has(name) && j < 25; j++)',
    `    let name = ${JSON.stringify(realName)};\n    for (let j = 1; used.has(name) && j < 25; j++)`);
}

bundle(BUNDLE);
const { cm, fin, ContractsCard, readWorldRoster, HISTORIC_ROSTERS, render, CM_REAL_FREE_AGENTS } = createRequire(import.meta.url)(BUNDLE);
/* Round 832: HISTORIC_ROSTERS fills as each era loads, so load all three first. */
await cm.ensureAllEraRosters();

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0; };
const CLUBS = ['Everton', 'Brentford', 'Napoli', 'Ajax', 'Arsenal'];
const REAL_NAMES = new Set([
  ...Object.values(cm.CM_ROSTERS).flat().map(p => p.n),
  ...Object.values(HISTORIC_ROSTERS).flatMap(w => Object.values(w).flat()).map(p => p.n),
]);
/* Round 1033: a modern day one also lists today's real free agents, who are
   unattached too. The journeyman checks are about the made up six, so they
   read the made up six: anybody unattached who is not a real free agent. */
const REAL_FA = new Set(CM_REAL_FREE_AGENTS.map(r => r.name));
const isJourneyman = (f) => f.reason === 'unattached' && !REAL_FA.has(f.name);

const mulberry32 = (a) => () => {
  a |= 0; a = (a + 0x6D2B79F5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const real = Math.random;
const seeded = (seed, fn) => { Math.random = mulberry32(seed); try { return fn(); } finally { Math.random = real; } };
const clone = (x) => JSON.parse(JSON.stringify(x));
const seniorsOf = (st) => st.squad.filter(p => !p.isYouth && p.age >= 20);

/** The worst contract on the books: what an exploiting manager would sack. */
const worstContract = (st) => st.squad
  .filter(p => !p.onLoan && !p.isYouth && p.age >= 20)
  .slice()
  .sort((a, b) => (b.wage ?? 0) / Math.max(1, b.rating) - (a.wage ?? 0) / Math.max(1, a.rating))[0];

console.log('simFreeAgents');
console.log(`   ${CLUBS.length} clubs${CONTROL ? `, CONTROL=${CONTROL}` : ''}`);

/* ═══════════════ 1) THE SECTION THAT PROVES THE ROUND ═══════════════ */
console.log('1) ending a contract costs, and the wage bill still sees it');
{
  const drops = [];
  const kept = [];
  for (let i = 0; i < CLUBS.length; i += 1) {
    seeded(4000 + i, () => {
      const st = cm.startCareer(CLUBS[i]);
      cm.ensureFreeAgents(st);
      const p = worstContract(st);
      if (!p) return;
      const before = cm.wageBill(st);
      const wage = p.wage ?? 0;
      const after = cm.releasePlayer(st, p.id);
      if (!after) { fail(`${CLUBS[i]}: could not release the worst contract at all`); return; }
      const now = cm.wageBill(after);
      /* How much of his wage actually left the bill. 1 means the release was
         free, 0 means it cost exactly what he cost. */
      drops.push((before - now) / Math.max(1, wage));
      kept.push(cm.severanceBill(after) / Math.max(1, wage));
    });
  }
  if (drops.length < 3) fail(`only ${drops.length} clubs produced a release to measure`);
  console.log(`   of the released wage, ${(mean(drops) * 100).toFixed(1)}% left the bill and ${(mean(kept) * 100).toFixed(1)}% stayed as a settlement`);
  if (!(mean(drops) < 0.75)) {
    fail(`releasing a man removed ${(mean(drops) * 100).toFixed(1)}% of his wage from the bill, so termination is close to free (ceiling 75%)`);
  } else {
    ok(`a release keeps ${(mean(kept) * 100).toFixed(1)}% of the wage on the books as a settlement`);
  }
  if (!(mean(kept) > 0.2)) fail(`the settlement is only ${(mean(kept) * 100).toFixed(1)}% of the wage, which is not a cost (floor 20%)`);
  else ok(`the settlement is a real liability, not a token`);
}

/* ═══════════════ 2) and it is sized so releasing does not beat keeping ═══════════════ */
console.log('2) sacking the worst contracts does not beat keeping them');
{
  /* TWO MEASUREMENTS, because the first draft had only one and it could not
     see the thing that matters. Cap room freed straight after a release is the
     WEEKLY half of the cost and reads the same whatever the settlement's
     length: cut a 108 week settlement to 16 and it still printed 49.6%, and
     every section stayed green while a release cost about 15% of what keeping
     the man would have. So the second measurement is the whole settlement,
     weekly times weeks, against what keeping him would have cost over the
     weeks his deal had left, worked out here off the state rather than read
     back from severanceFor, so the helper cannot mark its own homework. */
  const capHeadroom = (st) => (st.wageCap ?? cm.wageCapFrom(cm.wageBill(st))) - cm.wageBill(st);
  const ratios = [];
  const shares = [];
  for (let i = 0; i < CLUBS.length; i += 1) {
    seeded(4200 + i, () => {
      const base = cm.startCareer(CLUBS[i]);
      cm.ensureFreeAgents(base);
      const before = capHeadroom(base);
      let st = base;
      let wagesOut = 0;
      for (let k = 0; k < 2; k += 1) {
        const p = worstContract(st);
        if (!p) break;
        const next = cm.releasePlayer(st, p.id);
        if (!next) break;
        const wage = p.wage ?? 0;
        wagesOut += wage;
        const seasonWeeks = st.calendar.length;
        const remaining = (seasonWeeks - st.week) + Math.max(0, (p.contractYears ?? 1) - 1) * seasonWeeks;
        const keepingCost = wage * Math.min(remaining, 2 * seasonWeeks);
        const row = next.severance[next.severance.length - 1];
        if (row && keepingCost > 0) shares.push((row.weekly * row.weeksLeft) / keepingCost);
        st = next;
      }
      if (wagesOut > 0) ratios.push((capHeadroom(st) - before) / wagesOut);
    });
  }
  if (ratios.length < 3) fail(`only ${ratios.length} clubs produced two releases to measure`);
  console.log(`   of the wages sacked, ${(mean(ratios) * 100).toFixed(1)}% came back as cap headroom`);
  /* Ceiling from the mechanism rather than taste: the settlement rate is half,
     so a correct engine returns about half and anything near all of it means
     the liability is not being counted. */
  if (!(mean(ratios) < 0.75)) {
    fail(`sacking returned ${(mean(ratios) * 100).toFixed(1)}% of the wages as cap room, so the release button is a way to buy space (ceiling 75%)`);
  } else {
    ok(`sacking returns only ${(mean(ratios) * 100).toFixed(1)}% of the wages as cap room (ceiling 75%)`);
  }
  /* Floor from the mechanism too: half the wage for every week he was owed
     reads about 0.5 (a touch over, because the weekly figure rounds up), and a
     settlement that ends early is what drags it down. */
  console.log(`   over ${shares.length} releases, the settlement is ${(mean(shares) * 100).toFixed(1)}% of what keeping the man would have cost`);
  if (shares.length < 6) fail(`only ${shares.length} releases produced a settlement to size`);
  else if (!(mean(shares) > 0.4)) {
    fail(`a settlement is only ${(mean(shares) * 100).toFixed(1)}% of what keeping him would have cost, so releasing beats keeping (floor 40%)`);
  } else {
    ok(`a settlement costs ${(mean(shares) * 100).toFixed(1)}% of keeping him over the rest of his deal (floor 40%)`);
  }
}

/* ═══════════════ 3) the window bypass is exactly one door wide ═══════════════ */
console.log('3) a free agent signs out of window, and nothing else does');
{
  /* EACH PROBE MUST WORK WITH THE WINDOW OPEN FIRST. The first draft called
     makeOffer with no negotiation and acceptBid with no bid, so both returned
     null for reasons that had nothing to do with the window, and deleting
     either window guard left this section green. Now every door is opened
     with the window open (and must open), then tried again with only the
     window changed (and must stay shut). */
  const st = seeded(4400, () => cm.startCareer('Everton'));
  cm.ensureFreeAgents(st);
  const open = { ...st, transferWindow: 'summer', windowWeeksLeft: 4 };
  const shut = { ...st, transferWindow: null, windowWeeksLeft: 0 };
  const mp = { name: 'Window Probe', club: 'Probe Town', position: 'MID', age: 25, rating: 70, price: 10 };
  const negotiating = seeded(4401, () => cm.startNegotiation(open, mp));
  const seller = st.squad.find(p => !p.onLoan && p.position !== 'GK' && cm.canLeaveSquad(st, p));
  const bid = seller ? { playerId: seller.id, playerName: seller.name, club: 'Probe Town', offer: 5, status: 'open' } : null;
  const doors = [
    ['startNegotiation', () => cm.startNegotiation(open, mp), () => cm.startNegotiation(shut, mp)],
    ['makeOffer', () => negotiating && cm.makeOffer(negotiating, 1), () => negotiating && cm.makeOffer({ ...negotiating, transferWindow: null, windowWeeksLeft: 0 }, 1)],
    ['acceptBid', () => bid && cm.acceptBid({ ...open, incomingBids: [bid] }, seller.id), () => bid && cm.acceptBid({ ...shut, incomingBids: [bid] }, seller.id)],
  ];
  let openDoors = 0;
  let blind = 0;
  for (const [name, withOpen, withShut] of doors) {
    const a = seeded(4402, () => { try { return withOpen(); } catch { return null; } });
    if (!a) { blind += 1; fail(`${name} refuses even with the window open, so it cannot show the window doing anything`); continue; }
    const b = seeded(4402, () => { try { return withShut(); } catch { return null; } });
    if (b) { openDoors += 1; fail(`${name} still works with the window shut, so the bypass is wider than one door`); }
  }
  if (!openDoors && !blind) ok(`all ${doors.length} transfer paths work with the window open and refuse with it shut`);

  /* And the one door that must be open. */
  const pool = [{ name: 'Free Man', position: 'MID', age: 27, rating: 60, since: shut.season, reason: 'expired' }];
  const withPool = { ...shut, freeAgents: pool };
  const signed = cm.signFreeAgent(withPool, 'Free Man');
  if (!signed) fail('a free agent cannot be signed with the window shut, which is the one thing this round is for');
  else if (!signed.squad.some(p => p.name === 'Free Man')) fail('signFreeAgent returned a state without the man in it');
  else if ((signed.freeAgents ?? []).some(f => f.name === 'Free Man')) fail('the man is in the squad AND still in the pool');
  else ok('a free agent signs with the window shut, and leaves the pool when he does');
}

/* ═══════════════ 4) the pool is not a free upgrade rack ═══════════════ */
console.log('4) the pool stays weak and clears itself out');
{
  const st = seeded(4600, () => cm.startCareer('Everton'));
  cm.ensureFreeAgents(st);
  const level = st.clubStrengths[st.clubName];
  /* THE CAP IS LIFTED, so interest is the only rule that can refuse him. The
     first draft left it in place, the 95 rated man's wage blew through it, and
     making every free agent keen left this check green. The weak twin must
     sign in the same conditions, or the refusal proves nothing. */
  const lifted = { ...st, wageCap: Number.MAX_SAFE_INTEGER };
  const star = { name: 'Superstar', position: 'ST', age: 26, rating: 95, value: 1, since: st.season - 1, reason: 'unattached' };
  const journeyman = { ...star, name: 'Journeyman', rating: Math.floor(level) - 10 };
  if (!cm.signFreeAgent({ ...lifted, freeAgents: [journeyman] }, 'Journeyman')) {
    fail('a weak free agent is refused with the cap lifted, so the refusal of a strong one cannot be pinned on interest');
  } else if (cm.signFreeAgent({ ...lifted, freeAgents: [star] }, 'Superstar')) {
    fail('a 95 rated free agent signs for a mid table club, so the pool is a free upgrade rack');
  } else {
    ok('a far better player than the club refuses to sign, and a weak one in the same spot signs');
  }
  /* And it clears its cover rather than piling up, but never the men. Round
     1597 (the owner: a man you do not re-sign "just dissapear[s] from the
     game"): only a made up journeyman is gone after two summers, because the
     top up makes six of them a season. A man whose deal ran out stays until a
     club signs him or he retires; summerFreeAgents ages him, not this, so the
     decay must leave him exactly as it found him. The interest rule is what
     keeps a bench of good free agents from building up for you. */
  const poolNow = [
    { name: 'Fresh', position: 'MID', age: 27, rating: 70, since: 5, reason: 'unattached', generated: true },
    { name: 'Stale', position: 'MID', age: 30, rating: 70, since: 3, reason: 'unattached', generated: true },
    { name: 'Walked', position: 'CB', age: 30, rating: 70, since: 3, reason: 'expired', fromMyClub: true },
    { name: 'Dead', position: 'GK', age: 36, rating: 66, since: 5, reason: 'expired' },
  ];
  const after = cm.decayFreeAgents(poolNow, 6, new Set(['Dead']));
  const names = after.map(f => f.name);
  if (names.includes('Stale')) fail('a journeyman unsigned for three seasons is still in the pool');
  else if (!names.includes('Fresh')) fail('a journeyman who has been free for one season was dropped too early');
  else if (!names.includes('Walked')) fail('a man whose deal ran out three summers ago was deleted from the pool: he is gone from the game');
  else if (names.includes('Dead')) fail('a retired man survived the summer in the pool');
  else ok(`the pool clears its cover and keeps the men: kept ${names.join(', ')}, dropped Stale and Dead`);
  const fresh = after.find(f => f.name === 'Fresh');
  if (!(fresh && fresh.rating === 69 && fresh.age === 28)) {
    fail(`an unsigned journeyman does not decay: expected 69 rated and 28, got ${fresh ? `${fresh.rating} and ${fresh.age}` : 'nothing'}`);
  } else {
    ok('an unsigned journeyman loses a year and a rating point over the summer');
  }
  const walked = after.find(f => f.name === 'Walked');
  if (!(walked && walked.rating === 70 && walked.age === 30)) fail(`the decay aged a man it does not own: Walked came out ${walked ? `${walked.rating} rated and ${walked.age}` : 'missing'}, expected 70 and 30`);
  else ok('the decay leaves a man whose deal ran out to the list\'s own summer');
  /* AND THE ROLLOVER ACTUALLY CALLS IT. The first draft tested the exported
     function alone, with a note saying the rollover could not be driven from a
     synthetic state. It can: startNextSeason runs on a startCareer state. This
     one asks only whether the summer runs the decay at all (the man ages),
     because which men the decay keeps is the check above. */
  const st2 = seeded(4610, () => cm.startCareer('Everton'));
  st2.freeAgents = [
    { name: 'Fresh Probe', position: 'CM', age: 27, rating: 60, since: st2.season, reason: 'unattached', generated: true },
    /* Round 1597: free two summers already, 29 so he cannot retire (nobody does before 32). */
    { name: 'Walked Probe', position: 'CB', age: 29, rating: 60, since: st2.season - 2, reason: 'expired', fromMyClub: true },
  ];
  const n = seeded(4611, () => cm.startNextSeason(st2));
  const fp = (n.freeAgents ?? []).find(f => f.name === 'Fresh Probe');
  if (!(fp && fp.rating === 59 && fp.age === 28)) fail(`a real rollover did not run the decay: Fresh Probe came out ${fp ? `${fp.rating} rated and ${fp.age}` : 'missing'}, expected 59 and 28`);
  else ok('a real rollover runs the decay over the journeymen');
  const wp = (n.freeAgents ?? []).find(f => f.name === 'Walked Probe');
  if (!(wp && wp.age === 30)) fail(`a real rollover lost or did not age a man whose deal ran out two summers ago: Walked Probe came out ${wp ? `${wp.age}` : 'missing'}, expected on the list at 30`);
  else ok(`a real rollover keeps a man whose deal ran out two summers ago, a year older (${wp.rating} rated at 30)`);
}

/* ═══════════════ 5) the pool cannot hold a duplicate or a dead man ═══════════════ */
console.log('5) no duplicates, and nobody who retired');
{
  const st = seeded(4800, () => cm.startCareer('Everton'));
  cm.ensureFreeAgents(st);
  const p = worstContract(st);
  if (!p) fail('no releasable player to test with');
  else {
    const once = cm.releasePlayer(st, p.id);
    if (!once) fail('could not release');
    else {
      /* OFFER THE DUPLICATE, do not just count the pool after one release.
         The first draft released one man and asserted his one name appeared
         once, which is true of any list built by one push: addFreeAgent's
         dedupe was never reached, and deleting it outright left this section
         entirely green. A check the control cannot break is not checking
         anything.

         So put him back in the squad under a new id, the way a man who walked
         free and came back would arrive, and release him a second time. */
      const back = {
        ...once,
        squad: [...once.squad, { ...p, id: `${p.id}-again` }],
      };
      const twice = cm.releasePlayer(back, `${p.id}-again`);
      const names = ((twice ?? once).freeAgents ?? []).map(f => f.name);
      const dupes = names.filter((n, i) => names.indexOf(n) !== i);
      if (!twice) {
        fail('releasing a man whose name is already in the pool returned null, so the second release is refused rather than deduped');
      } else if (dupes.length) {
        fail(`the pool holds duplicates after the same man was offered twice: ${dupes.slice(0, 3).join(', ')}`);
      } else {
        ok(`the same man offered to the pool twice appears once (pool holds ${names.length})`);
      }
      /* A retired name can never enter. RELEASED FROM A SQUAD THAT CAN SPARE
         HIM. The first draft released Ghost from `once`, which sat on the
         senior floor, so the release itself was refused and the check printed
         ok without addFreeAgent ever running. A refusal now fails. */
      const withRetired = { ...back, retiredNames: [...(back.retiredNames ?? []), 'Ghost'] };
      const q = withRetired.squad.find(x => !x.isYouth && x.age >= 20 && !x.onLoan && x.position !== 'GK' && x.id !== `${p.id}-again`);
      if (!q) fail('no senior to rename Ghost');
      else {
        const after = cm.releasePlayer({ ...withRetired, squad: withRetired.squad.map(x => (x.id === q.id ? { ...x, name: 'Ghost' } : x)) }, q.id);
        if (!after) fail('the Ghost release was refused, so the retired name guard was never reached');
        else if ((after.freeAgents ?? []).some(f => f.name === 'Ghost')) fail('a retired name entered the free agent pool');
        else ok('a retired name cannot enter the pool, on a release that went through');
      }
      /* A FRESH RELEASE REPLACES AN OLD RECORD. The first build kept whatever
         record the pool already had for the name, so a man with a stale row
         (not from my club, an old season) kept it through a new release and
         signFreeAgent took him straight back while his new settlement ran. */
      const stale = {
        ...back,
        freeAgents: [...(back.freeAgents ?? []).filter(f => f.name !== p.name),
          { name: p.name, position: p.position, age: p.age, rating: p.rating, value: p.value, since: back.season - 1, reason: 'unattached' }],
      };
      const again = cm.releasePlayer(stale, `${p.id}-again`);
      const records = (again?.freeAgents ?? []).filter(f => f.name === p.name);
      if (!again) fail('the release over a stale record was refused, so the record rule was never reached');
      else if (!records.some(f => f.reason === 'released' && f.fromMyClub === true && f.since === again.season)) {
        fail(`a fresh release left the old record in charge (${records.map(f => `${f.reason} since ${f.since}`).join(', ') || 'none'}), so he can be signed straight back`);
      } else {
        ok('a fresh release replaces a stale record for the same man');
      }
    }
  }
}

/* ═══════════════ 6) a save written before this round still loads ═══════════════ */
console.log('6) an old save opens and plays on');
{
  /* READ BEFORE ANYTHING REPAIRS IT, then played. The first draft repaired the
     save and then read the bill, which reads the same with or without the
     repair, and its check was `bill <= 0`, which a NaN passes. The card reads
     wageBill the moment a save loads, before any week is played, so that is
     where a missing list has to be survivable. The leftover field from the
     second draft (severanceTickedWeek) rides along, because real saves carry
     it and it must be harmless. */
  const st = seeded(5000, () => cm.startCareer('Everton'));
  const old = clone(st);
  delete old.freeAgents;
  delete old.severance;
  old.severanceTickedWeek = old.week;
  const bill = cm.wageBill(old);
  if (!Number.isFinite(bill) || bill <= 0) fail(`the wage bill of an old save is not a real number before it is repaired (${bill})`);
  else ok(`an old save's wage bill reads ${bill} thousand before anything repairs it`);
  const r = seeded(5001, () => cm.playNextEntry(old, { skipHalftime: true }));
  if (!Array.isArray(r.state.freeAgents) || !Array.isArray(r.state.severance)) {
    fail('an old save is not repaired on its first week, so every screen that reads the two lists breaks');
  } else if (!(r.state.week > old.week)) {
    fail(`an old save did not play on: week ${old.week} became ${r.state.week}`);
  } else {
    ok('an old save plays a week and comes out with both lists');
  }
  /* And the moment it is OPENED, not only once a week is played. The card
     shows its free agent list straight after loading, and every save that
     predates this round is an old one, so the journeymen have to be there
     before a ball is kicked. */
  const saved = clone(st);
  delete saved.freeAgents;
  delete saved.severance;
  const realGet = globalThis.localStorage.getItem;
  globalThis.localStorage.getItem = (k) => (k === 'dukb-club-manager-save' ? JSON.stringify(saved) : null);
  let loaded = null;
  try { loaded = cm.loadCareer(); } finally { globalThis.localStorage.getItem = realGet; }
  const onOpen = (loaded?.freeAgents ?? []).filter(f => f.reason === 'unattached').length;
  if (!loaded) fail('an old save did not load at all, so the free agent check on opening never ran');
  else if (onOpen < cm.FREE_AGENT_POOL_TARGET) fail(`an old save opens with ${onOpen} journeymen before a ball is kicked, so the card shows an empty list until the first week`);
  else ok(`an old save opens with ${onOpen} journeymen before a ball is kicked`);
}

/* ═══════════════ 7) THE CLOCK ═══════════════ */
console.log('7) one week billed is one week counted off the settlement');
{
  /* MEASURED PER WEEK CHARGED, NOT PER CALL. Two earlier drafts divided the
     countdown by playNextEntry calls, and one call can run several calendar
     entries (a window week, the weeks somebody else plays), each charged by
     tickBooks. That read the correct engine as counting 1.25 a week, so a
     week keyed guard went in to "fix" it, and the guard then skipped the
     countdown whenever a bye came before a match: 73 weeks charged against a
     54 week quote at Everton. books.season.weeks goes up once per charge, so
     it is the clock the countdown has to keep. */
  const st = seeded(6000, () => cm.startCareer('Everton'));
  cm.ensureFreeAgents(st);
  const p = worstContract(st);
  if (!p) fail('no releasable player');
  else {
    const quoted = cm.severanceFor(st, p).weeksLeft;
    let s2 = cm.releasePlayer(st, p.id);
    const left = (s) => (s.severance ?? []).find(r => r.name === p.name)?.weeksLeft ?? 0;
    if (!s2) fail('could not release');
    else {
      let charges = 0;
      let counted = 0;
      let calls = 0;
      seeded(6001, () => {
        while (calls < 40 && left(s2) > 0) {
          const weeksBefore = s2.books?.season?.weeks ?? 0;
          const leftBefore = left(s2);
          const r = cm.playNextEntry(s2, { skipHalftime: true });
          if (r.kind === 'seasonOver' || r.state.season !== s2.season) break;
          /* The call that clears the row is left out: it can charge weeks after
             the row has gone (a window week and a bye in the same call), and
             those are not weeks the settlement was running. */
          if (left(r.state) === 0) break;
          charges += (r.state.books?.season?.weeks ?? 0) - weeksBefore;
          counted += leftBefore - left(r.state);
          s2 = r.state;
          calls += 1;
          if (s2.sacked) break;
        }
      });
      const rate = counted / Math.max(1, charges);
      console.log(`   ${calls} calls charged ${charges} weeks and counted ${counted} off a quote of ${quoted}: ${rate.toFixed(2)} counted per week charged`);
      if (charges < 8) {
        fail(`only ${charges} weeks were charged, too few to measure the rate`);
      } else if (rate > 1.05) {
        fail(`the settlement counts down ${rate.toFixed(2)} times per week charged, so it ends sooner than the ${quoted} weeks quoted and the cost is never paid`);
      } else if (rate < 0.95) {
        /* BOTH directions. A quote wrong in the manager's favour is still
           wrong, and the first draft of this check only caught an overrun. */
        fail(`the settlement counts down only ${rate.toFixed(2)} times per week charged, so it is billed for longer than the ${quoted} weeks quoted`);
      } else {
        ok(`one week charged is one week counted (${rate.toFixed(2)} over ${charges} weeks)`);
      }
    }
  }
  /* AND THE LAST WEEK IS BILLED. A row with one week left must be charged
     that week before it clears; counting first cleared it before the charge,
     so a 54 week quote billed 53. Measured as money, paired: the same save
     with and without the row, played the same entry with the same seed. The
     squad's wages are identical in both, so the difference in player wages
     is exactly what the row was billed. */
  const base = seeded(6010, () => cm.startCareer('Everton'));
  const withRow = { ...clone(base), severance: [{ name: 'Last Week Probe', weekly: 7, weeksLeft: 1 }] };
  const withoutRow = { ...clone(base), severance: [] };
  const a = seeded(6011, () => cm.playNextEntry(withRow, { skipHalftime: true }).state);
  const b = seeded(6011, () => cm.playNextEntry(withoutRow, { skipHalftime: true }).state);
  const billed = Math.round(((a.books?.season?.playerWages ?? 0) - (b.books?.season?.playerWages ?? 0)) * 1000);
  if ((a.severance ?? []).some(r => r.name === 'Last Week Probe')) fail('a settlement with one week left survived the week');
  else if (billed !== 7) fail(`a settlement with one week left at 7k was billed ${billed}k, not 7k`);
  else ok('a settlement with one week left is billed that week, then clears');
}

console.log('8) a settlement does not follow you to a new club');
{
  /* It belongs to the club that agreed it. Carrying it across a move handed the
     new employer a permanently higher wage ceiling for a liability somebody
     else incurred, which is the sack-for-cap-space exploit by the back door. */
  const st = seeded(6100, () => cm.startCareer('Everton'));
  cm.ensureFreeAgents(st);
  const p = worstContract(st);
  if (!p) fail('no releasable player');
  else {
    const rel = cm.releasePlayer(st, p.id);
    if (!rel) fail('could not release');
    else if ((rel.severance ?? []).length === 0) fail('the release wrote no settlement');
    else {
      /* startNextSeason with a move: the engine drops it. Checked on the shape
         rather than by driving a whole job offer, because the rule is one
         expression and this is the claim it makes. */
      const src = fs.readFileSync(path.join(ROOT, 'src/lib/clubManager.ts'), 'utf8');
      if (!/severance:\s*moving \? \[\]/.test(src)) {
        fail('the rollover carries severance across a move, so a new club inherits a liability and a higher wage ceiling');
      } else {
        ok('a settlement is dropped when the manager changes club');
      }
    }
  }
}

console.log('9) letting deals expire does not beat renewing them');
{
  /* The exploit: run every contract down, then re-sign the same men out of
     window for no fee. Measured at Arsenal before the fix, that was 936k a week
     and no fee against 1,415k and 246.2m, with the first eleven unchanged. */
  /* ACROSS EVERY CLUB, because one club is a sample of one and the ceiling has
     to sit outside the spread rather than inside it. Measured on one club the
     first draft read 57 percent against a ceiling of 60, which is a threshold
     in the middle of the distribution and a coin toss dressed as a rule. */
  const pcts = [];
  for (let i = 0; i < CLUBS.length; i += 1) {
    seeded(6200 + i, () => {
      const st = cm.startCareer(CLUBS[i]);
      cm.ensureFreeAgents(st);
      const mine = st.clubStrengths?.[st.clubName] ?? 66;
      const seniors = st.squad.filter(p => !p.isYouth && p.age >= 20);
      const wouldSign = seniors.filter(p => cm.freeAgentInterest(st, { name: p.name, position: p.position, age: p.age, rating: p.rating, since: st.season, reason: 'expired' }));
      const pct = (wouldSign.length / Math.max(1, seniors.length)) * 100;
      pcts.push(pct);
      console.log(`   ${CLUBS[i]} level ${mine.toFixed(1)}: ${wouldSign.length} of ${seniors.length} of its own seniors (${pct.toFixed(0)}%) would sign as free agents`);
    });
  }
  const pctOwn = mean(pcts);
  console.log(`   mean across ${pcts.length} clubs: ${pctOwn.toFixed(0)}%, worst ${Math.max(...pcts).toFixed(0)}%`);
  /* If the whole squad clears the interest bar, the pool is a free rack holding
     your own team at full rating rather than the weak bin it claims to be. */
  /* THE PERCENTAGE IS REPORTED, NOT ASSERTED ON, and that is deliberate. It
     will not threshold cleanly: at a weak club the squad clusters around the
     club's own level, so any rule loose enough to be useful there admits a
     large share of the squad, and any ceiling tight enough to exclude it lands
     inside the spread of the other clubs. Two drafts tried it, at 60 percent
     against a measured 43 to 69, and at 40 against 13 to 48. Both were
     thresholds sitting in the middle of the distribution.

     What is actually load bearing is binary, so assert that instead: the club's
     BEST player must never be signable for nothing. That is the whole "the pool
     is not an upgrade rack" claim, it is true or false rather than a
     percentage, and it is the thing a player would exploit first. */
  let rackAt = null;
  for (let i = 0; i < CLUBS.length && !rackAt; i += 1) {
    seeded(6300 + i, () => {
      const st = cm.startCareer(CLUBS[i]);
      cm.ensureFreeAgents(st);
      const best = st.squad.filter(p => !p.isYouth && p.age >= 20).sort((a2, b2) => b2.rating - a2.rating)[0];
      if (!best) return;
      const keen = cm.freeAgentInterest(st, { name: best.name, position: best.position, age: best.age, rating: best.rating, since: st.season, reason: 'expired' });
      if (keen) rackAt = `${CLUBS[i]} (${best.name}, ${best.rating} rated)`;
    });
  }
  if (rackAt) {
    fail(`the club's own best player would sign as a free agent at ${rackAt}, so the pool is an upgrade rack rather than the weak bin the round describes`);
  } else {
    ok(`no club's best player would sign for nothing, at any of the ${CLUBS.length} clubs`);
  }
  /* Thin legacy records keep their old fallback without invented contract
     history. A real new expiry below must instead recover its verified profile
     immediately and pay at least the existing renewal quote. */
  seeded(6400, () => {
    const st = cm.startCareer(CLUBS[0]);
    cm.ensureFreeAgents(st);
    const mine = st.clubStrengths?.[st.clubName] ?? 66;
    const weakest = st.squad.filter(p => !p.isYouth && p.age >= 20).sort((a2, b2) => a2.rating - b2.rating)[0];
    if (!weakest) { fail('no senior at the club to test the legacy re-sign rules with'); return; }
    const rating = Math.min(weakest.rating, Math.floor(mine) - 8);
    const without = { ...st, squad: st.squad.filter(x => x.id !== weakest.id), transferWindow: null, wageCap: Number.MAX_SAFE_INTEGER };
    const offered = (since, reason) => ({ ...without, freeAgents: [{ name: weakest.name, position: weakest.position, age: weakest.age, rating, value: weakest.value, generated: weakest.generated, since, reason, fromMyClub: true }] });
    if (!cm.signFreeAgent(offered(st.season - 1, 'expired'), weakest.name)) {
      fail('a valid older thin free-agent record can no longer sign');
    } else if (cm.signFreeAgent(offered(st.season, 'expired'), weakest.name)) {
      fail('a thin legacy record with no verified contract bypassed its same-season guard');
    } else {
      ok('thin legacy records keep their existing later signing without guessed history');
    }
    if (cm.signFreeAgent(offered(st.season - 1, 'released'), weakest.name)) {
      fail('a man you released last season can be signed back, so releasing an expiring player dodges the renewal fee');
    } else {
      ok('a man you released cannot be taken back, even a season later');
    }
  });
  seeded(6401, () => {
    const base = cm.startCareer('Everton');
    const squad = [...base.squad.filter(p => p.position === 'GK').slice(0, 2), ...base.squad.filter(p => p.position !== 'GK').slice(0, 16)];
    const target = squad.filter(p => !p.isYouth && !p.onLoan && p.position !== 'GK' && p.age >= 20 && p.age <= 28).sort((a, b) => a.rating - b.rating)[0];
    if (squad.length !== 18 || !target) { fail('FA_EXPIRY_SETUP: no legal current squad and young natural-expiry subject'); return; }
    const before = { ...base, squad: squad.map(p => p.id === target.id
      ? { ...p, contractYears: 1, rating: 40, potential: 86, value: 0.2, wage: 80 }
      : { ...p, contractYears: 4 }), budget: 9999, wageCap: 9999 };
    const arrived = cm.startNextSeason(before);
    const fa = (arrived.freeAgents ?? []).find(f => f.name === target.name);
    const canonical = fa?.worldRosterKey && readWorldRoster(arrived)?.records.find(r => r.key === fa.worldRosterKey);
    if (!fa || !canonical || canonical.status !== 'released' || canonical.owner !== null
      || arrived.squad.some(p => p.id === target.id) || (arrived.retiredNames ?? []).includes(target.name)) {
      fail('FA_EXPIRY_SETUP: the actual summer did not produce one live canonical expired player'); return;
    }
    const quote = cm.renewalTerms(canonical.player);
    const open = { ...arrived, transferWindow: null };
    const signed = cm.signFreeAgent(open, fa.name);
    if (!signed) {
      fail('FA_NATURAL_EXPIRY_RECOVERY: a verified natural expiry is refused this season: ' + cm.freeAgentBlock(open, fa));
      return;
    }
    const man = signed.squad.find(p => p.name === fa.name);
    const charged = Math.round((open.budget - signed.budget) * 10) / 10;
    if (!man || man.id !== target.id || man.worldRosterKey !== canonical.key) fail('FA_NATURAL_EXPIRY_IDENTITY: signing replaced the actual expired identity');
    else if (man.wage < quote.wage || charged < quote.fee || charged < cm.FREE_AGENT_MIN_FEE) fail('FA_NATURAL_EXPIRY_FINANCE: letting the deal expire undercut paid renewal terms');
    else ok('a verified natural expiry returns immediately with its identity and paid-renewal wage and fee floors');
    const released = cm.releasePlayer(before, target.id);
    if (!released || !released.freeAgents?.some(f => f.name === target.name)) fail('FA_RELEASE_SETUP: the same man could not be manually released');
    else if (cm.signFreeAgent({ ...released, transferWindow: null }, target.name)) fail('manual release bypassed its embargo while natural expiry was enabled');
    else ok('the same player manually released still refuses an immediate return');
  });
}

console.log('10) the release wiring goes to the right function');
{
  /* A source check, because the defect was a wiring one that no engine test
     could see: a blanket rename pointed the ACADEMY release button at the new
     contract termination, which looks ids up in the squad, so releasing a
     scouted prospect silently did nothing. */
  const page = fs.readFileSync(path.join(ROOT, 'src/pages/ClubManager.tsx'), 'utf8');
  const academy = /AcademyScreen[\s\S]{0,600}?onRelease=\{g\.(\w+)\}/.exec(page);
  const contracts = /ContractsCard[\s\S]{0,400}?onRelease=\{g\.(\w+)\}/.exec(page);
  if (!academy) fail('cannot find the academy screen release wiring to check it');
  else if (academy[1] !== 'release') fail(`the academy release is wired to g.${academy[1]}, which looks ids up in the squad, so releasing a prospect does nothing`);
  else ok('the academy release goes to the prospect release');
  if (!contracts) fail('cannot find the contracts card release wiring to check it');
  else if (contracts[1] !== 'terminate') fail(`the contracts release is wired to g.${contracts[1]}, not the contract termination`);
  else ok('the contracts release goes to the contract termination');
}

/* A save paused at half time, used by sections 11 and 15. */
const halftime = (() => {
  let s = seeded(6500, () => cm.startCareer('Everton'));
  let half = null;
  seeded(6501, () => {
    for (let i = 0; i < 12 && !half; i += 1) {
      const r = cm.playNextEntry(s);
      s = r.state;
      if (r.kind === 'halftime') half = r.state;
    }
  });
  return half;
})();

console.log('11) a release leaves the squad the way every other exit does');
{
  /* Mid match. The first build let a man be released at half time, and the
     second half kicked off a man short because the lineup still named him. */
  if (!halftime || !halftime.live) fail('could not reach a half time to test with');
  else {
    const free = { ...halftime, live: null };
    const victim = halftime.squad.find(p => halftime.live.onPitch.includes(p.id) && cm.releaseBlock(free, p) === null);
    if (!victim) fail('nobody on the pitch could be released even with the match over, so this cannot see the match rule');
    else if (!cm.releasePlayer(free, victim.id)) fail('the same release with no match on is refused, so the refusal proves nothing');
    else if (cm.releasePlayer(halftime, victim.id)) fail(`${victim.name} was released with the match paused at half time, and the second half plays a man short`);
    else ok('nobody can be released with a match paused, and the same man can once it is over');
  }
  /* The last keeper. The shared exit rule every sale, bid and loan passes. */
  const bst = seeded(6600, () => cm.startCareer('Brentford'));
  const keepers = bst.squad.filter(p => p.position === 'GK');
  if (keepers.length < 2) fail(`Brentford started with ${keepers.length} keepers, so the last keeper rule cannot be isolated`);
  else {
    const one = { ...bst, squad: bst.squad.filter(p => p.position !== 'GK' || p.id === keepers[0].id) };
    if (!cm.releasePlayer(bst, keepers[0].id)) fail('a keeper is refused with another keeper in the squad, so the refusal proves nothing');
    else if (cm.releasePlayer(one, keepers[0].id)) fail('the last keeper can be released, so a club plays on with an outfielder in goal');
    else if (cm.releaseBlock(one, keepers[0]) !== 'lastKeeper') fail(`the last keeper is refused as ${cm.releaseBlock(one, keepers[0])}, not as the last keeper, so the card names the wrong rule`);
    else ok('the last keeper cannot be released, and one of two can');
  }
  /* References. acceptBid and loanOutPlayer clear the XI slot, the set piece
     jobs and his bids; the first build's release cleared none of them. */
  const est = seeded(6700, () => cm.startCareer('Everton'));
  const target = est.squad.find(p => !p.isYouth && p.position !== 'GK' && cm.releaseBlock(est, p) === null);
  if (!target) fail('nobody releasable at Everton to test the references with');
  else {
    const xiIds = [target.id, ...est.xiIds.filter(id => id !== target.id).slice(1)];
    const loaded = {
      ...est,
      xiIds,
      setPieces: { captain: target.id, cornersLeft: target.id, cornersRight: null, freeKicks: null, penalties: target.id },
      incomingBids: [{ playerId: target.id, playerName: target.name, club: 'Probe Town', offer: 9, status: 'open', clauseMet: true }],
    };
    const gone = cm.releasePlayer(loaded, target.id);
    if (!gone) fail('the reference release was refused');
    else {
      const left = [
        gone.xiIds.includes(target.id) ? 'the XI' : null,
        Object.values(gone.setPieces ?? {}).includes(target.id) ? 'a set piece job' : null,
        (gone.incomingBids ?? []).some(b => b.playerId === target.id) ? 'a bid' : null,
      ].filter(Boolean);
      if (left.length) fail(`a released man is still named in ${left.join(', ')}, so a met clause for him collapses on deadline day with a false headline`);
      else ok('a released man leaves the XI, every set piece job and every bid');
    }
  }
}

console.log('12) nobody is in the squad and the pool at once');
{
  /* A man bought off the market leaves the pool. Only signFreeAgent used to
     take anyone out, so a man bought while listed as a free agent was in both. */
  const st = seeded(6800, () => cm.startCareer('Everton'));
  const mp = cm.buildMarket(st).filter(m => m.price <= st.budget && m.rating < 75)[0];
  if (!mp) fail('nobody affordable on the market to test a purchase with');
  else {
    const listed = { ...st, freeAgents: [...(st.freeAgents ?? []), { name: mp.name, position: mp.position, age: mp.age, rating: mp.rating, value: mp.value, since: st.season, reason: 'unattached' }] };
    const bought = cm.buyPlayer(listed, mp);
    if (!bought) fail('the purchase was refused, so the pool rule was never reached');
    else if (!bought.squad.some(p => p.name === mp.name)) fail('the purchase did not add the man to the squad');
    else if ((bought.freeAgents ?? []).some(f => f.name === mp.name)) fail(`${mp.name} was bought and is still listed as a free agent`);
    else ok('a man bought off the market leaves the free agent pool');
  }

  /* The summer emergency fill. It signs out of the pool first, and nothing
     took the men it signed back out; and it must never sign a man you
     released, which is taking him back by another door. One released, one
     journeyman and one expired probe per position group, the released one the
     weakest so the fill, which reaches for the weakest first, would pick him
     if it could, and the journeyman next so it is the man the fill does pick. */
  const fst = seeded(6900, () => cm.startCareer('Everton'));
  const baseline = cm.projectedXIAvg(fst.clubName, cm.yearsOn(fst) + 1, fst.eraId) ?? 66;
  const r = Math.round(baseline) - 20;
  const probes = [];
  for (const pos of ['GK', 'CB', 'CM', 'ST']) {
    probes.push({ name: `Released ${pos} Probe`, position: pos, age: 27, rating: r - 2, value: 0.5, since: fst.season, reason: 'released', fromMyClub: true });
    /* Since this season, so a man the fill signs would survive the decay and
       still be listed if nothing took him out. */
    probes.push({ name: `Expired ${pos} Probe`, position: pos, age: 27, rating: r, value: 0.5, since: fst.season, reason: 'expired', fromMyClub: true });
    /* A made up journeyman the way topUpFreeAgents writes one: worth the floor,
       asking a wage off his squad. A wage his value alone could never price
       (17k against the 1k the floor prices), so a fill that ignores it shows. */
    probes.push({ name: `Journeyman ${pos} Probe`, position: pos, age: 27, rating: r - 1, value: 0.2, wage: 17, generated: true, since: fst.season, reason: 'unattached' });
  }
  /* Five seniors kept: players turning 20 count as seniors too, and keeping
     eight left the fill only one gap to fill. */
  const keep = new Set(seniorsOf(fst).sort((a, b) => b.rating - a.rating).slice(0, 5).map(p => p.id));
  const thin = {
    ...fst,
    freeAgents: probes,
    squad: fst.squad.map(p => (!p.isYouth && p.age >= 20 ? { ...p, contractYears: keep.has(p.id) ? 3 : 1 } : p)),
  };
  const n = seeded(6901, () => cm.startNextSeason(thin));
  const tookProbe = n.squad.filter(p => p.name.endsWith(' Probe'));
  const inBoth = n.squad.filter(p => (n.freeAgents ?? []).some(f => f.name === p.name));
  if (!tookProbe.length) fail('the summer fill signed nobody from the pool, so this cannot see what it does with pool men');
  else {
    if (tookProbe.some(p => p.name.startsWith('Released '))) fail(`the summer fill signed a man you released: ${tookProbe.filter(p => p.name.startsWith('Released ')).map(p => p.name).join(', ')}`);
    else ok(`the summer fill took ${tookProbe.length} ${tookProbe.length === 1 ? 'man' : 'men'} from the pool and none you released`);
  }
  if (inBoth.length) fail(`after the summer ${inBoth.length} men are in the squad and the pool at once: ${inBoth.slice(0, 3).map(p => p.name).join(', ')}`);
  else ok('after the summer nobody in the squad is still listed as a free agent');
  /* The journeymen the fill signs are paid what they ask. */
  const jmSigned = n.squad.filter(p => p.name.startsWith('Journeyman '));
  if (!jmSigned.length) fail('the summer fill signed no journeyman probe, so the asking wage cannot be checked');
  else if (jmSigned.some(p => p.wage !== 17)) fail(`the summer fill pays a journeyman off his value, not what he asks: ${jmSigned.map(p => `${p.name} on ${p.wage}k`).join(', ')}`);
  else ok(`the summer fill paid ${jmSigned.length} ${jmSigned.length === 1 ? 'journeyman the wage he' : 'journeymen the wages they'} asked`);

  /* THE FALLBACK LIST TOO. With the pool empty the fill reaches for real men
     off the projected market, and a real man you released is still on it
     under his old club. The second build filtered that list and nothing could
     see it: deleting the filter left this harness green. So mark the first
     three men the fill would reach for in every position group as released,
     and give it nothing else. */
  const next = { ...fst, season: fst.season + 1, squad: [], goneNames: [], retiredNames: [], releasedNames: [], freeAgents: [] };
  const band = (x) => x <= baseline - 14 && x >= baseline - 26;
  /* Everybody still under contract is in the squad the fill reads, so it
     skips them; a man whose deal runs out this summer is not, so he stays in. */
  const stays = new Set(thin.squad.filter(p => (p.contractYears ?? 1) > 1).map(p => p.name));
  const fallback = cm.buildMarket(next)
    .filter(m => band(m.rating) && !stays.has(m.name) && !(fst.retiredNames ?? []).includes(m.name))
    .sort((a, b) => a.rating - b.rating);
  const marked = [];
  for (const g of ['GK', 'DEF', 'MID', 'ATT']) marked.push(...fallback.filter(m => cm.groupOf(m.position) === g).slice(0, 3).map(m => m.name));
  const bare = { ...thin, freeAgents: [], releasedNames: marked };
  const nb = seeded(6902, () => cm.startNextSeason(bare));
  const fromList = nb.squad.filter(p => fallback.some(m => m.name === p.name) && !stays.has(p.name));
  const tookMarked = fromList.filter(p => marked.includes(p.name));
  if (marked.length < 8) fail(`only ${marked.length} men in the fill's band to mark, too few to cover every position`);
  else if (!fromList.length) fail('with the pool empty the summer fill signed nobody off the fallback list, so this cannot see the list');
  else if (tookMarked.length) fail(`the summer fill's fallback list signed a man you released: ${tookMarked.map(p => p.name).join(', ')}`);
  else ok(`with the pool empty the fill signed ${fromList.length} off the fallback list and none of the ${marked.length} you released`);

  /* Ids. Round 567's rule: slug() is not injective, so two free agents whose
     names slug the same shared one id, and releasing either took both off. */
  const ist = seeded(7000, () => cm.startCareer('Everton'));
  const level = ist.clubStrengths[ist.clubName];
  const twin = (name) => ({ name, position: 'CM', age: 26, rating: Math.floor(level) - 20, value: 0.5, since: ist.season - 1, reason: 'unattached' });
  const roomy = { ...ist, wageCap: Number.MAX_SAFE_INTEGER, freeAgents: [twin('Probe Michał Twin'), twin('Probe Michal Twin')] };
  const s1 = cm.signFreeAgent(roomy, 'Probe Michał Twin');
  const s2 = s1 && cm.signFreeAgent(s1, 'Probe Michal Twin');
  if (!s2) fail('the two twins could not both be signed, so the id rule was never reached');
  else {
    const ids = s2.squad.filter(p => p.name.endsWith(' Twin')).map(p => p.id);
    if (new Set(ids).size !== 2) fail(`two free agents whose names slug the same share one id (${ids.join(', ')}), so releasing one removes both`);
    else ok(`two free agents whose names slug the same get two ids (${ids.join(', ')})`);
  }
}

console.log('13) a new save has free agents, and they are made up cover');
{
  /* The first build filled the pool only with your own ex-players, so a new
     save showed no free agents at all. The fix tops it up with GENERATED
     journeymen, never real men moved off real clubs, which would be inventing
     a transfer. They must be there on day one and after every summer, flagged
     made up, never wearing a real name, weak enough to be cover rather than an
     upgrade, and priced like squad players rather than at the raw curve. */
  let presentEverywhere = true;
  let allFlagged = true;
  const realHits = [];
  const notCover = [];
  const wageRatios = [];
  const curveRatios = [];
  const offSquad = [];
  let freshSeen = 0;
  const clash = [];
  let seen = 0;
  const inspect = (st, when) => {
    const jm = (st.freeAgents ?? []).filter(isJourneyman);
    if (jm.length !== cm.FREE_AGENT_POOL_TARGET) { presentEverywhere = false; console.log(`   ${when}: ${jm.length} journeymen, expected ${cm.FREE_AGENT_POOL_TARGET}`); }
    const level = st.clubStrengths[st.clubName];
    const squadNames = new Set(st.squad.map(p => p.name));
    const seniorWage = median(seniorsOf(st).map(p => p.wage ?? 0));
    for (const f of jm) {
      seen += 1;
      if (f.generated !== true || f.fromMyClub) allFlagged = false;
      if (REAL_NAMES.has(f.name)) realHits.push(`${f.name} (${when})`);
      if (squadNames.has(f.name)) clash.push(`${f.name} (${when})`);
      if (!(cm.freeAgentInterest(st, f) && f.rating <= level - 14)) notCover.push(`${f.name} ${f.rating} at level ${level.toFixed(1)} (${when})`);
      curveRatios.push(cm.freeAgentTerms(f).wage / cm.freeAgentTerms({ ...f, value: undefined, wage: undefined }).wage);
      /* A man made up this summer asks what his squad's own values price for a
         man of his rating and age. The value on his record is the floor (see
         section 16), so the wage has to come from somewhere else, and this is
         where it has to come from. Last summer's men have aged a year since. */
      if (f.since === st.season) {
        freshSeen += 1;
        const priced = cm.freeAgentTerms({ ...f, wage: undefined, value: cm.squadScaledValue(st.squad, f.rating, f.age) }).wage;
        if (f.wage !== priced) offSquad.push(`${f.name} asks ${f.wage}k, his squad prices ${priced}k (${when})`);
      }
    }
    if (jm.length && seniorWage > 0) wageRatios.push(mean(jm.map(f => cm.freeAgentTerms(f).wage)) / seniorWage);
  };
  for (let i = 0; i < CLUBS.length; i += 1) {
    const st = seeded(7100 + i, () => cm.startCareer(CLUBS[i]));
    inspect(st, `${CLUBS[i]} day one`);
    const n1 = seeded(7150 + i, () => cm.startNextSeason(st));
    inspect(n1, `${CLUBS[i]} season 2`);
    const n2 = seeded(7175 + i, () => cm.startNextSeason(n1));
    inspect(n2, `${CLUBS[i]} season 3`);
    if (i === 0) {
      const dayOne = (st.freeAgents ?? []).filter(isJourneyman).map(f => f.name);
      const lingering = (n2.freeAgents ?? []).filter(f => dayOne.includes(f.name)).length;
      console.log(`   ${CLUBS[i]}: ${lingering} of the day one journeymen still listed two summers later`);
    }
  }
  console.log(`   ${seen} journeymen inspected across ${CLUBS.length} clubs and three seasons each`);
  if (!presentEverywhere || seen === 0) fail('a save is missing its journeymen on day one or after a summer, so the free agent list can be empty');
  else ok(`every save holds ${cm.FREE_AGENT_POOL_TARGET} journeymen on day one and after each of two summers`);
  if (!allFlagged) fail('a journeyman is not flagged as made up, so the MADE UP label never shows');
  else ok('every journeyman is flagged made up and none claims to be from your club');
  if (realHits.length) fail(`a journeyman wears a real player's name: ${realHits.slice(0, 3).join(', ')}`);
  else if (clash.length) fail(`a journeyman shares a name with the squad: ${clash.slice(0, 3).join(', ')}`);
  else ok('no journeyman wears a real name or a name already in the squad');
  if (notCover.length) fail(`${notCover.length} journeymen are not cover (must pass interest and sit 14 or more below the club): ${notCover.slice(0, 3).join(', ')}`);
  else ok('every journeyman is willing and sits 14 or more below the club, so none is an upgrade');
  /* PRICED OFF HIS SQUAD, NOT THE RAW CURVE. Without a value wageFor prices a
     man off the raw rating curve, which at a real club is about ten times what
     the club's own real values say (the review's 72 rated backup on 8k asked
     82k). So the asserted number is his wage against the wage the raw curve
     would ask for the same man: exactly 1 with no value. The share of the
     median senior wage is what a player actually sees and is printed beside
     it, but it moves with the journeyman's rating as well as his value, so it
     cannot tell a mispriced man from a better one. */
  const cr = mean(curveRatios);
  const wr = mean(wageRatios);
  console.log(`   a journeyman asks ${(cr * 100).toFixed(0)}% of the raw curve wage, and ${(wr * 100).toFixed(0)}% of his squad's median senior wage`);
  if (!(cr < 0.6)) fail(`a journeyman asks ${(cr * 100).toFixed(0)}% of the raw curve wage, so his wage ignores what his squad is really worth (ceiling 60%)`);
  else ok(`a journeyman is priced off his squad's values, ${(cr * 100).toFixed(0)}% of the raw curve wage (ceiling 60%)`);
  if (freshSeen < 10) fail(`only ${freshSeen} journeymen made up this summer were seen, too few to check their wages`);
  else if (offSquad.length) fail(`${offSquad.length} journeymen do not ask what their squad prices: ${offSquad.slice(0, 2).join(' | ')}`);
  else ok(`all ${freshSeen} journeymen made up this summer ask exactly the wage their squad prices`);

  /* A JOB MOVE. Everything above rolls over at the same club, so nothing saw
     the second repair's gap: the pool carried the old club's six across a move
     and they filled the target, so nothing was made up at the new club. Moving
     down (Everton to Lommel, Arsenal to St Johnstone) all six sat above the new
     club's band and refused to sign for a whole season; moving up (Lommel to
     Arsenal) they asked the old squad's wages. A sacked manager taking a
     smaller job is a core path, so it gets its own rollovers. */
  const MOVES = [['Everton', 'Lommel'], ['Arsenal', 'St Johnstone'], ['Lommel', 'Arsenal']];
  const cameAlong = [];
  const wrongForNewClub = [];
  let movedSeen = 0;
  for (let i = 0; i < MOVES.length; i += 1) {
    const [from, to] = MOVES[i];
    const st = seeded(7200 + i, () => cm.startCareer(from));
    const oldSix = new Set((st.freeAgents ?? []).filter(isJourneyman).map(f => f.name));
    const n = seeded(7225 + i, () => cm.startNextSeason(st, to));
    if (n.clubName !== to || oldSix.size === 0) { fail(`the move from ${from} to ${to} did not happen with journeymen to carry (now at ${n.clubName}, ${oldSix.size} before)`); continue; }
    const level = n.clubStrengths[n.clubName];
    const jm = (n.freeAgents ?? []).filter(isJourneyman);
    if (jm.length !== cm.FREE_AGENT_POOL_TARGET) wrongForNewClub.push(`${to} holds ${jm.length} journeymen, not ${cm.FREE_AGENT_POOL_TARGET}`);
    for (const f of jm) {
      movedSeen += 1;
      /* By name AND the season he was made up, so a man made up at the new club
         who happens to share a name with one of the old six is not counted. */
      if (oldSix.has(f.name) && f.since !== n.season) cameAlong.push(`${f.name} (${from} to ${to})`);
      const priced = cm.freeAgentTerms({ ...f, wage: undefined, value: cm.squadScaledValue(n.squad, f.rating, f.age) }).wage;
      if (!(cm.freeAgentInterest(n, f) && f.rating <= level - 14)) wrongForNewClub.push(`${f.name} ${f.rating} at ${to} level ${level.toFixed(1)}, ${cm.freeAgentBlock(n, f) ?? 'signable'}`);
      else if (f.wage !== priced) wrongForNewClub.push(`${f.name} asks ${f.wage}k at ${to}, whose squad prices him at ${priced}k`);
    }
    const tally = {};
    for (const f of jm) { const b = cm.freeAgentBlock(n, f) ?? 'signable'; tally[b] = (tally[b] ?? 0) + 1; }
    console.log(`   ${from} to ${to} (level ${level.toFixed(1)}): ${jm.length} journeymen rated ${jm.map(f => f.rating).join(', ')}, ${JSON.stringify(tally)}`);
  }
  if (movedSeen === 0) fail('no journeymen were seen after a job move, so the move checks measured nothing');
  else if (cameAlong.length) fail(`${cameAlong.length} of the old club's journeymen came along on a job move: ${cameAlong.slice(0, 3).join(', ')}`);
  else ok(`none of the old club's journeymen follow the manager to a new job (${MOVES.length} moves, ${movedSeen} journeymen at the new clubs)`);
  if (movedSeen && wrongForNewClub.length) fail(`${wrongForNewClub.length} journeymen after a job move are not willing cover priced off the new squad: ${wrongForNewClub.slice(0, 3).join(' | ')}`);
  else if (movedSeen) ok('after a job move every journeyman is willing cover at the new club and asks what its squad prices');
}

console.log('14) the projection bills a settlement only for the weeks it has left');
{
  const st = seeded(7300, () => cm.startCareer('Everton'));
  const weeksLeft = st.calendar.length - st.week;
  const wages = (s) => fin.projectFinances(s).spend.find(l => l.id === 'playerWages').projected;
  const none = wages({ ...st, severance: [] });
  const short = wages({ ...st, severance: [{ name: 'Short Probe', weekly: 40, weeksLeft: 5 }] }) - none;
  const long = wages({ ...st, severance: [{ name: 'Long Probe', weekly: 40, weeksLeft: 500 }] }) - none;
  const expectShort = (40 * 5) / 1000;
  const expectLong = (40 * weeksLeft) / 1000;
  console.log(`   a 5 week row adds ${short.toFixed(3)}m (expected ${expectShort.toFixed(3)}m), a 500 week row adds ${long.toFixed(3)}m (expected ${expectLong.toFixed(3)}m over ${weeksLeft} weeks)`);
  if (Math.abs(short - expectShort) > 0.011) fail(`a settlement with 5 weeks left is projected at ${short.toFixed(3)}m, not the ${expectShort.toFixed(3)}m it can still cost`);
  else if (Math.abs(long - expectLong) > 0.011) fail(`a long settlement is projected at ${long.toFixed(3)}m, not the ${expectLong.toFixed(3)}m this season can bill`);
  else ok('each settlement is projected for the weeks it still runs, and no further than the season');
}

console.log('15) the contracts card agrees with the engine on every button');
{
  /* Rendered through react-dom/server, then every Release and Sign button is
     compared with what the engine would do if it were pressed. The first
     build showed live buttons the engine refused (every Release at the senior
     floor, Sign over the cap or with a full squad, Release at half time), and
     its Sign never said the wage or the length. */
  const noop = () => {};
  const everton = seeded(7400, () => cm.startCareer('Everton'));
  const floor = cm.releasePlayer(everton, worstContract(everton).id);
  const overCap = { ...everton, wageCap: cm.wageBill(everton) };
  const full = { ...everton, squad: [...everton.squad, ...Array.from({ length: 30 - everton.squad.length }, (_, k) => ({ ...everton.squad[everton.squad.length - 1], id: `pad-${k}`, name: `Pad Probe ${k}` }))] };
  const letGo = everton.squad.filter(p => !p.isYouth && p.age >= 20)[0];
  const rules = {
    ...everton,
    freeAgents: [
      ...(everton.freeAgents ?? []),
      { name: 'Released Card Probe', position: 'CM', age: 27, rating: 55, value: 0.5, since: everton.season - 1, reason: 'released', fromMyClub: true },
      { name: 'Expired Card Probe', position: 'CM', age: 27, rating: 55, value: 0.5, since: everton.season, reason: 'expired', fromMyClub: true },
      { name: 'Star Card Probe', position: 'ST', age: 26, rating: 95, value: 1, since: everton.season, reason: 'unattached' },
      { name: letGo.name, position: letGo.position, age: letGo.age, rating: 55, value: 0.5, since: everton.season, reason: 'unattached' },
    ],
  };
  /* Enough to sign the cheapest free agent on the list and not the dearest, so
     one save shows the fee refusing some Sign buttons and allowing others. */
  const fees = (everton.freeAgents ?? []).map(f => cm.freeAgentTerms(f).fee).sort((a, b) => a - b);
  const skint = { ...everton, budget: fees.length ? fees[0] : 0 };
  const states = [['a new save', everton], ['at the senior floor', floor], ['at half time', halftime], ['at the wage cap', overCap], ['with 30 players', full], ['with every re-sign rule in the pool', rules], ['with almost nothing in the kitty', skint]];
  let compared = 0;
  let enabled = 0;
  let disabled = 0;
  const wrong = [];
  const badFaces = [];
  const drift = [];
  for (const [label, st] of states) {
    if (!st) { fail(`no state ${label} to render`); continue; }
    const html = render(ContractsCard, { career: st, onRenew: noop, onRenewWithClause: noop, onRelease: noop, onSignFreeAgent: noop });
    for (const m of html.matchAll(/<button([^>]*)data-release-id="([^"]*)"([^>]*)>/g)) {
      const isDisabled = /\sdisabled=""/.test(m[1] + m[3]);
      const engine = cm.releasePlayer(clone(st), m[2]) !== null;
      compared += 1;
      if (isDisabled) disabled += 1; else enabled += 1;
      if (engine === isDisabled) wrong.push(`Release ${m[2]} ${label}: card ${isDisabled ? 'off' : 'on'}, engine ${engine ? 'allows' : 'refuses'}`);
    }
    for (const m of html.matchAll(/<button([^>]*)data-sign-index="(\d+)"([^>]*)>([^<]*)<\/button>/g)) {
      const f = st.freeAgents[Number(m[2])];
      const isDisabled = /\sdisabled=""/.test(m[1] + m[3]);
      const after = cm.signFreeAgent(clone(st), f.name);
      compared += 1;
      if (isDisabled) disabled += 1; else enabled += 1;
      if ((after !== null) === isDisabled) wrong.push(`Sign ${f.name} ${label}: card ${isDisabled ? 'off' : 'on'}, engine ${after ? 'allows' : 'refuses'}`);
      if (!isDisabled) {
        const t = cm.freeAgentTerms(f, st);
        const feeText = cm.money(t.fee, st);
        if (!m[4].includes(`${t.wage}k/w`) || !m[4].includes(`${t.years}y`) || !m[4].includes(feeText)) badFaces.push(`${f.name}: "${m[4]}" for ${t.wage}k, ${t.years} years and ${feeText}`);
        const man = after?.squad.find(p => p.name === f.name);
        if (man && (man.wage !== t.wage || man.contractYears !== t.years)) drift.push(`${f.name}: quoted ${t.wage}k for ${t.years}, signed on ${man.wage}k for ${man.contractYears}`);
        /* And the fee quoted is the fee that leaves the kitty. */
        const charged = after ? Math.round((st.budget - after.budget) * 10) / 10 : null;
        if (after && charged !== Math.round(t.fee * 10) / 10) drift.push(`${f.name}: quoted a ${t.fee}m signing on fee, the kitty lost ${charged}m`);
      }
    }
  }
  console.log(`   ${compared} buttons over ${states.length} saves: ${enabled} live, ${disabled} off`);
  if (compared < 40 || enabled < 5 || disabled < 5) fail(`only ${compared} buttons (${enabled} live, ${disabled} off), too few both ways to trust the comparison`);
  else if (wrong.length) fail(`${wrong.length} buttons disagree with the engine: ${wrong.slice(0, 3).join(' | ')}`);
  else ok('every Release and Sign button is live exactly when the engine would go through with it');
  if (badFaces.length) fail(`a Sign button does not quote the terms: ${badFaces.slice(0, 2).join(' | ')}`);
  else if (drift.length) fail(`a signing commits different terms from the ones the button quoted: ${drift.slice(0, 2).join(' | ')}`);
  else ok('every live Sign button quotes the wage, length and signing on fee the signing then commits');
  /* Two taps. SSR cannot press a button, so this reads the card's code with
     comments stripped: onRelease is called in exactly one place, and that
     place is inside the confirmation that states the cost. */
  const code = fs.readFileSync(CARD, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
  const calls = code.split('onRelease(p.id)').length - 1;
  const confirmAt = code.indexOf('data-release-confirm');
  if (calls !== 1 || confirmAt < 0 || code.indexOf('onRelease(p.id)') < confirmAt) {
    fail(`Release is not behind a confirmation: onRelease is called in ${calls} places and ${confirmAt < 0 ? 'there is no confirmation block' : 'not only inside it'}`);
  } else {
    ok('a release only fires from the confirmation that states the cost');
  }
}

console.log('16) signing a journeyman to sell him on does not pay');
{
  /* The second build valued the made up journeymen like squad players and
     signed them for nothing, so the review's policy (sign every one, transfer
     list him, take every bid while the window is open) banked 21.5m at
     Manchester City and 2.0m at Ajax in one summer, and the list tops back up
     every summer. Played here the same way, with the engine's own bids.

     THE MEASURE IS PER SALE: what the bid paid minus what signing that man
     cost the kitty, averaged at each club. A club total mixes in how many bids
     happened to arrive, which is noise about the market rather than about the
     rule; the margin on a sale is the rule.

     Plus Inter Miami, the smallest wages in the game: a journeyman there asks
     1k or 2k, so the plain fee formula would ask 0.1m and the minimum fee is
     the only thing between him and a profit. Without it the minimum shows up
     only as a few hundredths at Ajax, which is not a margin to trust. */
  const flipClubs = [...CLUBS, 'Inter Miami'];
  const rows = [];
  let sales = 0;
  for (let i = 0; i < flipClubs.length; i += 1) {
    seeded(7600 + i, () => {
      let st = cm.startCareer(flipClubs[i]);
      const paid = new Map();
      for (const f of (st.freeAgents ?? []).filter(isJourneyman)) {
        const next = cm.signFreeAgent(st, f.name);
        if (!next) continue;
        paid.set(f.name, Math.round((st.budget - next.budget) * 10) / 10);
        st = next;
      }
      const ids = st.squad.filter(p => paid.has(p.name)).map(p => p.id);
      for (const id of ids) st = cm.setTransferStatus(st, id, 'listed');
      const margins = [];
      let calls = 0;
      while (st.transferWindow && calls < 12 && !st.sacked) {
        for (const b of [...(st.incomingBids ?? [])]) {
          if (b.loan || !ids.includes(b.playerId)) continue;
          const man = st.squad.find(p => p.id === b.playerId);
          const next = man ? cm.acceptBid(st, b.playerId) : null;
          if (!next) continue;
          margins.push(b.offer - paid.get(man.name));
          st = next;
        }
        st = cm.playNextEntry(st, { skipHalftime: true }).state;
        calls += 1;
      }
      sales += margins.length;
      const feesPaid = [...paid.values()].reduce((a, b) => a + b, 0);
      rows.push({ club: flipClubs[i], sold: margins.length, margin: mean(margins) });
      console.log(`   ${flipClubs[i]}: signed ${paid.size} for ${feesPaid.toFixed(1)}m in fees, sold ${margins.length}, ${margins.length ? `${mean(margins).toFixed(2)}m a sale against what he cost` : 'no sale'}`);
    });
  }
  const winners = rows.filter(r => r.sold > 0 && !(r.margin < 0));
  if (sales < 8) fail(`only ${sales} journeymen sold across ${flipClubs.length} clubs, too few to say what a sale earns`);
  else if (winners.length) fail(`selling a journeyman on beats what he cost to sign at ${winners.map(r => `${r.club} (${r.margin.toFixed(2)}m a sale)`).join(', ')}`);
  else ok(`over ${sales} sales at ${rows.filter(r => r.sold > 0).length} clubs, every club loses money on each journeyman it signs to sell`);
}

console.log('17) a man you release never signs for you again, by any door');
{
  /* The second build blocked him only on the free agent list, and only while
     his pool record lasted. The summer empties goneNames, the record ages out
     after two, and the projected world still has a real man at his old club,
     so from the next season the market listed him and a deal signed him back
     (Mark Travers at Everton for 7.7m, in the review). Each door is tried on
     the save as it looks once the record and goneNames are gone, and each must
     open when the permanent list is taken away, or its refusal proves nothing. */
  const st = seeded(7700, () => cm.startCareer('Everton'));
  /* Round 1344: a new career now carries its opening window's deals between other clubs in its ledger (the post
     seed flush). This section reads the save with the one ledger record of the release below taken away, so it
     starts from the ledger a new career had before the round: none. */
  delete st.worldRoster;
  cm.ensureFreeAgents(st);
  /* Release AZ fix pass 4, the lead's ruling (the manager's own club is read from his squad, never the world
     roster): in a new, seeded career the market lists nobody at my own club, so a man I release there can only
     come back on sale from my NEXT club, where Everton is another club read off the world roster. Every door
     below is therefore read as the market looks from AWAY, the job after this one, and the own club rule is a
     door of its own, checked at Everton with the list and the ledger both gone (FA_CONTROL=ownclub). */
  const AWAY = 'Liverpool';
  const shelf = cm.buildMarket({ ...st, clubName: AWAY, squad: [] });
  const pick = st.squad
    .filter(p => !p.isYouth && !p.generated && cm.releaseBlock(st, p) === null)
    .map(p => ({ p, mp: shelf.find(m => m.name === p.name) }))
    .filter(x => x.mp && x.mp.price <= st.budget)
    .sort((a, b) => a.mp.price - b.mp.price)[0];
  if (!pick) fail('nobody releasable at Everton is also on the market at a price the club can pay');
  else {
    const name = pick.p.name;
    const rel = cm.releasePlayer(st, pick.p.id);
    if (!rel) fail(`the release of ${name} was refused`);
    else {
      /* Release AZ: since Round 1250 a new modern career carries a world seed,
         so this release also writes the world ledger, and the ledger's released
         record is a door of its own: it takes him out of every club's world
         roster and so off the market, list or no list (on the merge this
         section went red with "not on the market even with the list taken
         away"). The ledger's door is checked by itself here, and the doors
         below read the save with that ledger taken away, which only this
         release wrote, so each one still sees the list. */
      const summer = { transferWindow: 'summer', windowWeeksLeft: 4, goneNames: [], releasedNames: [], freeAgents: (rel.freeAgents ?? []).filter(f => f.name !== name) };
      if (st.worldSeed === undefined || st.worldRoster !== undefined || rel.worldRoster === undefined) fail(`the Everton career is not a new seeded save whose ledger only the release of ${name} wrote, so this cannot tell the ledger from the list`);
      else if (cm.buildMarket({ ...rel, ...summer, clubName: AWAY }).some(m => m.name === name)) fail(`the world ledger's record of ${name} does not keep him off the market`);
      else ok(`the world ledger's record of ${name} keeps him off the market by itself`);
      const { worldRoster: _ledger, ...unledgered } = rel;
      const later = {
        ...unledgered,
        clubName: AWAY,
        transferWindow: 'summer',
        windowWeeksLeft: 4,
        goneNames: [],
        freeAgents: (rel.freeAgents ?? []).filter(f => f.name !== name),
      };
      const forgotten = { ...later, releasedNames: [] };
      /* My own club: with the list and the ledger both gone he is still not on its market, because at my own
         club the market lists nobody but my squad, and he is not in it. */
      if (cm.buildMarket({ ...forgotten, clubName: st.clubName }).some(m => m.name === name)) fail(`${name} is on my own club's market once the list and the ledger are gone, so my own club is read off the world roster`);
      else ok(`at my own club the market lists nobody but my squad, so ${name} is off it even with the list and the ledger taken away`);
      /* The market. */
      const listed = cm.buildMarket(forgotten).find(m => m.name === name);
      if (!listed) fail(`${name} is not on the market even with the list taken away, so this cannot see the market rule`);
      else if (cm.buildMarket(later).some(m => m.name === name)) fail(`the market lists ${name} for sale after you released him`);
      else ok(`${name} is off the market once released, and would be back on it without the list`);
      /* A deal, whatever screen it started on. */
      const mp = listed ?? pick.mp;
      if (!cm.buyPlayer(clone(forgotten), mp)) fail(`buying ${name} is refused even with the list taken away, so this cannot see the deal rule`);
      else if (cm.buyPlayer(clone(later), mp)) fail(`a deal signs ${name} back after you released him`);
      else ok(`a deal cannot sign ${name} back, and the same deal goes through without the list`);
      /* The free agent list, reading the permanent list and not only a
         record that says released: here the record says nothing of the sort. */
      const level = st.clubStrengths[st.clubName];
      const record = { name, position: pick.p.position, age: pick.p.age, rating: Math.floor(level) - 10, value: 0.2, wage: 5, since: later.season - 1, reason: 'unattached' };
      const pooled = { ...later, wageCap: Number.MAX_SAFE_INTEGER, freeAgents: [record], releasedNames: [name] };
      if (!cm.signFreeAgent(clone({ ...pooled, releasedNames: [] }), name)) fail(`${name} cannot be signed as a free agent even with the list taken away, so this cannot see the list`);
      else if (cm.signFreeAgent(clone(pooled), name)) fail(`${name} signs as a free agent after you released him, because the signing rule does not read the list of men you released`);
      else ok(`${name} cannot be signed off the free agent list whatever his record says`);
    }
  }
}

/* ═══════════════ 18) Round 1033: today's real free agents ═══════════════ */
console.log("18) a modern day one opens with today's real free agents, and only then");
{
  /* Calling a real man unattached is a factual claim, so the ledger behind
     the list is held first: two sources each, nobody on a baked squad or the
     market, the file current with the ledger, and the curves the bake's. */
  const shipped = LEDGER.unattached.map(u => u.name);
  const gen = buildFreeAgents(LEDGER, ROSTER_SRC);
  const bakedNames = new Set(Object.values(cm.CM_ROSTERS).flat().map(p => p.n));
  const everton = seeded(9000, () => cm.startCareer('Everton'));
  const marketNames = new Set(cm.buildMarket(everton).map(m => m.name));
  const onBooks = shipped.filter(n => bakedNames.has(n) || marketNames.has(n));
  if (!shipped.length) fail('the ledger ships nobody, so this section checks nothing');
  else if (onBooks.length) fail(`a ledger man is on a baked squad or the market, so the list would hold a man with a club: ${onBooks.join(', ')}`);
  else ok(`none of the ${shipped.length} ledger men is on any of ${bakedNames.size} baked squad places or the ${marketNames.size} name market`);
  if (gen.problems.length) fail(`the generator refuses this ledger: ${gen.problems.slice(0, 2).join(' | ')}`);
  else if (renderFile(LEDGER, gen.rows) !== sources.faData) fail('src/data/clubManagerFreeAgents2026.ts is not what the ledger generates, rerun node scripts/genClubManagerFreeAgents.mjs');
  else ok('the generator accepts the ledger and the shipped file is exactly what it writes');
  /* Release AH: Round 1035 lifted the bake's curves into
     scripts/lib/cmValueCurve.mjs. One module, not two copies kept equal: the
     curve lines live there, the bake and the generator both import it, and
     neither carries a curve line of its own. */
  const curveSrc = lf('scripts/lib/cmValueCurve.mjs');
  const bakeSrc = lf('scripts/bakeClubManagerRosters.mjs');
  let genSrc = lf('scripts/genClubManagerFreeAgents.mjs');
  const CURVE_IMPORT = "import { POS_MAP, ratingOf, gbpM } from './lib/cmValueCurve.mjs';";
  const curves = ['const r = Math.round(-13.106 + 12.851 * Math.log10(usd));', 'const m = (usd * 0.75) / 1e6;', "'Centre-Forward': 'ST', 'Second Striker': 'CF',"];
  if (CONTROL === 'curvecopy') {
    /* The generator goes back to a copy of the rating curve of its own. */
    if (genSrc.split(CURVE_IMPORT).length !== 2) { console.log('   FAIL control curvecopy anchor is not in the generator exactly once'); process.exit(1); }
    genSrc = genSrc.replace(CURVE_IMPORT, () => `import { POS_MAP, gbpM } from './lib/cmValueCurve.mjs';\nfunction ratingOf(usd) {\n  ${curves[0]}\n  return r;\n}`);
    console.log('   [control curvecopy applied to the generator source]');
  }
  const unlifted = curves.filter(c => !curveSrc.includes(c));
  const copies = curves.filter(c => bakeSrc.includes(c) || genSrc.includes(c));
  const strays = [['the roster bake', bakeSrc], ['the free agent generator', genSrc]].filter(([, s]) => !s.includes(CURVE_IMPORT)).map(([n]) => n);
  if (unlifted.length || copies.length || strays.length) fail(`the free agent generator and the roster bake no longer rate on one curve module (${unlifted.length} curve line(s) missing from it, ${copies.length} copied beside it, not imported by: ${strays.join(', ') || 'none'}), so a real free agent could be rated on another scale`);
  else ok('a real free agent is rated, valued and placed by the roster bake\'s own curves, one module both import');

  /* DAY ONE. Exactly the ledger's men, as the file has them, each a real man
     who joined the pool this season, and the six journeymen still there. */
  const DAY_CLUBS = [...CLUBS, 'Inter Miami', 'Lommel'];
  const wrongSet = [];
  const wrongRow = [];
  const shortJm = [];
  for (let i = 0; i < DAY_CLUBS.length; i += 1) {
    const st = i === 0 && DAY_CLUBS[0] === 'Everton' ? everton : seeded(9000 + i, () => cm.startCareer(DAY_CLUBS[i]));
    const realIn = (st.freeAgents ?? []).filter(f => f.reason === 'unattached' && !f.generated);
    const want = shipped.filter(n => !st.squad.some(p => p.name === n)).sort();
    const got = realIn.map(f => f.name).sort();
    if (JSON.stringify(got) !== JSON.stringify(want)) wrongSet.push(`${DAY_CLUBS[i]} lists [${got.join(', ')}]`);
    for (const f of realIn) {
      const row = CM_REAL_FREE_AGENTS.find(r => r.name === f.name);
      /* Round 1600: a file on curve 2 is seeded with the age read of its rating (seedRealFreeAgents). */
      const shown = row && /CM_REAL_FREE_AGENTS_CURVE = 2;/.test(sources.faData) ? ageRead(row.rating, row.age) : row?.rating;
      if (!row || f.since !== st.season || f.rating !== shown || f.age !== row.age || f.value !== row.value || f.wage !== undefined || f.fromMyClub) wrongRow.push(`${f.name} at ${DAY_CLUBS[i]}`);
    }
    const jm = (st.freeAgents ?? []).filter(f => f.reason === 'unattached' && f.generated).length;
    if (jm !== cm.FREE_AGENT_POOL_TARGET) shortJm.push(`${DAY_CLUBS[i]} ${jm}`);
  }
  if (wrongSet.length) fail(`day one does not list exactly the ledger's ${shipped.length} men: ${wrongSet.slice(0, 2).join(' | ')}`);
  else ok(`day one at ${DAY_CLUBS.length} clubs lists exactly the ledger's ${shipped.length} men`);
  if (wrongRow.length) fail(`${wrongRow.length} real free agents are not on the pool as the file has them: ${wrongRow.slice(0, 3).join(', ')}`);
  else ok('every one is in as the file rates, ages and values him, priced by freeAgentTerms off that value');
  if (shortJm.length) fail(`the real men took journeyman places, made up men on day one: ${shortJm.join(', ')} (want ${cm.FREE_AGENT_POOL_TARGET})`);
  else ok(`the ${cm.FREE_AGENT_POOL_TARGET} made up journeymen are still there beside them`);
  /* And after a summer. Day one tops up before the real men arrive, so it
     cannot tell whether the top up counts them; a summer can. Sign two
     journeymen and the summer must make up two more, real men or not. */
  let jst = { ...clone(everton), wageCap: Number.MAX_SAFE_INTEGER };
  let signedJm = 0;
  for (const f of (jst.freeAgents ?? []).filter(x => x.reason === 'unattached' && x.generated)) {
    if (signedJm >= 2) break;
    const nx = cm.signFreeAgent(jst, f.name);
    if (nx) { jst = nx; signedJm += 1; }
  }
  const jn1 = seeded(9054, () => cm.startNextSeason(jst));
  const jmAfter = (jn1.freeAgents ?? []).filter(f => f.reason === 'unattached' && f.generated).length;
  if (signedJm < 2) fail(`only ${signedJm} journeymen could be signed at Everton, so the summer top up check sees nothing`);
  else if (jmAfter !== cm.FREE_AGENT_POOL_TARGET) fail(`two journeymen signed, and the summer leaves ${jmAfter} made up men, not ${cm.FREE_AGENT_POOL_TARGET}: the real men are counted as journeymen`);
  else ok(`two journeymen signed on day one, and the summer tops the made up men back up to ${cm.FREE_AGENT_POOL_TARGET} with the real men still listed`);

  /* ONCE. The claim is about today, so nothing but a brand new career in
     today's world is seeded: not an era save, not a job move's fresh club, not
     an old save loading, not a summer. Each start below would list them if
     the seed were not guarded, which the controls prove. */
  const realOf = (st) => (st?.freeAgents ?? []).filter(f => REAL_FA.has(f.name) && f.reason === 'unattached');
  const leaks = [];
  for (const [club, era] of [['Arsenal', 'era2020'], ['Arsenal', 'era2005']]) {
    const st = seeded(9050, () => cm.startCareer(club, era));
    if (st.eraId !== era) leaks.push(`${club} ${era} did not start in that era`);
    else if (realOf(st).length) leaks.push(`${club} in ${era} lists ${realOf(st).length}`);
  }
  const moved = seeded(9051, () => cm.startCareer('Brentford', 'now', undefined, undefined, { yearsOn: 0, uclField: null, keepLeagueOverrides: false }));
  if (realOf(moved).length) leaks.push(`a job move's fresh club lists ${realOf(moved).length}`);
  const saved = clone(everton);
  delete saved.freeAgents;
  const realGet = globalThis.localStorage.getItem;
  globalThis.localStorage.getItem = (k) => (k === 'dukb-club-manager-save' ? JSON.stringify(saved) : null);
  let loaded = null;
  try { loaded = cm.loadCareer(); } finally { globalThis.localStorage.getItem = realGet; }
  if (!loaded) leaks.push('an old save did not load');
  else if (realOf(loaded).length) leaks.push(`an old save with no pool opens listing ${realOf(loaded).length}`);
  /* Summers: a man not signed is carried, a year older each summer, until a
     club signs him or he retires (Round 1597: the pool no longer deletes him at
     his second summer); a man signed is never back; and no summer seeds them
     again, so nobody is listed in season three who was not there on day one. */
  const signable = realOf(everton).find(f => cm.freeAgentBlock({ ...everton, wageCap: Number.MAX_SAFE_INTEGER }, f) === null);
  const signedSt = signable ? cm.signFreeAgent({ ...clone(everton), wageCap: Number.MAX_SAFE_INTEGER }, signable.name) : null;
  if (!signedSt) leaks.push('no real free agent could be signed at Everton, so the summer checks see nothing');
  else {
    const n1 = seeded(9052, () => cm.startNextSeason(signedSt));
    const n2 = seeded(9053, () => cm.startNextSeason(n1));
    const carried = realOf(n1);
    const want = realOf(everton).filter(f => f.name !== signable.name);
    if (carried.some(f => f.name === signable.name)) leaks.push(`${signable.name}, signed in season one, is back in the pool the next summer`);
    const accounted = (st, f, years) => {
      const on = realOf(st).find(x => x.name === f.name);
      return on ? on.since === everton.season && on.age === f.age + years : (st.retiredNames ?? []).includes(f.name);
    };
    const lost1 = want.filter(f => !accounted(n1, f, 1));
    if (lost1.length || carried.length > want.length) leaks.push(`season two lists ${carried.length} real men, and ${lost1.length} of the ${want.length} unsigned ones are neither on it a year older nor retired`);
    const extra = realOf(n2).filter(f => !want.some(w => w.name === f.name));
    if (extra.length) leaks.push(`season three lists ${extra.length} real men who were not there on day one, so the summer re-seeds them`);
    const lost2 = want.filter(f => !accounted(n2, f, 2));
    if (lost2.length) leaks.push(`season three: ${lost2.length} unsigned real men are neither on the list two years older nor retired`);
  }
  if (leaks.length) fail(`the real free agents are listed somewhere other than a new modern day one: ${leaks.slice(0, 3).join(' | ')}`);
  else ok('never in an era save, a job move, an old save or a later summer; a signed man never comes back and the rest stay on the list, older each summer, until they retire');

  /* COVER, NOT AN UPGRADE. The rule this pool has lived under since Round
     619. Journeymen sit 20 to 26 under the club; a real man sits wherever his
     value puts him, so the interest rule now also refuses a man who never
     played for you if he is above your eleventh best. Measured with probes
     over 53 clubs (every 7th of the leagues) and seeds 1 to 3 while eight
     real men shipped, the strongest signal being whether signing him
     raises the best eleven average every level in this game is read off:
       before the round:            0 of 954 signable men raised it
       real men, no eleventh line: 12 of 681 signable real men did (1, 7, 4)
       real men, with it:           0 of 669 (signable real 219, 226, 224)
     Review of the round: that sample (every 14th club, one seed) never met
     a club where the line binds, so it stayed green with the line removed.
     It now runs every club on day one AND in season two (the real men
     carried a summer, squads thinned by deals left to run out), with the
     seven men that ship after the review. Club i at seed base + i, season
     two at base + 500 + i, three at base + 900 + i; bases 9100, 19100, 29100:
       with the line, raises on day one and in season two:  0, 0, 0
       no line (elevenopen), base 9100:  18 on day one, 31 in season two
       signable real men on day one:  1487, 1535, 1510 (4.0 to 4.2 a club)
       of signable strangers, day one and season two, the share who would
       start in the picked XI:  9.5, 8.9, 9.9 percent (journeymen alone
       before the round 5.0 to 5.7; nobody refused, keenall, 17.7)
       own ex-players in season three above the eleventh best but inside
       the level rule:  242, 234, 220, none refused (elevenmine: all)
     Zero raises is the rule, not a band. The floors are a third of the
     measured rates, and the start share ceiling of 13 percent sits between
     the 9.9 measured and the 17.7 of a pool nobody refuses. This runs 9100. */
  const sample = cm.REAL_LEAGUES.flatMap(l => l.clubs);
  const top11 = (sq) => { const rs = sq.map(p => p.rating).sort((a, b) => b - a).slice(0, 11); while (rs.length < 11) rs.push(60); return rs.reduce((a, b) => a + b, 0) / 11; };
  let signableAll = 0;
  let dayOneReal = 0;
  let walkIn = 0;
  let exGap = 0;
  const raised = [];
  const exRefused = [];
  let wide = null;
  for (let i = 0; i < sample.length; i += 1) {
    let s1;
    let s2;
    let s3;
    try {
      s1 = seeded(9100 + i, () => cm.startCareer(sample[i]));
      s2 = seeded(9600 + i, () => cm.startNextSeason(s1));
      s3 = seeded(10000 + i, () => cm.startNextSeason(s2));
    } catch { continue; }
    for (const st of [s1, s2]) {
      const level = st.clubStrengths[st.clubName];
      const eleventh = cm.eleventhBestRating(st.squad);
      if (!wide && eleventh + 1 <= level - 6) wide = st;
      for (const fa of st.freeAgents ?? []) {
        if (fa.fromMyClub || cm.freeAgentBlock(st, fa) !== null) continue;
        signableAll += 1;
        if (st === s1 && REAL_FA.has(fa.name)) dayOneReal += 1;
        const after = cm.signFreeAgent(st, fa.name);
        if (!after) continue;
        if (top11(after.squad) > top11(st.squad) + 1e-9) raised.push(`${fa.name} ${fa.rating} at ${sample[i]} in season ${st === s1 ? 'one' : 'two'} (eleventh ${eleventh})`);
        const me = after.squad[after.squad.length - 1];
        if (cm.autoPickXI(after.squad, cm.FORMATIONS[after.formationIndex]).includes(me.id)) walkIn += 1;
      }
    }
    /* Your own ex-players: a man whose deal ran out comes back after his
       season away under the level rule alone, as before the round. */
    const level3 = s3.clubStrengths[s3.clubName];
    const e3 = cm.eleventhBestRating(s3.squad);
    for (const fa of s3.freeAgents ?? []) {
      if (!fa.fromMyClub || fa.reason !== 'expired' || fa.since === s3.season) continue;
      if (!(fa.rating <= level3 - 6 && fa.rating > e3)) continue;
      exGap += 1;
      if (!cm.freeAgentInterest(s3, fa)) exRefused.push(`${fa.name} ${fa.rating} at ${sample[i]} (eleventh ${e3})`);
    }
  }
  const realFloor = Math.round(sample.length * 4.1 / 3);
  const exFloor = Math.round(sample.length * 0.63 / 3);
  const share = walkIn / Math.max(1, signableAll);
  console.log(`   ${sample.length} clubs, day one and season two: ${signableAll} signable strangers (${dayOneReal} real men on day one), ${walkIn} would start in the picked XI (${(100 * share).toFixed(1)} percent), ${raised.length} raise the best eleven`);
  if (raised.length) fail(`${raised.length} signable free agents raise the best eleven, so the pool is an upgrade rack: ${raised.slice(0, 3).join(', ')}`);
  else ok(`no signable stranger at ${sample.length} clubs raises the best eleven, on day one or in season two`);
  if (dayOneReal < realFloor) fail(`only ${dayOneReal} real free agents are signable on day one across ${sample.length} clubs (floor ${realFloor}), so the list is cover only by being out of reach`);
  else ok(`${dayOneReal} real free agents are signable on day one across ${sample.length} clubs (floor ${realFloor})`);
  if (!(share < 0.13)) fail(`${(100 * share).toFixed(1)} percent of signable strangers would start in the picked XI (ceiling 13), so the pool is a first team source`);
  else ok(`${(100 * share).toFixed(1)} percent of signable strangers would start in the picked XI (ceiling 13)`);
  if (exGap < exFloor) fail(`only ${exGap} ex-players in season three sit above the eleventh best inside the level rule (floor ${exFloor}), so the ex-player check sees too little`);
  else if (exRefused.length) fail(`${exRefused.length} of ${exGap} of your own ex-players are refused by the eleventh best line, which is for strangers: ${exRefused.slice(0, 3).join(', ')}`);
  else ok(`all ${exGap} of your own ex-players in season three above the eleventh best come back under the level rule, as before the round`);
  /* The rule itself, one step either side of the line, at a sampled club
     whose eleventh man sits far enough under its level for the step to land
     between the two rules. When none does, Everton's squad is made wide by
     hand: the ten best keep their ratings (and the club its level), everyone
     from the eleventh down drops to 12 under the level. */
  if (!wide) {
    const lvl = everton.clubStrengths[everton.clubName];
    const order = [...everton.squad].sort((a, b) => b.rating - a.rating).map(p => p.id);
    wide = { ...clone(everton), wageCap: Number.MAX_SAFE_INTEGER };
    wide.squad = wide.squad.map(p => (order.indexOf(p.id) >= 10 ? { ...p, rating: Math.min(p.rating, Math.floor(lvl) - 12) } : p));
  }
  {
    const e = cm.eleventhBestRating(wide.squad);
    const base = { ...CM_REAL_FREE_AGENTS[0], since: wide.season, reason: 'unattached' };
    const at = cm.freeAgentInterest(wide, { ...base, rating: e });
    const over = cm.freeAgentInterest(wide, { ...base, rating: e + 1 });
    if (!at) fail(`a real man rated ${e}, level with the eleventh best at ${wide.clubName}, is refused, so the line is in the wrong place`);
    else if (over) fail(`a real man rated ${e + 1}, above the eleventh best at ${wide.clubName} (level ${wide.clubStrengths[wide.clubName].toFixed(1)}), would sign`);
    else ok(`at ${wide.clubName} a man level with the eleventh best signs and one point above him does not`);
  }

  /* NOT A FREE ASSET. Section 16's policy on the real men: sign every one
     who will come, list him, take every bid in the window. Their values are
     real, so on a 0.5m fee a man worth 1.5m sold on at a profit. The fee
     floor at his value closes it. Measured per sale over these ten clubs,
     seeds 1 to 3 (per club seed = 100 x seed + club index), with the seven
     men that ship after the review (the 1.5m man was dropped):
       no floor:       +0.05, +0.07, +0.06 a sale, 24, 24, 20 of 48, 46, 46
                       sales at a profit (43 to 52 percent)
       floor at value: -0.09, -0.08, -0.06 a sale, 3, 2, 2 at a profit
                       (4 to 6 percent)
     The profit share is the stronger signal, so it carries the check, with
     its ceiling of 25 percent between the two; the mean must also stay under
     zero, which is what "does not pay" means. This runs seed 1. */
  const FLIP = ['Everton', 'Brentford', 'Napoli', 'Ajax', 'Arsenal', 'Inter Miami', 'Real Madrid', 'Sheffield United', 'Hamburg', 'Le Havre'];
  const flips = [];
  for (let i = 0; i < FLIP.length; i += 1) {
    seeded(100 + i, () => {
      let st = cm.startCareer(FLIP[i]);
      const paid = new Map();
      for (const f of (st.freeAgents ?? []).filter(x => REAL_FA.has(x.name))) {
        const next = cm.signFreeAgent(st, f.name);
        if (!next) continue;
        paid.set(f.name, Math.round((st.budget - next.budget) * 10) / 10);
        st = next;
      }
      const ids = st.squad.filter(p => paid.has(p.name)).map(p => p.id);
      for (const id of ids) st = cm.setTransferStatus(st, id, 'listed');
      let calls = 0;
      while (st.transferWindow && calls < 12 && !st.sacked) {
        for (const b of [...(st.incomingBids ?? [])]) {
          if (b.loan || !ids.includes(b.playerId)) continue;
          const man = st.squad.find(p => p.id === b.playerId);
          const next = man ? cm.acceptBid(st, b.playerId) : null;
          if (!next) continue;
          flips.push(b.offer - paid.get(man.name));
          st = next;
        }
        st = cm.playNextEntry(st, { skipHalftime: true }).state;
        calls += 1;
      }
    });
  }
  const flipMean = mean(flips);
  const flipShare = flips.filter(m => m > 0).length / Math.max(1, flips.length);
  console.log(`   ${flips.length} real free agents signed and sold on at ${FLIP.length} clubs, ${flipMean.toFixed(2)}m a sale against what he cost`);
  if (flips.length < 20) fail(`only ${flips.length} real free agents sold on, too few to say what a sale earns`);
  else if (!(flipShare < 0.25) || !(flipMean < 0)) fail(`signing a real free agent to sell him on pays: ${(100 * flipShare).toFixed(0)} percent of sales at a profit (ceiling 25), ${flipMean.toFixed(2)}m a sale (ceiling 0), so the list is a free asset`);
  else ok(`signing a real free agent to sell him on does not pay: ${(100 * flipShare).toFixed(0)} percent of sales at a profit (ceiling 25), ${flipMean.toFixed(2)}m a sale`);
}

try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* best effort */ }

if (failures) {
  console.log(`simFreeAgents: ${failures} failure(s)`);
  process.exit(1);
}
console.log('simFreeAgents: all sections passed');
process.exit(0);
