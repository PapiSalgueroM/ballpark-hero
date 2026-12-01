/**
 * Round 195 harness: per-session play marks, S-1's last open edge.
 *
 * What Round 195 shipped: the header's games-played chip counts a session
 * of ANY sim the moment you actually play it, not only when you finish
 * with a score. Club Manager has marked scored season ends since Round
 * 157 and Soccer Career has marked every played season unscored since
 * Round 159; this round carries that rule to the nine games that never
 * counted: the four Front Office boards mark every played week or round,
 * the four My Career boards mark every played season, and Stadium Tycoon
 * marks once per session on the first meaningful action through a ref so
 * a thousand taps stay one mark.
 *
 * Round 301, audit finding 2, the contract got sharper. Round 300 turned
 * recordCompletion into the full recorder (anonymous row, streak day,
 * signed in save), which silently upgraded these per round marks into full
 * plays: a fifteen season career counted as sixteen plays. The boards now
 * call recordActivity, the ping that writes the anonymous row and nothing
 * else, and a recordCompletion call in a board file is a failure here
 * because it would recreate exactly that regression. Stadium Tycoon keeps
 * recordCompletion on purpose: its mark fires once per session, and that
 * is a genuine play.
 *
 * Round 392 found the same regression where this file's own note said it
 * could not be: Club Manager had a recordCompletion after EVERY played
 * match since Round 157, so a signed in player's running season score was
 * added to their points fifty times a season (80,246 of the top account's
 * 87,800 points came from 1,586 match rows). Its match and quick sim marks
 * are recordActivity now, the finished season and the sacking stay
 * completions, and Soccer Career's per season mark went the same way.
 * Section 5 asserts that shape; scripts/simActivityNotCompletion.mjs
 * proves it by rendering the hook.
 *
 * The contract, statically guarded here because the calls are one-liners
 * a refactor could silently drop or, worse, turn scored:
 *   1. every board imports recordActivity and calls it UNSCORED with
 *      its exact route path, once, inside its play function, after the
 *      null guard (never at module level, so loading a page is never
 *      "playing" it), and never calls recordCompletion at all;
 *   2. the scored legacy path (useGameCompletion) survives untouched in
 *      all eight boards;
 *   3. the tycoon's mark is once-per-session by ref, called first in
 *      doBuy, doHire and doTap (and doLegacyPerk since Round 196), and
 *      since Round 1080 on a ticket offer change that really changed
 *      the offer;
 *   4. the marked paths are real routes in App.tsx, so the header's
 *      per-slug attribution can never dangle;
 *   5. the Round 157/159 marks still stand, in their Round 392 shape: a
      match is a ping, a finished season is the completion.
 *
 * playSessionMarks.mjs proves the same contract dynamically by counting
 * the actual POST bodies a browser sends. Static guard harnesses are the
 * simNoRivalNames precedent.
 *
 * Run: node scripts/simSessionMarks.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { US_CAREER_BOARD, US_CAREER_SPORTS, readUsSource, stripComments, wrapperProblems } from './lib/usCareerFiles.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/* Round 900: line endings are normalised, because section 1 measures a
   distance in characters and a CRLF checkout counts every line break twice.
   On Anthony's machine that put the NFL front office mark at 502 against a
   limit of 500 while an LF clone read 492, so the same tree was red on one
   machine and green on another. */
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf-8').replace(/\r\n/g, '\n');

let failures = 0;
const fail = m => { failures += 1; console.error('  FAIL: ' + m); };

/* file, route path, play function name, null guard line */
const BOARDS = [
  ['src/components/front-office/FrontOfficeBoard.tsx', '/front-office', 'playWeek', 'if (!league || !my) return;'],
  ['src/components/nba-front-office/NbaFrontOfficeBoard.tsx', '/nba-front-office', 'playRound', 'if (!league || !my) return;'],
  ['src/components/nhl-front-office/NhlFrontOfficeBoard.tsx', '/nhl-front-office', 'playRound', 'if (!league || !my || my.players.length > NHL_ROSTER_MAX) return;'],
  ['src/components/mlb-front-office/MlbFrontOfficeBoard.tsx', '/mlb-front-office', 'playRound', 'if (!league || !my) return;'],
  /* Round 900: the four My Career boards are one board. It marks the route
     its sport binding names, so the mark is written once, as a template,
     and the four routes are proven below it: each binding must name its own
     route and each sport's page must be on this board. */
  [US_CAREER_BOARD, null, 'playSeason', 'if (!career || teamQuality == null || practiceOpen || tradeSaveMoved || teamPlanSaveChanged(false) || careerSaveMoved(true)) return;', 'recordActivity(`/${sport.gameSlug}`'],
];
const TYCOON = 'src/hooks/useStadiumTycoon.ts';

/* ---------- 1. Eight routes: unscored, once, in the right place ---------- */
console.log('1) Every board pings its play unscored, once, after the guard, and never as a full completion');
for (const s of US_CAREER_SPORTS) {
  const slugLine = `gameSlug: '${s.route.slice(1)}',`;
  if (!stripComments(readUsSource(ROOT, s.binding)).includes(slugLine)) fail(`${s.binding}: does not name ${s.route} as the route its board marks`);
  for (const why of wrapperProblems(ROOT, s)) fail(why);
}
for (const [file, route, fn, guard, markHead] of BOARDS) {
  const t = read(file);
  const head = markHead ?? `recordActivity('${route}'`;
  if (!t.includes("import { recordActivity } from '@/lib/completions';")) {
    fail(`${file}: no recordActivity import`);
    continue;
  }
  /* Round 301: a recordCompletion call here is the Round 300 regression,
     a per round ping counted as a full play with a streak day behind it. */
  if (/\brecordCompletion\s*\(/.test(t)) {
    fail(`${file}: calls recordCompletion; board marks are pings, recordActivity only`);
  }
  const unscored = `${head});`;
  const calls = t.split(unscored).length - 1;
  if (calls !== 1) { fail(`${file}: expected exactly 1 unscored mark, found ${calls}`); continue; }
  if (t.includes(`${head},`)) {
    fail(`${file}: a SCORED direct call exists; scores belong to useGameCompletion only`);
  }
  /* one call in the whole file: the unscored one (imports aside) */
  const allCalls = [...t.matchAll(/recordActivity\(/g)].length;
  if (allCalls !== 1) fail(`${file}: ${allCalls} recordActivity call sites, expected the single unscored mark`);
  const fnIdx = t.indexOf(`const ${fn} = () => {`);
  const callIdx = t.indexOf(unscored);
  const guardIdx = t.indexOf(guard, fnIdx);
  if (fnIdx < 0) { fail(`${file}: ${fn} not found`); continue; }
  if (!(fnIdx < guardIdx && guardIdx < callIdx)) {
    fail(`${file}: the mark is not after the ${fn} null guard`);
  }
  if (callIdx - fnIdx > 500) {
    fail(`${file}: the mark drifted ${callIdx - fnIdx} chars from the top of ${fn}; it must fire on every play, before any early return below the guard`);
  }
}

/* ---------- 2. The scored legacy path survives ---------- */
console.log('2) useGameCompletion still writes the scored legacy in all eight');
for (const [file] of BOARDS) {
  const t = read(file);
  if (!t.includes('useGameCompletion')) fail(`${file}: the scored completion path is GONE`);
}
/* Round 900: on the shared board the scored path has to go to the same
   route the mark does, the one the sport binding names. */
if (!stripComments(readUsSource(ROOT, US_CAREER_BOARD)).includes('useGameCompletion(sport.gameSlug, done,')) {
  fail(`${US_CAREER_BOARD}: the scored completion no longer goes to the binding's own game`);
}

/* ---------- 3. The tycoon: once per session, by ref ---------- */
console.log('3) Stadium Tycoon marks once per session, on the first real action');
{
  const t = stripComments(read(TYCOON));
  if (!t.includes("import { recordCompletion } from '@/lib/completions';")) {
    fail('tycoon: no recordCompletion import');
  }
  if (t.split("recordCompletion('/stadium-tycoon');").length - 1 !== 1) {
    fail('tycoon: expected exactly one unscored mark');
  }
  if (t.includes("recordCompletion('/stadium-tycoon',")) fail('tycoon: the idle game must never send a score');
  /* the once-per-session shape: guard, latch, mark, in that order */
  const shape = ['const sessionMarkedRef = useRef(false);',
    'if (sessionMarkedRef.current) return;',
    'sessionMarkedRef.current = true;',
    "recordCompletion('/stadium-tycoon');"];
  let at = 0, ok = true;
  for (const line of shape) {
    const i = t.indexOf(line, at);
    if (i < 0) { ok = false; break; }
    at = i;
  }
  if (!ok) fail('tycoon: the sessionMarkedRef guard shape is broken (guard, latch, mark, in order)');
  function actionBody(action) {
    const start = t.indexOf(`const ${action} = useCallback(`);
    if (start < 0) return '';
    const end = t.indexOf('\n  }, [', start);
    return end < 0 ? '' : t.slice(start, end);
  }

  const markedActions = [
    'doBuy', 'doHire', 'doTap', 'doLegacyPerk', 'doSetTicketPolicy',
    'doSignSponsor', 'doReserveSeasonTickets', 'doSetMatchPlan', 'doBookJuniorDay',
    'doOrderProgrammes', 'doBookScouting', 'doBookGraduateAttack', 'doBookStandsConstruction',
  ];
  for (const action of markedActions) {
    const count = actionBody(action).split('markSessionPlay();').length - 1;
    if (count !== 1) fail(`tycoon: ${action} should have one session mark, found ${count}`);
  }
  const invocations = t.split('markSessionPlay();').length - 1;
  if (invocations !== markedActions.length) fail('tycoon: a session mark sits outside the documented play actions');

  for (const action of ['doBuy', 'doHire', 'doTap']) {
    if (!/if \(stadiumActionsBlocked\(\)\) return(?: false)?;\s*markSessionPlay\(\);/.test(actionBody(action))) {
      fail(`tycoon: ${action} must mark after the active-save check`);
    }
  }
  const ticket = actionBody('doSetTicketPolicy');
  if (!/if \(saveTicketState\(next\) === 'moved'\) return;\s*if \(next !== before\) markSessionPlay\(\);/.test(ticket)) {
    fail('tycoon: a ticket choice must mark only when it changed in the active save');
  }
  const legacy = actionBody('doLegacyPerk');
  if (!/if \(after === before\) return false;\s*if \(writeStadium\(after\) !== 'written'\) return false;\s*markSessionPlay\(\);/.test(legacy)) {
    fail('tycoon: a legacy purchase must mark only after a successful write');
  }
}

/* ---------- 4. Every marked path is a real route ---------- */
console.log('4) The marked paths are routes App.tsx actually serves');
{
  const app = read('src/App.tsx');
  /* The shared US career board has no route of its own (null above): its
     routes are the four its bindings name. */
  const paths = [...BOARDS.map(b => b[1]).filter(Boolean), ...US_CAREER_SPORTS.map(s => s.route), '/stadium-tycoon', '/club-manager', '/soccer-career'];
  if (paths.length !== 11) fail(`section 4 walked ${paths.length} routes, expected 11 (4 front offices, 4 My Careers, 3 others)`);
  for (const p of paths) {
    if (!app.includes(`path="${p}"`)) fail(`App.tsx: no route for ${p}, the header attribution would dangle`);
  }
}

/* ---------- 5. The precedents still stand, in their Round 392 shape ---------- */
console.log('5) Club Manager pings a match and completes a season; Soccer Career pings a season');
{
  const cm = stripComments(read('src/hooks/useClubManager.ts'));
  const pings = [...cm.matchAll(/recordActivity\('\/club-manager', currentSeasonScore\(/g)].length;
  const seasonPosts = [...cm.matchAll(/recordCompletion\('\/club-manager', review\.seasonScore\)/g)].length;
  const seasonPaths = new Set([...cm.matchAll(/\bsettleSeason\(career, (res\.state|run\.state|career)\)/g)].map(match => match[1]));
  const perMatch = [...cm.matchAll(/recordCompletion\('\/club-manager', currentSeasonScore\((res\.)?state\)\)/g)].length;
  if (pings < 3) fail(`useClubManager: only ${pings} match pings (recordActivity with the running score), Round 392 expects the match, the quick sim run and the second half`);
  if (seasonPosts !== 1 || seasonPaths.size !== 3) {
    fail(`useClubManager: expected one reviewed-score completion shared by three season completion paths, got ${seasonPosts} posts and ${seasonPaths.size} paths`);
  }
  if (perMatch > 0) fail(`useClubManager: ${perMatch} match result(s) recorded as a full completion, which adds the running season score to a signed in player's points every match (the Round 392 regression)`);
  const soccer = read('src/pages/SoccerCareer.tsx');
  if (!soccer.includes("recordActivity('/soccer-career');")) {
    fail('SoccerCareer: the Round 159 unscored season mark is gone (it is a recordActivity ping since Round 392)');
  }
  if (soccer.includes("recordCompletion('/soccer-career'")) {
    fail('SoccerCareer: a season is recorded as a full completion; the scored completion is the retirement through useGameCompletion');
  }
}

/* ---------- 6. Copy discipline ---------- */
console.log('6) No em or en dash in any touched file');
{
  const DASHES = /[\u2013\u2014]/; /* by codepoint, the simEras convention */
  for (const f of [...BOARDS.map(b => b[0]), TYCOON]) {
    const t = read(f);
    if (DASHES.test(t)) {
      const line = t.split('\n').findIndex(l => DASHES.test(l)) + 1;
      fail(`${f}: dash at line ${line}`);
    }
  }
}

console.log('');
if (failures > 0) {
  console.error(`simSessionMarks: ${failures} failure${failures === 1 ? '' : 's'}`);
  process.exit(1);
}
console.log('simSessionMarks: green. Nine games count the day you play them, none of them invented a score or a streak day to do it.');
