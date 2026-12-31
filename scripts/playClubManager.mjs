/**
 * Round 120: a harness that actually plays Club Manager, through its own UI.
 *
 * This exists because the generic deep harness reports /club-manager as clean
 * and has never once reached a match. playGames.mjs presses the most game-like
 * button it can find, and on the club picker that is a nation filter, so it
 * spent twenty presses toggling England and All nations and called that twenty
 * clean interactions. A green light on the deepest game on the site, for a run
 * that never left the first screen. Club Manager is roughly 4,400 lines of
 * engine and thirteen screens; the sim harnesses cover the engine well and
 * nothing at all covered the thing a player actually touches.
 *
 * So this one knows the game. It takes a job, plays fixtures, works the half
 * time break that Round 119 added, handles the transfer window, and reaches
 * the end of a season, asserting the things that have to be true along the
 * way. Anything it cannot do is reported out loud rather than passed over.
 *
 * Serve the production build first:
 *   npm run build && npx serve -s dist -l 4173
 * Then: node scripts/playClubManager.mjs
 * MAX_STEPS caps the run, VERBOSE=1 narrates every press.
 *
 * A run ends one of three ways and only one of them is a problem: the season
 * plays out, the board sacks you, or it runs out of steps. Being sacked is a
 * real ending, not a failure. This harness plays badly on purpose, because it
 * never sets a tactic and chases every game it is losing, so a mid-table club
 * losing patience is the game working as designed.
 *
 * ROUND 550: IT SIGNS PLAYERS NOW, AND IT READS THE SEASON REVIEW RATHER THAN
 * JUST MATCHING ITS HEADING. Until then this header said "never signs anyone",
 * and that sentence was the hole a P1 walked through on 2026-09-11.
 *
 * The detail that matters, and which the first attempt at this round got wrong:
 * "SEASON n COMPLETE" is the h1 of the season review ITSELF, not of a screen
 * before it, so the walk always did reach the page that crashed. What it never
 * did was give that page anything to crash on. The transfer business list sits
 * behind `signings.length > 0`, and with nobody signed the line that threw was
 * never evaluated, so a harness driving the real game in a real browser
 * reported a clean run on a career that could not be continued.
 *
 * So it signs through a release clause in every window, and when it reaches the
 * review it reads what the review drew instead of leaving on the heading. When
 * a run happens to sign nobody it says so out loud rather than letting a green
 * light imply a branch it never reached.
 *
 * WHAT IS VERIFIED, AND WHAT IS NOT. Verified on 2026-09-11 against the fixed
 * tree: the walk signed a player, reached the season review, and the check
 * `signingsMade > 0 && !/Transfer business/` did NOT fire, which means the
 * transfer business block really rendered. The line that threw on 2026-09-11
 * lives inside that block, so it was evaluated. That is the coverage claim and
 * it holds.
 *
 * NOT verified: that the walk would go RED on the crash. The control for that
 * is to delete `const c = g.career;` from the SEASON END block of
 * src/pages/ClubManager.tsx, rebuild, and re-run this file expecting a non-zero
 * exit. It was written and started and then stopped part way, because it dirties
 * the working tree for the ~15 minutes it takes and that is a bad thing to leave
 * lying around on an open PR. Run it when you have the window. The detection it
 * would exercise is the pair of checks below: an almost empty page (a render
 * throw unmounts the root) and the Round 544 error boundary's own copy.
 *
 * ROUND 672: IT HAD STOPPED SIGNING ANYBODY, AND IT HAS A CONTROL NOW. The
 * clause hunt read the market as it opens, Best first, where a mid-table
 * budget affords none of the clauses on show, so a full season went by with
 * 0 signings and two SHALLOW findings (red on main, 2026-09-28). It sorts the
 * list Cheapest first now and confirms a deal by the man's name in the saved
 * squad. CM_CONTROL=nobusiness cuts the transfer business block out of the
 * served review (no rebuild, nothing left in the tree) and exactly the two
 * checks that read that block have to fire.
 *
 * ROUND 1314: A COIN TOSS NO MORE. 22 runs at Round 1304 were sacked in 10 and
 * red in 5, every red a SHALLOW line after a sack that came before the first
 * signing, and the sackings bunched by the hour, which a page seed alone
 * cannot cure. So two things, both before the first kick off: the page plays
 * on a seeded stream (PLAY_CM_SEED, scripts/lib/pageSeed.mjs, printed first),
 * and the board's confidence is doctored to the top of its range once, from
 * robots.txt, and PROVEN landed off the manager slot screen's "Board N/100"
 * line (a lost edit is a BROKEN finding). The sack is playWilderness's to
 * cover. The SHALLOW lines are unchanged: they are the coverage claim. The
 * walk also blocks the database host.
 * Measured on e07cd2df (runner results r1314-cm1 and r1314-cm2, 2026-10-12),
 * all at Crystal Palace, board doctored from 60 to 100 and read back as
 * "Board 100/100" every time, 4 page draws before the first kick off. The
 * default seed 1542433760: played the season out, 40 full times, 44 windows,
 * 2 signings, 0 findings, 47491 draws, identical in two runs and under CPU
 * throttling at rate 4. Seeds 1 to 10: nine played the season out (39 to 42
 * full times, 43 to 46 windows) and seed 10 was sacked after 27 full times,
 * every one with 2 signings and 0 findings, 190 to 292 s.
 * The nobusiness control's guard is the one followed by the "Transfer
 * business" heading: since Round 721 the bare shape also matches the Deadline
 * Day board, and the control refused to start.
 *
 * FIX REVIEW OF ROUND 1314: the doctoring check has its own two controls, and
 * every control says how it ended by its exit code as well as its last line.
 *   CM_CONTROL=nobusiness  exactly the two transfer business checks fire.
 *   CM_CONTROL=nodoctor    the save is read but never written: exactly the
 *                          "doctored board did not land" finding fires.
 *   CM_CONTROL=nosave      the save is looked for under a key the game never
 *                          writes: exactly "the save was not there" fires.
 * nodoctor and nosave stop right after the check (about half a minute). A
 * control that FIRED exits 1 with "control: green" as its last line (a run with
 * findings fails); one that did not fire as designed, refused to start, or
 * crashed exits 2 (last line "control: RED" or "control: CRASHED"). Before the
 * fix review a RED or a crash under nobusiness exited 1 as well.
 * The default seeded walk also continues from the review into its next
 * season and checks the saved career after a full reload.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pw from './lib/playwrightLoader.mjs';
import { answerConsent } from './lib/answerConsent.mjs';
import { pageSeedOf, seedPages, pageDraws } from './lib/pageSeed.mjs';
const { chromium } = pw;

/* Round 1314: the page plays on a seeded stream (scripts/lib/pageSeed.mjs). PLAY_CM_SEED is the one
   knob: unset, the walk's own seed from its file name; a whole number; or "fresh". Printed first. */
let SEED = 0;
try { SEED = pageSeedOf(import.meta.url, process.env.PLAY_CM_SEED); }
catch (e) { console.error(`PLAY_CM_SEED: ${e.message}`); process.exit(2); }
console.log(`playClubManager: seed ${SEED}${process.env.PLAY_CM_SEED === undefined ? ' (the walk\'s own, from its file name)' : ''}. Replay with PLAY_CM_SEED=${SEED}`);

const BASE = process.env.SWEEP_BASE || 'http://127.0.0.1:4173';
/* Round 472: a match is two skips longer than it was, because Play Match and
   Watch Live merged into one live flow, so the season needs more steps. */
const MAX_STEPS = Number(process.env.MAX_STEPS || 420);
const V = !!process.env.VERBOSE;

const findings = [];
const note = (kind, detail) => { findings.push({ kind, detail }); console.log(`  ${kind}  ${detail}`); };
const say = m => { if (V) console.log('      ' + m); };

/* Copy that should never reach a player, same list the site-wide harness uses. */
const LEAKS = [
  [/\bundefined\b/, 'renders the word undefined'],
  [/\bNaN\b/, 'renders NaN'],
  [/\[object Object\]/, 'renders [object Object]'],
  [/\{\{|\}\}/, 'unsubstituted template braces'],
  [/\bInfinity\b/, 'renders Infinity'],
  [/[–—]/, 'em or en dash'],
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox', '--no-proxy-server'],
});
/* Round 330: WIDTH=390 or 320 plays the season at a real phone width for the
   mobile depth walk; 430 stays the default baseline. */
const ctx = await browser.newContext({ viewport: { width: Number(process.env.WIDTH || 430), height: Number(process.env.HEIGHT || 900) }, ignoreHTTPSErrors: true });
/* Round 1314: no walk reaches the live database, and every page draws from the walk's seed. */
await ctx.route(/supabase\.co/, r => r.abort());
await seedPages(ctx, SEED);

/* Round 672: CM_CONTROL=nobusiness, the negative control for the season
   review checks, now that the walk really signs somebody. The served season
   summary chunk has its `signings.length>0&&` guard turned into `false&&`, so
   the transfer business block never renders for a manager who did business,
   which is the Round 550 crash's outcome without the crash. Exactly the two
   checks that read that block have to fire, and nothing else. The shape must
   match once in the served asset or the run refuses to start. */
const CONTROL = process.env.CM_CONTROL || '';
/* Fix review of Round 1314: the controls this walk knows. nodoctor and nosave are the negative
   controls of the board doctoring check (see that block): nodoctor reads the save but never writes
   the doctored value, so exactly the "did not land" finding must fire; nosave looks for the save
   under a key that is not there, so exactly the "not there to doctor" finding must fire. Both stop
   right after that check. An unknown control refuses to run, and an uncaught error under any control
   exits 2 with a CRASHED line, so a crash is never read as a fire. */
const CONTROLS = ['nobusiness', 'nodoctor', 'nosave'];
if (CONTROL && !CONTROLS.includes(CONTROL)) {
  console.error(`playClubManager: unknown CM_CONTROL "${CONTROL}" (known: ${CONTROLS.join(', ')}). Refusing to run.`);
  process.exit(2);
}
if (CONTROL) {
  const crashed = e => {
    console.error(`playClubManager control: CRASHED, which is not a verdict: ${String((e && e.stack) || e).split('\n')[0].slice(0, 200)}`);
    process.exit(2);
  };
  process.on('uncaughtException', crashed);
  process.on('unhandledRejection', crashed);
}
/* Round 1314: the guard that opens the "Transfer business" block, not any guard of that shape. Round
   721 (f4702db1) gave the Deadline Day board its own `g.signings.length > 0 &&`, so the bare shape
   matched two chunks and this control refused to start (r1314-cm1 on e07cd2df: "matched 2 time(s)").
   The block's heading literal survives minifying, so the guard is the one followed by it. */
const BUSINESS_GUARD = /[\w$]+\.signings\.length>0&&(?=[\s\S]{0,400}?Transfer business)/g;
const BUSINESS_TARGETS = [/review shows no transfer business block/, /block rendered no IN or OUT rows/];
let controlSwaps = 0;
if (CONTROL === 'nobusiness') {
  const dir = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'dist', 'assets');
  const hits = fs.readdirSync(dir).filter(f => f.endsWith('.js'))
    .map(f => ({ f, n: (fs.readFileSync(path.join(dir, f), 'utf8').match(BUSINESS_GUARD) || []).length }))
    .filter(h => h.n > 0);
  const total = hits.reduce((s, h) => s + h.n, 0);
  let served = '';
  if (total === 1) served = await fetch(`${BASE}/assets/${hits[0].f}`).then(r => r.text()).catch(() => '');
  if (total !== 1 || (served.match(BUSINESS_GUARD) || []).length !== 1) {
    console.error(`playClubManager control: RED before it started. The transfer business guard matched ${total} time(s) in the built assets${total === 1 ? ' but did not come back from the server' : ''}, so the swap would change nothing or the wrong thing.`);
    await browser.close();
    process.exit(2);
  }
  console.log(`  control  the transfer business guard confirmed once in the served /assets/${hits[0].f}`);
  /* Fix review of Round 1314: one socket reset in route.fetch used to throw out of this handler and
     crash the run with exit 1, the same exit code as a fire (r1314-run-w, cm-nobusiness, ECONNRESET on
     a squadShape chunk). The fetch is tried three times; a chunk that still cannot be fetched is
     aborted, which the walk then reports as a finding, so the verdict says RED rather than crashing. */
  await ctx.route('**/*.js', async route => {
    let res = null;
    for (let a = 1; a <= 3 && !res; a++) {
      res = await route.fetch().catch(e => {
        console.log(`  control  route.fetch failed for ${route.request().url().slice(-60)} (${String(e).split('\n')[0].slice(0, 80)}), attempt ${a} of 3`);
        return null;
      });
    }
    if (!res) { await route.abort().catch(() => {}); return; }
    let body = await res.text().catch(() => null);
    if (body === null) { await route.abort().catch(() => {}); return; }
    const swapped = body.replace(BUSINESS_GUARD, 'false&&');
    if (swapped !== body) { body = swapped; controlSwaps += 1; }
    await route.fulfill({ response: res, body }).catch(() => {});
  });
}

const page = await ctx.newPage();

const errs = [];
page.on('pageerror', e => errs.push(String(e).split('\n')[0].slice(0, 160)));
page.on('console', m => {
  const t = m.text();
  if (m.type() === 'error' && !/ERR_CERT|ERR_QUIC|ERR_NAME|Failed to load resource|blocked by CORS policy|Access-Control-Allow-Origin|net::ERR_FAILED/i.test(t)) {
    errs.push(t.slice(0, 160));
  }
});

const screen = async () => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
/* Round 472: WHICH screen this is, read off the page's own heading rather
   than off the whole body. Every page on this site carries its guide copy
   at the bottom, so a sentence about the two ways to play a match answered
   for the match screen itself and this harness walked into a live viewer it
   thought was a hub. The heading is the only thing that says where you are. */
const heading = async () => ((await page.locator('h1').first().innerText().catch(() => '')) || '').trim().toUpperCase();

async function tap(rx, label) {
  const b = page.getByRole('button', { name: rx }).first();
  if (await b.count().catch(() => 0) === 0) return false;
  if (await b.isDisabled().catch(() => false)) return false;
  const ok = await b.click({ timeout: 4000 }).then(() => true).catch(() => false);
  if (ok) { say(`pressed ${label}`); await page.waitForTimeout(500); }
  return ok;
}

/* getByRole matches an accessible name, and the hub tabs did not answer to it:
   asking for the Home tab by role found nothing while the button was plainly
   on screen and listed by innerText. Filtering on the rendered text finds it.
   Worth keeping both, because role matching is the better tool everywhere it
   works. */
async function tapText(rx, label) {
  const b = page.locator('button:visible').filter({ hasText: rx }).first();
  if (await b.count().catch(() => 0) === 0) return false;
  const ok = await b.click({ timeout: 4000 }).then(() => true).catch(() => false);
  if (ok) { say(`pressed ${label}`); await page.waitForTimeout(500); }
  return ok;
}

/**
 * Round 550: sign somebody, through the release clause, which is the one path
 * in the market that is a single press and completes instantly.
 *
 * WHY THE HARNESS NEEDED THIS. Until now this file said in its own header that
 * it "never signs anyone", and that was the hole a P1 walked through on
 * 2026-09-11. The season review's transfer business list is behind
 * `signings.length > 0`, so with an empty list the block that crashed was dead
 * code for this walk: the harness rendered the season end screen, matched the
 * heading, and reported a clean run on a page that threw for any player who had
 * done any business at all.
 *
 * The clause button is selected by its own title text rather than by a price,
 * because the price is different every run.
 */
async function signSomebody() {
  /* Round 672: sort the market Cheapest first, with the game's own control,
     before looking for a clause. The market opens on Best first and shows 50
     rows, and at a mid-table club every clause in that list costs more than
     the budget: measured on 2026-09-28 at Brentford with 69m, Best first
     carried 21 clause buttons and not one was affordable (the first read
     377.5m), while Cheapest first carried 14 and every one was. So a whole
     season went by with 0 signings, the review's transfer business branch was
     never rendered, and the walk said so as two SHALLOW findings. A manager
     looking for someone he can afford sorts the list; so does this. */
  await page.getByLabel('Sort players').first().selectOption('cheap', { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
  const clause = page.locator('button:visible[title^="Release clause"]:not([disabled])').first();
  if (await clause.count().catch(() => 0) === 0) return false;
  /* Round 672: the man's name, off his own market row. The fee on the button
     used to stand in for him, and at the cheap end of a sorted list it is not
     unique (several clauses read the same 1.2m), so a signed man could look
     unsigned because a namesake fee stayed on screen. */
  const who = await clause.evaluate(b => {
    let row = b;
    for (let i = 0; i < 5 && row && !row.classList.contains('border-b'); i++) row = row.parentElement;
    const n = row && row.querySelector('span.text-xs.truncate');
    return n ? (n.textContent || '').trim() : '';
  }).catch(() => '');
  if (!who) { say('could not read whose clause this is'); return false; }
  const ok = await clause.click({ timeout: 4000 }).then(() => true).catch(() => false);
  if (!ok) return false;
  await page.waitForTimeout(700);
  /* A clause deal can still put a confirm in front of you. */
  await tap(/confirm|yes|sign him|do it/i, 'confirm the signing').catch(() => {});
  await page.waitForTimeout(400);
  /* A CLICK IS NOT A SIGNING. Counting the press rather than the deal would let
     this harness claim a coverage it does not have, and then report "signings
     were made and the review shows no transfer business" as a finding when the
     truth is that nothing was ever bought. Round 672: a completed deal puts
     him in the saved squad, so that is what is read. */
  const signed = await page.evaluate(name => {
    try { return JSON.parse(localStorage.getItem('dukb-club-manager-save') || 'null').squad.some(p => p.name === name); } catch { return false; }
  }, who).catch(() => false);
  if (!signed) { say(`the clause press for ${who} did not complete a deal`); return false; }
  say(`signed ${who} through his release clause`);
  return true;
}

async function clearRoom() {
  await answerConsent(page, { wait: 1200 });
  for (let i = 0; i < 3; i++) {
    const d = page.locator('[role="dialog"][data-state="open"]');
    if (await d.count().catch(() => 0) === 0) break;
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(250);
  }
}

/* ---------- take a job ---------- */
console.log('1) Taking a job');
await page.goto(BASE + '/club-manager', { waitUntil: 'domcontentloaded', timeout: 20000 });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(1200);
await clearRoom();

/* Round 132: the picker asks WHEN before it asks where. The default era is
   the current one, and this harness wants the real 2026-27 world, so it takes
   the first tile. */
/* Round 330: every step below WAITS for the next screen's own content
   instead of sleeping a fixed 600ms, because each step's list mounts a beat
   after the press and a fixed sleep raced it: the club click found zero
   clubs, the fallback confirm tap then matched something else entirely, and
   the run parked with nothing pressed that mattered. */
await tap(/2026-27/i, 'the 2026-27 era');
await page.getByRole('button', { name: /England/i }).first().waitFor({ timeout: 8000 }).catch(() => {});
await tap(/England/i, 'England');
await page.getByRole('button', { name: /Premier League/i }).first().waitFor({ timeout: 8000 }).catch(() => {});
await tap(/Premier League/i, 'Premier League');
const clubBtn = page.locator('button').filter({ hasText: /Everton|Fulham|Brentford|Crystal Palace|Wolves|Brighton/ }).first();
await clubBtn.waitFor({ timeout: 8000 }).catch(() => {});
if (await clubBtn.count().catch(() => 0) > 0) {
  await clubBtn.click({ timeout: 5000 }).then(() => say('pressed a Premier League club')).catch(() => {});
}
/* Picking a club pins a confirm bar to the bottom of the screen (Round 70),
   and its button is what moves the picker on, so press it first. */
await tap(/take the job|confirm|start/i, 'the pinned confirm bar');
/* Round 303 put a fifth step behind that bar, the dugout form. ITS "Take
   the job" button submits the manager form, and with an empty name the
   real-name gate refuses and the picker parks right there, which is where
   this harness had been stuck since that round. The classic second person
   career this harness has always played is the skip path. */
await page.getByText(/who is in the dugout/i).first().waitFor({ timeout: 8000 }).catch(() => {});
await tap(/skip: just manage/i, 'skip the dugout form, the classic career');
await page.waitForTimeout(1000);

let t = await screen();
let myClub = null;
if (!/Season 1/i.test(t)) {
  note('BLOCKED', 'could not get past the club picker, so nothing below ran');
} else {
  const head = t.replace(/DOUKNOWBALL Track stats Back /, '');
  /* Round 132: read the club off the hub pill, which now says what CALENDAR
     year the save is in as well as how many seasons you have managed:
     "Brighton 2026-27 . Season 1".

     Anchoring on the start of the string was always fragile, because whatever
     the shared navbar happens to render sits in front of the club name and its
     word order has changed at least once. So this walks BACKWARDS from the
     year, taking capitalised words until it hits a navbar word, which handles
     "Manchester City" and "Nottingham Forest" as well as "Brighton". */
  const NAVBAR = new Set(['DOUKNOWBALL', 'Back', 'Track', 'stats', 'Home']);
  const before = head.split(/\s\d{4}-\d{2}\s/)[0] ?? '';
  const words = before.trim().split(/\s+/);
  const parts = [];
  for (let i = words.length - 1; i >= 0 && parts.length < 3; i--) {
    const w = words[i];
    if (NAVBAR.has(w) || !/^[A-Z]/.test(w)) break;
    parts.unshift(w);
  }
  myClub = parts.length ? parts.join(' ') : null;
  console.log(`   in the job at ${myClub ?? '(club name not read)'}: ` + head.slice(0, 80));
  if (!myClub) note('BROKEN ', 'could not read which club I am managing off the hub');
}

/* ---------- Round 1314: a board that gives the walk its season ----------
   22 runs at Round 1304 (results-g/fix-1304.md) were sacked in 10 and red in 5, every red the same
   SHALLOW line after a sack that came before the walk's first signing: the walk plays badly on
   purpose, and a board that loses patience in the autumn left the market and the review unreached.
   The sack is playWilderness's to cover. So, once, before the first kick off, the save's board
   confidence goes to the top of its range, edited from a page where the app does not run (the Round
   196 rule), and the walk PROVES it landed: the manager slot screen draws "Board N/100" off the save,
   and it must read the doctored value before the career is resumed. A lost edit is a BROKEN finding. */
const DOCTORED = 100;
let kickoffDraws = null;
if (myClub) {
  await page.goto(BASE + '/robots.txt', { waitUntil: 'domcontentloaded', timeout: 20000 });
  /* The nosave control looks under a key the game never writes; the nodoctor control reads the save
     and leaves it as it was. Neither changes anything else the walk does up to the check. */
  const SAVE_KEY = CONTROL === 'nosave' ? 'dukb-club-manager-save-control-nosave' : 'dukb-club-manager-save';
  if (CONTROL === 'nodoctor' || CONTROL === 'nosave') console.log(`  control  ${CONTROL}: ${CONTROL === 'nosave' ? `the save is looked for under "${SAVE_KEY}"` : 'the save is read but the doctored value is never written'}`);
  const was = await page.evaluate(([v, key, write]) => {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const c = JSON.parse(raw);
    const before = c.boardConfidence;
    if (write) {
      c.boardConfidence = v;
      localStorage.setItem(key, JSON.stringify(c));
    }
    return before;
  }, [DOCTORED, SAVE_KEY, CONTROL !== 'nodoctor']).catch(() => null);
  await page.goto(BASE + '/club-manager', { waitUntil: 'domcontentloaded', timeout: 20000 });
  const resumeBtn = page.getByRole('button', { name: /^Resume Career$/ }).first();
  await resumeBtn.waitFor({ timeout: 15000 }).catch(() => {});
  /* The active slot is the one that draws the Board line. */
  const slotText = ((await page.locator('[data-testid^="cm-slot-"]').filter({ hasText: /Board \d+\/100/ }).first().innerText({ timeout: 5000 }).catch(() => '')) || '').replace(/\s+/g, ' ');
  const board = slotText.match(/Board (\d+)\/100/);
  console.log(`   board confidence doctored from ${was} to ${DOCTORED}: the slot screen reads "${board ? board[0] : 'no Board line'}"`);
  if (was === null) note('BROKEN ', 'the save was not there to doctor, so the board is the engine\'s own and the run may be sacked early');
  else if (!board || Number(board[1]) !== DOCTORED) note('BROKEN ', `the doctored board did not land: the slot screen reads "${board ? board[0] : slotText.slice(0, 80)}", not Board ${DOCTORED}/100`);
  await resumeBtn.click({ timeout: 5000 }).catch(() => {});
  await page.getByText(/Season 1/i).first().waitFor({ timeout: 15000 }).catch(() => {});
  kickoffDraws = await pageDraws(page);
  console.log(`   back on the hub; the page has drawn ${kickoffDraws} times since this load, before the first kick off`);
  if (CONTROL === 'nodoctor' && was === DOCTORED) note('CONTROL', `the save already read ${DOCTORED}, so a lost edit cannot be told from a landed one`);
}

/* Fix review of Round 1314: the verdict of the two doctoring controls, right after the check they
   test. Same convention as nobusiness for a fire (exit 1, the last line says green); a control that
   did not fire as designed exits 2 with RED. */
if (CONTROL === 'nodoctor' || CONTROL === 'nosave') {
  const target = CONTROL === 'nodoctor' ? /the doctored board did not land/ : /the save was not there to doctor/;
  const hit = findings.filter(f => target.test(f.detail));
  const collateral = findings.filter(f => !target.test(f.detail));
  console.log(`\n   control: ${hit.length} of 1 target finding fired, ${collateral.length} other finding(s)${collateral.length ? `: ${collateral.map(f => f.kind.trim() + ' ' + f.detail.slice(0, 80)).join(' | ')}` : ''}`);
  await browser.close();
  if (hit.length === 1 && collateral.length === 0) {
    console.error(`playClubManager control: green. With the ${CONTROL === 'nodoctor' ? 'doctored value never written' : 'save looked for under a key the game never writes'}, exactly the one doctoring check fired ("${hit[0].detail.slice(0, 90)}"). Exiting non zero, because a run with findings fails.`);
    process.exit(1);
  }
  console.error(`playClubManager control: RED. Expected exactly the one "${target.source}" finding, got ${hit.length} of it and ${collateral.length} other(s).`);
  process.exit(2);
}

/* ---------- play a season ---------- */
console.log('2) Playing a season through the interface');
let halftimes = 0, fullTimes = 0, subsMade = 0, shapeChanges = 0, windows = 0, seasonEnd = false, sacked = false;
/* Round 550: how many players this walk actually bought, which decides
   whether the season review's transfer business branch was covered at all. */
let signingsMade = 0;
let reviewSeen = false;
/* Round 472: how many times the live viewer was skipped through. */
let liveSkips = 0;
let lastHt = null;
/* Round 157: the two new match-day surfaces get walked once each. */
let centreChecked = false, quickSimChecked = false;
/* Round 158: and the live viewer, once, end to end. */
let watchChecked = false;
/* Round 158: and the month calendar, once. */
let calChecked = false;

for (let step = 0; step < MAX_STEPS; step++) {
  t = await screen();
  say(`step ${step}: ${t.slice(0, 100)}`);

  for (const [rx, why] of LEAKS) {
    const stripped = t.replace(/DOUKNOWBALL|Track stats/g, '');
    const m = stripped.match(rx);
    if (m) {
      note('COPY   ', `${why}: "${stripped.slice(Math.max(0, m.index - 45), m.index + 55).trim()}"`);
      break;
    }
  }
  if (errs.length) { note('THROWS ', errs[0]); break; }
  if (t.length < 60) { note('BLANK  ', `the screen went empty at step ${step}`); break; }

  /* --- half time: this is the Round 119 screen, and the reason this harness
         exists at all. Work it the way a manager would. --- */
  const where = await heading();
  /* In the live viewer the heading stays MATCH LIVE through the interval, so
     the dressing room is the viewer plus a way into the second half. */
  if (where === 'HALF TIME' || (where === 'MATCH LIVE' && /Second half/i.test(t))) {
    halftimes++;
    const score = (t.match(/(\d+)-(\d+)/) || []);
    /* Round 1340: the half time card reads home side first, like a scoreboard, so away from home its first
       number is theirs. The card's own venue word ("Half time · <competition> · away") says which. */
    const htAway = /Half time\s*·[^\n]*·\s*away\b/i.test(t);
    lastHt = htAway ? { my: Number(score[2]), opp: Number(score[1]) } : { my: Number(score[1]), opp: Number(score[2]) };
    if (!Number.isFinite(lastHt.my) || !Number.isFinite(lastHt.opp)) {
      note('BROKEN ', 'the half time screen showed no readable score');
    }
    if (!/SIT IN|AS YOU WERE|GO AT THEM/i.test(t)) note('BROKEN ', 'the half time screen offered no way to change shape');
    if (!/CHANGES/i.test(t)) note('BROKEN ', 'the half time screen offered no substitutions');

    if (lastHt.my < lastHt.opp) { if (await tap(/Go at them/i, 'go at them')) shapeChanges++; }
    else if (lastHt.my - lastHt.opp >= 2) { if (await tap(/Sit in/i, 'sit in')) shapeChanges++; }

    // one substitution: open a player on the pitch, take whoever is offered
    const rows = page.locator('button').filter({ hasText: /rated .* fit/ });
    const before = await rows.count().catch(() => 0);
    if (before > 0) {
      await rows.first().click({ timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(500);
      const after = page.locator('button').filter({ hasText: /rated .* fit/ });
      const n2 = await after.count().catch(() => 0);
      if (n2 > before) {
        await after.nth(before).click({ timeout: 4000 }).catch(() => {});
        await page.waitForTimeout(500);
        const t2 = await screen();
        if (/ON AT THE BREAK/i.test(t2)) subsMade++;
        else note('BROKEN ', 'a substitution was made and nobody was marked as having come on');
      } else {
        note('BROKEN ', 'tapping a player on the pitch did not open the bench');
      }
    }
    /* Release BP seam (Round 1522 beside Round 1535): the dressing room's Tactics tile reads "Instructions, formation and
       duties for the second half", so an open match on the words took that tile first and opened the tactics sheet.
       The way out is the button named exactly Second half. */
    if (!await tap(/^\s*Second half\s*$/i, 'second half')) {
      note('BROKEN ', 'there was no way out of the half time screen');
      break;
    }
    continue;
  }

  /* --- Round 472: the live viewer is the one way to play a match out now,
         so the season walk goes through it rather than past it. Play Match
         and Watch Live were the same fixture with the pitch drawn or not
         drawn, and they are one button. A manager in a hurry presses skip,
         which is what this does: skip to the break, work the dressing room
         in the branch above, skip to the whistle, take the full report. This
         sits ABOVE the full time branch on purpose, because the viewer draws
         its own FULL TIME across the pitch and the way on from there is the
         report button rather than a Continue. --- */
  if (where === 'MATCH LIVE') {
    if (await tap(/full report/i, 'full report out of the live viewer')) {
      await page.waitForTimeout(600);
      continue;
    }
    if (await tap(/skip/i, 'skip ahead in the live viewer')) {
      await page.waitForTimeout(700);
      liveSkips++;
      continue;
    }
    note('STUCK  ', 'the live viewer offered neither a skip nor a way out');
    break;
  }

  if (where === 'FULL TIME') {
    fullTimes++;
    /* Before Round 1340 the two screens were oriented differently. The half
       time screen put YOUR club on the left, as your dressing room. The full
       time report is a scoreboard, so it prints home team first (since Round
       1340 the half time card does too, and is read by its venue word above). Away at Old Trafford that reads "Brighton 0-1
       Manchester United" at the break and "Manchester United 2 - 0 Brighton"
       at the end, which is 0-1 becoming 0-2 and not a score going backwards.
       The first version of this check reported exactly that, twice, and it was
       the harness misreading a scoreboard both times. So work out which side
       is mine from the club name rather than from the position. */
    // The verdict card can also contain the shootout and aggregate. Only the scoreboard
    // has two club names flanking a standalone score.
    const verdict = page.getByRole('heading', { level: 2, name: /^(VICTORY|DRAW|DEFEAT|THROUGH|OUT)( \((PENS|AET)\))?$/i });
    const scoreboard = verdict.locator('..').getByText(/^\d+ - \d+$/).locator('..');
    const sides = await scoreboard.locator(':scope > *').allInnerTexts();
    const [homeName, score, awayName] = sides;
    if (sides.length !== 3 || !homeName || !awayName || !/^\d+ - \d+$/.test(score)) {
      note('BROKEN ', 'the full time scoreboard is missing a club name or the match score');
    } else if (myClub !== homeName && myClub !== awayName) {
      note('BROKEN ', `the full time report does not name my club: "${sides.join(' ')}"`);
    } else {
      if (/\bon penalties\b/i.test(t) && /\(PENS\)/.test(await verdict.innerText())) {
        console.log(`   shootout report: ${sides.join(' ')}, ${(t.match(/(?:Through|Out) \d+-\d+ on penalties/i) || ['decided on penalties'])[0]}`);
      }
      if (lastHt) {
        const [homeGoals, awayGoals] = score.split(' - ').map(Number);
        const [mine, theirs] = myClub === homeName ? [homeGoals, awayGoals] : [awayGoals, homeGoals];
        if (mine < lastHt.my || theirs < lastHt.opp) {
          note('BROKEN ', `the score went backwards: half time ${lastHt.my}-${lastHt.opp}, full time ${mine}-${theirs}`);
        }
      }
    }
    lastHt = null;
    if (!await tap(/continue|next|carry on|ok/i, 'continue from the report')) {
      note('BROKEN ', 'the full time report had no way forward');
      break;
    }
    continue;
  }

  /* The end of season screen, and it has to be matched precisely. The first
     version looked for "season score" too, and the club hub carries a Season
     score tile, so the harness declared the season over on its very first step
     and then reported a clean run. A loose end condition is how a harness ends
     up proving nothing at all. */
  if (await tap(/^See Season Review$/i, 'open the season review')) {
    await page.getByRole('heading', { level: 1, name: /^SEASON \d+ COMPLETE$/i }).waitFor({ timeout: 5000 }).catch(() => {});
    if (!/^SEASON \d+ COMPLETE$/i.test(await heading())) {
      note('BROKEN ', 'See Season Review did not open the season review');
      break;
    }
    continue;
  }
  if (/^SEASON \d+ COMPLETE$/i.test(where)) {
    seasonEnd = true;
    /* Round 550: this heading IS the season review, not the screen before it.
       "SEASON n COMPLETE" is the h1 of the SEASON END block itself, the same
       block that carries the transfer business list. So the walk always did
       reach the page that crashed on 2026-09-11, and the reason it saw nothing
       is the one this round fixes: the crashing list sits behind
       `signings.length > 0` and this harness never signed anybody, so the line
       that threw was never evaluated. Read the screen rather than just matching
       the heading and leaving. */
    const rv = t;
    reviewSeen = true;
    /* Round 1314: the review's transfer business block as a player sees it, at the walk's own viewport, for
       whoever reads the run. The review ticks its rows in, so the shot waits (at most six seconds) for the
       block's heading to finish fading in; the walk ends after the review, so the wait moves nothing it reads. */
    if (process.env.RC_OUT) {
      /* Every tick-in row's own animation, finished (the heading's delay was 3.9 s on the default seed, probe
         r1314-rv), at most eight seconds. A first version waited on the first element reading "Transfer
         business" anywhere on the page and shot the rows still at opacity 0. */
      await page.evaluate(() => Promise.race([
        Promise.all(document.getAnimations().filter(a => a.animationName === 'cmTickIn').map(a => a.finished.catch(() => {}))),
        new Promise(done => setTimeout(done, 8000)),
      ])).catch(() => {});
      await page.locator('.cm-tick-in', { hasText: /^Transfer business$/ }).first().scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      await page.screenshot({ path: path.join(process.env.RC_OUT, `cm-season-review-${SEED}.png`) }).catch(() => {});
    }
    /* A render throw unmounts the root, so the tell is an empty page rather
       than an error message. Round 544 put a boundary in, so the other tell is
       the boundary's own copy. */
    if (rv.length < 80) {
      note('BROKEN ', `the season review drew almost nothing (${rv.length} characters), which is what a render throw looks like`);
    }
    if (/This page broke/i.test(rv)) {
      note('BROKEN ', 'the season review threw and the error boundary caught it');
    }
    if (signingsMade > 0 && !/Transfer business/i.test(rv)) {
      note('BROKEN ', `${signingsMade} player(s) were signed this season and the review shows no transfer business block`);
    }
    if (signingsMade > 0 && !/🟢 IN|🔴 OUT/.test(rv)) {
      note('BROKEN ', 'the transfer business block rendered no IN or OUT rows despite a signing');
    }
    break;
  }
  /* Getting sacked is a real ending, not a stuck screen. Round 111 made the
     board mean it, and this harness plays badly on purpose: it never sets a
     tactic, never signs anyone and chases every game it is losing, so a
     mid-table club running out of patience is the game working. Ending the run
     here rather than calling it a finding is the difference between a harness
     that reports bugs and one that reports football.

     Matched on the exact heading, with the exclamation mark. Both terminal
     checks in this file were written loosely first and both silently ended
     every run on its opening screen: the hub carries a Season score tile and
     board copy about being sacked, so /season score/ and /sacked/ each matched
     the hub. A loose end condition does not fail, it passes, which is the
     worst way for a harness to be wrong. */
  if (/SACKED!/.test(t)) { sacked = true; break; }

  if (/TRANSFER WINDOW|window is open/i.test(t)) windows++;

  /* --- Round 157: the Match Centre, once. Facts, form, the engine's own
         odds and the optional talk all live here now. --- */
  if (!centreChecked && /Match Centre/i.test(t) && where !== 'FULL TIME' && where !== 'HALF TIME') {
    centreChecked = true;
    if (await tapText(/Match Centre/i, 'the match centre')) {
      const tc = await screen();
      if (!/Engine odds/i.test(tc)) note('BROKEN ', 'the match centre shows no engine odds line');
      if (!/Form/i.test(tc)) note('BROKEN ', 'the match centre shows no form guide');
      if (!/Quick Sim/i.test(tc)) note('BROKEN ', 'the match centre offers no quick sim');
      if (!/Play Live/i.test(tc)) note('BROKEN ', 'the match centre offers no way to play it live');
      /* Round 472: two ways through a match and no more. The third button was
         the same fixture as one of the other two. */
      if (/Watch Live|Play Match/i.test(tc)) note('BROKEN ', 'the match centre still offers the old third way into a match');
      if (!/Team talk/i.test(tc)) note('BROKEN ', 'the team talk is not in the match centre');
      if (!await tap(/Club home/i, 'back out of the match centre')) {
        note('BROKEN ', 'no way back out of the match centre');
      }
    }
    continue;
  }

  /* --- Round 158: the month calendar, once: grid, cones, policy, the long
         fast forward. Walked before anything is played so the month on
         screen is August with the season ahead of it. --- */
  if (!calChecked && /Calendar/i.test(t) && !['FULL TIME', 'HALF TIME', 'MATCH LIVE'].includes(where)) {
    calChecked = true;
    if (await tapText(/Calendar/i, 'the calendar tile')) {
      await page.waitForTimeout(600);
      const tc = await screen();
      if (!/August|September|October|November|December|January|February|March|April|May/i.test(tc)) {
        note('BROKEN ', 'the calendar shows no month name');
      }
      if (!/Fast forward/i.test(tc)) note('BROKEN ', 'the calendar has no fast forward');
      if (!/Rest of season/i.test(tc)) note('BROKEN ', 'no rest-of-season fast forward');
      if (!/Light|Normal|Double/i.test(tc)) note('BROKEN ', 'no training policy on the calendar');
      if (!/match day/i.test(tc)) note('BROKEN ', 'no legend on the calendar');
      if (!await tap(/Club home/i, 'back out of the calendar')) {
        note('BROKEN ', 'no way back out of the calendar');
      }
    }
    continue;
  }

  /* --- Round 158: watch a match live, once, all the way through: viewer,
         speed controls, skip to the break, the embedded dressing room, the
         second half replay, the full report handoff. --- */
  if (!watchChecked && centreChecked && quickSimChecked && /Play Live/i.test(t) && !['FULL TIME', 'HALF TIME', 'MATCH LIVE'].includes(where)) {
    watchChecked = true;
    if (await tapText(/Play Live/i, 'play it live')) {
      await page.waitForTimeout(900);
      let tw = await screen();
      if (await heading() !== 'MATCH LIVE') note('BROKEN ', 'playing it live did not open the live viewer');
      if (!/4x/.test(tw)) note('BROKEN ', 'no speed controls on the live viewer');
      if (!/Balance of play/i.test(tw)) note('BROKEN ', 'no balance of play strip on the viewer');
      await tapText(/^4x$/, '4x speed');
      if (await tap(/skip/i, 'skip to the break')) await page.waitForTimeout(700);
      tw = await screen();
      if (!/Half time/i.test(tw)) note('BROKEN ', 'skipping the first half did not reach the interval');
      if (!/SIT IN|AS YOU WERE|GO AT THEM/i.test(tw)) note('BROKEN ', 'the embedded interval has no shape controls');
      if (!await tap(/^\s*Second half\s*$/i, 'second half inside the viewer')) {
        note('BROKEN ', 'no second half button inside the live viewer');
      } else {
        await page.waitForTimeout(800);
        if (await tap(/skip/i, 'skip to full time')) await page.waitForTimeout(800);
        tw = await screen();
        if (!/Full report/i.test(tw)) note('BROKEN ', 'the live viewer never reached full time');
        if (await tap(/full report/i, 'full report')) {
          await page.waitForTimeout(600);
          tw = await screen();
          if (await heading() !== 'FULL TIME') note('BROKEN ', 'full report did not open the full time card');
        }
      }
    }
    continue;
  }

  /* --- Round 157: quick sim, once. One tap, full report, no interval. --- */
  if (!quickSimChecked && centreChecked && /Quick Sim/i.test(t) && where !== 'FULL TIME' && where !== 'HALF TIME') {
    quickSimChecked = true;
    if (await tapText(/Quick Sim/i, 'quick sim')) {
      await page.waitForTimeout(700);
      const tq = await screen();
      if (await heading() !== 'FULL TIME') note('BROKEN ', 'quick sim did not land on a full time report');
      if (!/Match stats/i.test(tq)) note('BROKEN ', 'the quick sim report carries no stats block');
      if (!/Possession/i.test(tq)) note('BROKEN ', 'no possession line on the report');
      if (!/Expected goals/i.test(tq)) note('BROKEN ', 'no expected goals line on the report');
      if (!/Player of the match/i.test(tq)) note('BROKEN ', 'the report names no player of the match');
      if (!/Balance of play/i.test(tq)) note('BROKEN ', 'no balance of play chart on the report'); // Round 169 renamed the strip
    }
    continue;
  }

  /* The January window replaces the play button on the hub with Open the
     Window, and the season does not move until it has been dealt with. Two
     full runs stopped dead here at round 27 with every tile still on screen,
     which is the harness not knowing the game rather than the game being
     stuck, and it is exactly the sort of thing a generic button masher would
     have reported as a clean run. */
  if (/Open the Window/i.test(t)) {
    if (await tap(/Open the Window/i, 'open the transfer window')) {
      windows++;
      await page.waitForTimeout(600);
      /* Round 550: the window is the only place a signing can happen, and a
         signing is the only way this walk ever renders the season review's
         transfer business list. Two, so one failed deal does not leave the
         branch uncovered. */
      for (let a = 0; a < 2; a++) {
        if (await signSomebody()) signingsMade++;
        else break;
      }
      /* Opening the window drops you on the Market tab, and the way back to
         the fixture list is the Home tab, not a close button. */
      if (!await tapText(/^Home$/, 'home tab')
        && !await tap(/close the window|shut the window|done|finish|back to club|continue/i, 'close the window')) {
        const bs = page.locator('button:visible');
        const labels = [];
        for (let k = 0; k < Math.min(await bs.count().catch(() => 0), 20); k++) {
          const lb = ((await bs.nth(k).innerText().catch(() => '')) || '').trim().replace(/\s+/g, ' ');
          if (lb) labels.push(lb.slice(0, 24));
        }
        note('STUCK  ', `the transfer window opened and there was no way to close it. Buttons: ${labels.join(' | ')}`);
        break;
      }
      continue;
    }
  }

  // otherwise: get back to the hub and press play
  if (!await tap(/play live|play match|play next|^play$|next fixture/i, 'play')) {
    if (!await tap(/back to club|hub|home/i, 'back to the hub')) {
      if (!await tap(/continue|next/i, 'continue')) {
        /* A stuck report that does not say what was on offer is a report you
           have to reproduce by hand before you can act on it. List the
           controls, so the finding is the whole story. */
        const bs = page.locator('button:visible');
        const labels = [];
        for (let k = 0; k < Math.min(await bs.count().catch(() => 0), 20); k++) {
          const lb = ((await bs.nth(k).innerText().catch(() => '')) || '').trim().replace(/\s+/g, ' ');
          const off = await bs.nth(k).isDisabled().catch(() => false);
          if (lb) labels.push(lb.slice(0, 26) + (off ? ' [off]' : ''));
        }
        note('STUCK  ', `nothing moved the game on at step ${step}. On screen: "${t.slice(0, 120)}". Buttons: ${labels.join(' | ')}`);
        break;
      }
    }
  }
}

const ending = seasonEnd ? 'played the season out' : sacked ? 'was sacked, which is a real ending' : 'ran out of steps';
console.log(`   the page had drawn ${await pageDraws(page)} times since its last load when the walk ended (${kickoffDraws} at the hub before the first kick off)`);
console.log(`   ${halftimes} half times, ${fullTimes} full times, ${subsMade} subs, ${shapeChanges} shape changes, ${windows} windows, ${signingsMade} signings, ${liveSkips} skips through the live viewer`);
console.log(`   ending: ${ending}`);
if (!seasonEnd && !sacked && fullTimes < 5) note('SHALLOW', `only reached ${fullTimes} matches, so most of the season was never exercised`);
if (fullTimes < 5) note('SHALLOW', `only ${fullTimes} matches were played, which is too few to have exercised much`);
if (halftimes === 0) note('BROKEN ', 'never reached a single half time, so Round 119 is not covered by this run');
if (halftimes > 0 && fullTimes === 0) note('BROKEN ', 'reached half time but never a full time, so matches do not finish');
if (halftimes > 0 && subsMade === 0) note('BROKEN ', 'never managed to make a single substitution');
/* Round 550: the coverage this walk claims has to be the coverage it had. A run
   that reached the season review having signed nobody proves the review renders
   for a manager who did no business, which is exactly the state that was green
   while the page threw for everybody else. Say so rather than let a green light
   imply more than it covered. */
if (seasonEnd && !reviewSeen) note('BROKEN ', 'the season ended and the review was never opened');
if (reviewSeen && signingsMade === 0) {
  note('SHALLOW', 'reached the season review having signed nobody, so the transfer business block was not rendered and its branch is still uncovered');
}
if (windows > 0 && signingsMade === 0) {
  note('SHALLOW', `${windows} transfer window(s) opened and not one signing completed, so the market was not exercised either`);
}

if (!CONTROL && SEED === pageSeedOf(import.meta.url)) {
  if (!reviewSeen) {
    note('SHALLOW', 'the default seed never reached the season review, so it could not check the next season');
  } else {
    // Both the plain and packed formats keep these fields at the top level.
    const key = 'dukb-club-manager-save';
    const readSave = () => page.evaluate(saveKey => JSON.parse(localStorage.getItem(saveKey)), key);
    try {
      const before = await readSave();
      assert.ok(before?.pendingSummary && before.pendingSummary.season === before.season, 'The completed season review is missing from the save');
      const { season, club, wins: w, draws: d, losses: l, gf, ga } = before.pendingSummary;
      assert.ok(w + d + l > 0, 'The review is missing the played league matches');

      const expiringDeals = page.locator('[data-cm-deals-rest]:enabled');
      if (await expiringDeals.count()) await expiringDeals.click({ timeout: 5000 });
      await page.getByRole('button', { name: `Continue to Season ${season + 1}`, exact: true }).click({ timeout: 5000 });
      const hub = page.locator('[data-cm-hub]');
      await hub.waitFor({ timeout: 15000 });
      await page.waitForFunction(({ key, season }) => JSON.parse(localStorage.getItem(key))?.season === season, { key, season: season + 1 });
      const next = await readSave();
      assert.equal(next.clubName, club, 'Continuing in the same job changed the club');
      assert.equal(next.week, 0, 'The next season should start on its first calendar entry');
      assert.equal(next.pendingSummary, null, 'The next season retained the completed review as pending');
      const priorSeasons = next.history.filter(row => row.season === season && row.club === club);
      assert.equal(priorSeasons.length, 1, 'The completed season should have one history row for this club');
      assert.deepEqual(priorSeasons[0].leagueRecord, { w, d, l, gf, ga }, 'The history row disagrees with the reviewed league record');
      assert.ok(next.squad.length >= 11 && next.calendar.some(entry => entry.type === 'league'), 'The new season is missing its roster or league fixtures');
      const ownRow = next.table.find(row => row.club === club);
      assert.ok(ownRow && ownRow.w + ownRow.d + ownRow.l === 0, 'The new league table is missing the club or contains played matches');

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click({ timeout: 15000 });
      await hub.getByText(new RegExp(`Season ${season + 1}\\b`)).first().waitFor({ timeout: 15000 });
      assert.deepEqual(await readSave(), next, 'The resumed save changed the next season');
      assert.equal(await page.getByTestId('cm-save-failed').count(), 0, 'The game reported a save failure');
      assert.deepEqual(errs, [], 'Rollover or reload caused a browser error');
      console.log(`   resumed ${club} in Season ${season + 1} with the completed league record and new-season save intact`);
    } catch (error) {
      note('BROKEN ', `next-season rollover or resume failed: ${String(error.message).split('\n')[0]}`);
    }
  }
}

console.log(`\nPlayed Club Manager through its own screens. ${findings.length} findings.`);
await browser.close();
if (CONTROL === 'nobusiness') {
  const hit = BUSINESS_TARGETS.filter(rx => findings.some(f => rx.test(f.detail)));
  const collateral = findings.filter(f => !BUSINESS_TARGETS.some(rx => rx.test(f.detail)));
  console.log(`   control: ${controlSwaps} served asset(s) rewritten, ${signingsMade} signing(s), ${hit.length} of ${BUSINESS_TARGETS.length} target checks fired, ${collateral.length} other finding(s)`);
  if (controlSwaps > 0 && hit.length === BUSINESS_TARGETS.length && collateral.length === 0) {
    console.error('playClubManager control: green. With the transfer business block cut out of the review, exactly the two checks that read it fired, so a review that drops a signed manager\'s business goes red. Exiting non zero, because a run with findings fails.');
    process.exit(1);
  }
  console.error(`playClubManager control: RED. Expected exactly the two transfer business findings, got ${hit.length} of them and ${collateral.length} other(s)${controlSwaps ? '' : ', and the swap never landed on a served asset'}.`);
  process.exit(2);
}
process.exit(findings.length === 0 ? 0 : 1);
