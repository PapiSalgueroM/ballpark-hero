/**
 * Round 565: a harness that actually plays Soccer Career, through its own UI,
 * as far as a Champions League campaign.
 *
 * WHY THIS EXISTS. Soccer Career is the flagship, about one in five of all
 * pageviews across the site and roughly eleven times the next most played
 * game, and until this file **no browser walk had ever played it**. Club
 * Manager got one in Round 550 and it immediately found real defects. The
 * generic sweeps do visit /soccer-career, but they press the most game-like
 * button they can find on the first screen, which here is a nationality
 * combobox, so they never got past character creation.
 *
 * The hole that forced it: Round 563 changed the season result card so a two
 * legged Champions League tie prints the aggregate that binds its legs into
 * one tie. tsc was zero, the build was green, and the engine invariant the
 * card reads is fenced over 42,390 sampled ties by simSoccerCareerUcl, and
 * none of that could tell anyone whether the card actually drew. It only
 * renders for a career that has REACHED a European season, and nothing
 * automated got there. That is what this walk is for.
 *
 * WHAT IT MEASURES, and none of it is "the page did not crash".
 *   1. It reaches a career with a QUALIFIED Champions League campaign that
 *      contains at least one two legged tie settled on aggregate (since Round
 *      1604; an extra time tie alone left the noagg control nothing to fire
 *      on). If it never does, that is a
 *      COVERAGE FAILURE and it says so loudly rather than passing quietly
 *      having checked nothing, which is the failure mode that let Round 563
 *      ship unseen in the first place.
 *   2. For every two legged tie the ENGINE produced, the CARD ON SCREEN shows
 *      the first leg, the second leg, and an aggregate line whose numbers
 *      equal the engine's own aggFor and aggAgainst. The engine state says
 *      where to look; the assertion is against the rendered DOM, never
 *      against the save. This is the Round 563 check.
 *   3. No first leg carries a W or an L. A first leg wins nothing, and the
 *      card decides that by whether the leg carries an aggregate, so this is
 *      the other half of the same invariant.
 *   4. The Round 544 error boundary never appears and the root never goes
 *      near empty, which is what a render throw looks like from outside.
 *   5. No console error and no page error across the whole walk. The walk
 *      aborts every request to the database host itself (the standing rule
 *      since 2026-10-02: no walk reaches production), and the one resource
 *      line Chrome prints for each request it aborted is set aside by its
 *      exact URL and counted. Every other error still counts, a resource
 *      error from any other address included (see the strayload control).
 *
 * IT IS DETERMINISTIC ON PURPOSE, AND IT TRIES MORE THAN ONE CAREER.
 * Math.random is replaced before any page code runs with a seeded generator,
 * so a run is reproducible and a failure can be re-examined instead of being
 * shrugged off as variance.
 *
 * But one pinned seed would be a coin toss. Measured across four seeds on
 * 2026-09-14, three reached a qualified campaign (in 2, 47 and 79 steps) and
 * one played a full career to retirement without ever qualifying. That is the
 * GAME being variable, not the site being broken: a career that never reaches
 * a European club is a real career. Pinning a single seed would make this
 * harness go red on a non-bug the first time an engine change shifted the
 * seeded trajectory, which is the mistake simAwardRaces made with three
 * seasons and a max until Round 567 rewrote it. So the question asked is "can
 * the walk reach a campaign AT ALL", over a deterministic sequence of seeds
 * derived from SEED by a fixed stride, and every attempt is named in the
 * output so a run that needed three careers cannot read as one that needed
 * one. Verified on 2026-09-14: SEED=20260101 fails its first career at 186
 * steps and reaches one on the second at 115.
 *
 * WHAT IT DOES NOT DO. It does not judge the balance of a career, which is
 * what the sim harnesses are for, and it does not walk every screen. It plays
 * one career to one Champions League campaign and checks what that campaign
 * draws. Everything it could not drive is named in the output.
 *
 * CONTROLS, and both rewrite the SERVED bytes rather than the tree, so they
 * leave nothing behind:
 *   SC_WALK_CONTROL=noagg   restores the pre Round 563 condition exactly, by
 *                           putting back the `decidedBy !== 'aggregate'` guard
 *                           in front of the aggregate line, so an ordinary tie
 *                           settled on aggregate prints no aggregate at all.
 *                           Check 2 must go red and nothing else may.
 *   SC_WALK_CONTROL=noreach caps the walk at two steps so it cannot possibly
 *                           reach a campaign. Check 1 must go red. This is the
 *                           control that proves check 1 is a real gate rather
 *                           than a line that can never fire.
 *   SC_WALK_CONTROL=strayload has every page fetch one address the walk
 *                           aborts WITHOUT adding it to its own list, so
 *                           Chrome prints the very same "Failed to load
 *                           resource" line the database aborts print. Check
 *                           6 must go red and nothing else may, which proves
 *                           the set aside is keyed on the walk's own aborts
 *                           and not on the wording of the line.
 *
 * Run: ENGINES=chromium node scripts/playSoccerCareer.mjs
 * (dist must be built. PORT moves the server, SEED changes the career, ERA
 * picks the starting era, MAX_STEPS caps the walk, VERBOSE=1 narrates.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pw from './lib/playwrightLoader.mjs';
import { fixtureFlagImages } from './lib/fixtureFlagImages.mjs';
import { answerConsent } from './lib/answerConsent.mjs';

const { chromium } = pw;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 4188);
const BASE = process.env.SWEEP_BASE || `http://127.0.0.1:${PORT}`;
const CONTROL = process.env.SC_WALK_CONTROL || '';
const V = !!process.env.VERBOSE;
const SEED = Number(process.env.SEED || 20260914);
const ERA = process.env.ERA || 'Current era';
/* Measured on the built site on 2026-09-14: a career created at 16 reached a
   qualified Champions League campaign in 44 steps. 240 is well over five times
   that, so a run that does not get there is not short of budget. */
const MAX_STEPS = Number(process.env.MAX_STEPS || (CONTROL === 'noreach' ? 2 : 240));

const KNOWN_CONTROLS = ['noagg', 'noreach', 'strayload'];
if (CONTROL && !KNOWN_CONTROLS.includes(CONTROL)) {
  console.error(`SC_WALK_CONTROL=${CONTROL} is not a control this harness knows (${KNOWN_CONTROLS.join(', ')})`);
  process.exit(1);
}
/* The only checks each control is allowed to turn red. */
const CONTROL_TARGETS = {
  noagg: ['2. every two legged tie shows its aggregate on screen'],
  noreach: ['1. the walk reached a qualified Champions League campaign'],
  strayload: ['6. no console or page errors across the walk'],
};

const failed = [];
let checksRun = 0;
const say = m => { if (V) console.log('      ' + m); };
function check(name, ok, detail) {
  checksRun += 1;
  if (ok) { console.log(`  PASS  ${name}${detail ? ': ' + detail : ''}`); return true; }
  failed.push(`${name}${detail ? ': ' + detail : ''}`);
  console.log(`  FAIL  ${name}${detail ? ': ' + detail : ''}`);
  return false;
}

let server = null;
function stop(code) { if (server) server.kill(); process.exit(code); }

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist/index.html is missing. Run npm run build first.');
  process.exit(1);
}

/* ------------------------------------------------------------------ *
 * The control's rewrite, resolved against the REAL built bytes.
 * The minifier renames every local on each build, so the guard and the
 * match variable are captured out of the served chunk rather than typed.
 * ------------------------------------------------------------------ */
const AGG_RE = /(\w+)&&(\w+)\.jsxs\("div",\{className:"text-\[10px\] text-center text-muted-foreground",children:\[(\w+)\.aggFor/;
let controlChunk = null;
let controlSwaps = 0;

function rewriteAgg(src) {
  const m = src.match(AGG_RE);
  if (!m) return null;
  const [whole, guard, ns, row] = m;
  /* Exactly the pre Round 563 condition: only print an aggregate when
     something OTHER than the aggregate settled the tie. */
  return src.replace(whole, `${guard}&&${row}.decidedBy!=="aggregate"&&${ns}.jsxs("div",{className:"text-[10px] text-center text-muted-foreground",children:[${row}.aggFor`);
}

if (CONTROL === 'noagg') {
  /* Assert old in src before the edit, or refuse to run. */
  const assets = path.join(DIST, 'assets');
  for (const f of fs.readdirSync(assets)) {
    if (!f.startsWith('SoccerCareer-') || !f.endsWith('.js')) continue;
    const src = fs.readFileSync(path.join(assets, f), 'utf8');
    if (AGG_RE.test(src)) { controlChunk = f; break; }
  }
  if (!controlChunk) {
    console.error('playSoccerCareer control "noagg": RED before it started. No built SoccerCareer chunk contains the aggregate line, so the rewrite would change nothing and a green run would prove nothing.');
    process.exit(1);
  }
  console.log(`control "noagg": target chunk ${controlChunk}`);
}

server = spawn(process.execPath, [path.join(ROOT, 'scripts/lib/hostLikeServer.mjs'), DIST, String(PORT)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1200));

const browser = await chromium.launch({ args: ['--no-sandbox', '--no-proxy-server'] });
const consoleErrors = [];
const pageErrors = [];
/* Every database request the walk aborted itself, by exact URL, and how many
   resource lines were set aside because of them (check 6). */
const dbAborted = new Set();
let dbAbortCount = 0;
let ownAbortLines = 0;
/* The strayload control's address: aborted, never added to dbAborted. */
const STRAY_RE = /sc-walk-control\.invalid/;
const STRAY_URL = 'https://sc-walk-control.invalid/stray.json';
let strayAborts = 0;

/* MORE THAN ONE SEED, and this is not the check going soft.
   Measured on 2026-09-14 across four seeds: three reached a qualified
   campaign (in 2, 47 and 79 steps) and one played a full career to
   retirement without ever qualifying. That is the GAME being variable, not
   the site being broken: a career that never reaches a European club is a
   real career. Pinning one seed would make this harness a coin toss that
   goes red on a non-bug the first time an engine change shifts the seeded
   trajectory, which is exactly the mistake simAwardRaces made with three
   seasons and a max. So the question it asks is "can the walk reach a
   campaign at all", over a deterministic sequence of seeds derived from
   SEED, and it says how many it needed. */
const ATTEMPTS = Number(process.env.ATTEMPTS || (CONTROL === 'noreach' ? 1 : 4));

async function newSeededContext(seed) {
  const ctx = await browser.newContext({ viewport: { width: 430, height: 900 }, ignoreHTTPSErrors: true });
  await ctx.addInitScript(([s]) => {
    let t = s >>> 0;
    Math.random = () => {
      t = (t + 0x6D2B79F5) >>> 0;
      let x = Math.imul(t ^ (t >>> 15), 1 | t);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
    try { localStorage.setItem('cookie-consent', 'essential'); } catch { /* private mode */ }
    try { localStorage.removeItem('soccerCareerSave'); } catch { /* private mode */ }
  }, [seed]);

  /* No walk reaches production (standing rule since 2026-10-02). */
  await ctx.route(/supabase\.co/, r => { dbAborted.add(r.request().url()); dbAbortCount += 1; return r.abort(); });
  await fixtureFlagImages(ctx);
  if (CONTROL === 'strayload') {
    await ctx.route(STRAY_RE, r => { strayAborts += 1; return r.abort(); });
    await ctx.addInitScript(([u]) => {
      if (window.top !== window) return;
      addEventListener('load', () => { fetch(u).catch(() => {}); });
    }, [STRAY_URL]);
  }

  const page = await ctx.newPage();
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const url = m.location().url || '';
    const text = m.text();
    if (/Failed to load resource.*(?:ERR_FAILED|ERR_BLOCKED_BY_CLIENT)/.test(text) && dbAborted.has(url)) { ownAbortLines += 1; return; }
    consoleErrors.push(`${text.slice(0, 160)}${url ? ` (${url.slice(0, 100)})` : ''}`);
  });
  page.on('pageerror', e => pageErrors.push(String(e).slice(0, 200)));

  if (CONTROL === 'noagg') {
    await page.route('**/assets/SoccerCareer-*.js', async route => {
      const res = await route.fetch();
      const body = await res.text();
      const swapped = rewriteAgg(body);
      if (swapped && swapped !== body) { controlSwaps += 1; await route.fulfill({ response: res, body: swapped }); return; }
      await route.fulfill({ response: res, body });
    });
  }
  return { ctx, page };
}

console.log(`playSoccerCareer: base seed ${SEED}, era "${ERA}", up to ${ATTEMPTS} career(s) of ${MAX_STEPS} steps${CONTROL ? `, CONTROL=${CONTROL}` : ''}`);

/* ------------------------------------------------------------------ *
 * Character creation. Every one of these is required before the game
 * will start: the Begin button is disabled until the name, all three
 * selects AND a rolled potential are present, which is why a generic
 * sweep never got past this screen.
 * ------------------------------------------------------------------ */
async function pickCombo(page, triggerText, wanted) {
  const trigger = page.locator('[role="combobox"]', { hasText: triggerText }).first();
  await trigger.click();
  await page.waitForSelector('[role="option"]', { timeout: 8000 });
  const chosen = await page.evaluate(w => {
    const opts = [...document.querySelectorAll('[role="option"]')];
    const hit = opts.find(o => o.textContent.includes(w)) || opts[0];
    const label = hit.textContent.trim();
    hit.scrollIntoView();
    hit.click();
    return label;
  }, wanted);
  await page.waitForTimeout(400);
  return chosen;
}

async function createCareer(page) {
  await page.goto(BASE + '/soccer-career', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await answerConsent(page);
  await page.waitForSelector('input[placeholder*="player name"]', { timeout: 20000 });
  await page.fill('input[placeholder*="player name"]', 'Harness Tester');
  const nat = await pickCombo(page, 'Choose nationality', 'England');
  const pos = await pickCombo(page, 'Choose position', 'Striker');
  const era = await pickCombo(page, 'Choose era', ERA);
  say(`created ${nat} / ${pos} / ${era}`);
  await page.getByRole('button', { name: /Generate Starting Potential/ }).click();
  await page.waitForTimeout(2600);
  await page.getByRole('button', { name: /Begin Career/ }).click();
  await page.waitForTimeout(1800);
  return page.evaluate(() => {
    const raw = localStorage.getItem('soccerCareerSave');
    return raw ? JSON.parse(raw).phase : null;
  });
}

/* ------------------------------------------------------------------ *
 * The advance loop. The game is a chain of decision phases, so the walk
 * presses the most advancing action it can find and records any phase
 * it could not drive rather than stopping silently.
 * ------------------------------------------------------------------ */
/* Order matters, and the transfer entries are the difference between a walk
   that reaches European football and one that does not.

   The first version of this list ended with a generic 'Stay', which matched
   "Stay and fight for place", and had nothing matching "Leave on free
   transfer". So the walk chose to stay in every window, spent an entire
   career at West Ham (a Championship club since Round 560), and retired at 38
   having never qualified for anything: 213 steps, twelve phases, and the card
   this harness exists to check was never drawn once. The run went red on
   check 1 rather than passing, which is the whole reason check 1 is written
   as a coverage failure instead of a skip.

   A real player takes the move, asks out when nothing is on the table, and
   does not retire while he can still play. So the walk does too. */
const ACTIONS = [
  'Sign contract', 'Review contract', // review permanent offers before signing
  'Leave on free transfer', // take the move over the extension
  'Join Club',              // the other shape a transfer offer takes
  'Request transfer',       // no offers on the table means ask for them
  '💪 Not Done Yet',        // decline an early retirement suggestion
  /* Round 834: a won Ballon d'Or offers the speech in place of Continue, so
     with no match the fallback would click the first button on the page (a
     header or nav button), not the card. This speech has no gate, and the
     button is gone once it is given, so Continue is next. */
  '😭 Cry through',
  /* Round 1604: the season's social media card offers only its own actions
     (an emoji, then the label) and no Continue until one is taken, so with no
     entry here the fallback pressed the site's Menu button, then its Close,
     for the rest of the walk: 228 of 240 steps of seed 20260914 went round
     that loop (rc r1604-fx-diag), and no seeded career reached a campaign.
     The plainest post, and the cover offer it can lead to. */
  String.fromCodePoint(0x1F3CB, 0xFE0F) + 'Post training video',
  '✅ Accept: Become the Cover Star',
  'Next Year', 'Next Season', 'Continue', 'Sign Contract',
  'Accept', 'Confirm', 'Proceed', 'Next', 'Done', 'Close',
];
/* Round 1604: ^Menu$ is the site's own menu, and on a phone sized page the
   training ground button reads "🏋️Training..." and sits before the card, as
   do Derby history and the trophy count tiles. None of them is a step of the
   game, and as the fallback they trapped the walk: the Menu and Close loop
   above, then 226 of 240 steps opening and closing the training ground in
   front of a random event card whose choices (an emoji, then the label)
   match no entry (rc r1604-fx-walk, diag-a). With them skipped the fallback
   takes the card's first choice. */
const SKIP = /Retire|New Career|Report a problem|Light mode|Sound: |Cookie|Sign up|^Back$|^Menu$|Full attributes|Reject all|Essential only|^Accept all$|^Accept$|^Save choices$|^⏸$|^🏋️$|^🏋️Training|Derby history|^(🏆|⭐|🌍|🌐)\d|^📱/;

async function stepOnce(page) {
  return page.evaluate(async ([actions, skipSrc]) => {
    const skip = new RegExp(skipSrc);
    const save = () => { try { return JSON.parse(localStorage.getItem('soccerCareerSave') || '{}'); } catch { return {}; } };
    const before = save();
    const usable = [...document.querySelectorAll('button')]
      .filter(b => !b.disabled && b.textContent.trim() && !skip.test(b.textContent.trim()));
    let pick = null;
    for (const a of actions) { pick = usable.find(b => b.textContent.trim().startsWith(a)); if (pick) break; }
    if (!pick) pick = usable[0];
    /* Round 1604: a card still revealing (the Ballon d'Or's Continue comes in
       after a moment) can leave nothing to press, so a STUCK step waits as long
       as a press would rather than spending the step budget in a blink. */
    if (!pick) { await new Promise(r => setTimeout(r, 620)); return { phase: before.phase, age: before.age, action: 'STUCK' }; }
    const label = pick.textContent.trim().slice(0, 34);
    pick.click();
    await new Promise(r => setTimeout(r, 620));
    const after = save();
    const u = after.lastUCLResult;
    return {
      phase: before.phase, age: before.age, action: label,
      options: usable.map(b => b.textContent.trim().slice(0, 30)),
      qualified: !!(u && u.qualified && (u.matches || []).length),
      /* Round 1604: a tie settled on aggregate, the one case Round 563 fixed
         and the only one the noagg control can turn red. A campaign whose only
         tie went to extra time (seed 20260914 after the 1604 re-record) checks
         the card but leaves that control with nothing to fire on. */
      aggTie: !!(u && (u.matches || []).some(m => m.leg === 2 && m.aggFor !== undefined && m.decidedBy === 'aggregate')),
      retired: !!after.retired,
      cardMounted: !![...document.querySelectorAll('span,div')].find(e => e.textContent.trim() === '⭐ Champions League'),
    };
  }, [ACTIONS, SKIP.source]);
}

const stuckPhases = new Set();

async function playOneCareer(seed) {
  const { ctx, page } = await newSeededContext(seed);
  const started = await createCareer(page);
  if (!started) return { reached: false, steps: 0, phasesSeen: [], noStart: true, ctx, page };
  say(`career started in phase ${started}`);
  const trail = [];
  let reached = false;
  let steps = 0;
  for (; steps < MAX_STEPS; steps++) {
    const r = await stepOnce(page);
    trail.push(r);
    if (r.phase === 'transfer_window') say(`window @${r.age}: chose "${r.action}" from [${(r.options || []).join(' / ')}]`);
    if (r.action === 'STUCK') { stuckPhases.add(r.phase || 'unknown'); if (stuckPhases.size > 3) break; }
    if (r.retired) { say('the career retired before a campaign'); break; }
    if (r.qualified && r.aggTie && r.cardMounted) { reached = true; break; }
  }
  /* The campaign can exist while the card is not mounted, because some
     phases do not render it. Advance a little to bring it on screen. */
  if (!reached) {
    for (let extra = 0; extra < 12 && steps < MAX_STEPS; extra++, steps++) {
      const r = await stepOnce(page);
      trail.push(r);
      if (r.qualified && r.aggTie && r.cardMounted) { reached = true; break; }
      if (r.retired || r.action === 'STUCK') break;
    }
  }
  const phasesSeen = [...new Set(trail.map(t => t.phase).filter(Boolean))];
  say(`${steps} steps across ${phasesSeen.length} phases: ${phasesSeen.join(', ')}`);
  return { reached, steps, phasesSeen, ctx, page, seed };
}

let run = null;
const tried = [];
for (let i = 0; i < ATTEMPTS; i++) {
  const seed = (SEED + i * 7919) >>> 0;   // a fixed stride, so the sequence is deterministic
  say(`career attempt ${i + 1} of ${ATTEMPTS}, seed ${seed}`);
  const r = await playOneCareer(seed);
  tried.push(`${seed}:${r.reached ? `reached in ${r.steps}` : `${r.steps} steps, no campaign`}`);
  /* Keep the last page alive either way, so the health checks below can still
     say whether the walk failed because the page broke. */
  if (run && run.ctx) await run.ctx.close();
  run = r;
  if (r.reached) break;
}
const reached = !!(run && run.reached);
const page = run ? run.page : null;

console.log('\nThe walk');
check('1. the walk reached a qualified Champions League campaign', reached,
  reached
    ? `seed ${run.seed} after ${run.steps} steps, ${run.phasesSeen.length} distinct phases driven (attempts: ${tried.join('; ')})`
    : `no campaign on screen in ${tried.length} career(s): ${tried.join('; ')}. This is a coverage failure, not a pass: the card below was never checked.`);

/* ------------------------------------------------------------------ *
 * The card. The save says where to look, the DOM says what a player saw.
 * ------------------------------------------------------------------ */
let cardReport = null;
if (reached) {
  cardReport = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('soccerCareerSave'));
    const u = save.lastUCLResult;
    const lab = [...document.querySelectorAll('span,div')].find(e => e.textContent.trim() === '⭐ Champions League');
    const card = lab ? (lab.closest('div.bg-card') || lab.parentElement) : null;
    const text = card ? card.innerText.replace(/\s+/g, ' ') : '';
    const rows = card ? [...card.querySelectorAll('div')].map(d => d.innerText.replace(/\s+/g, ' ').trim()) : [];
    const byRound = {};
    for (const m of (u.matches || [])) {
      byRound[m.round] = byRound[m.round] || [];
      byRound[m.round].push(m);
    }
    const ties = Object.entries(byRound).map(([round, legs]) => {
      const first = legs.find(m => m.leg === 1);
      const second = legs.find(m => m.leg === 2);
      const twoLegged = !!(first && second && second.aggFor !== undefined);
      return {
        round, twoLegged,
        agg: twoLegged ? `${second.aggFor}-${second.aggAgainst}` : null,
        decidedBy: second ? second.decidedBy : (first ? first.decidedBy : null),
        firstHasBadge: !!(first && first.decidedBy !== undefined),
      };
    });
    return { text, rows, ties, result: u.result, legCount: (u.matches || []).length };
  });

  const twoLegged = cardReport.ties.filter(t => t.twoLegged);
  const missingAgg = twoLegged.filter(t => !cardReport.text.includes(`${t.agg} on aggregate`));
  /* Round 972 (Release AD) prints the knockout play-off as "Play-off", not its
     engine code "PO" (SoccerCareer.tsx: m.round === "PO" ? "Play-off" : m.round),
     so the leg labels are looked for under the name the card shows. Red since
     Release AD with every leg label present on screen. */
  const shownRound = r => (r === 'PO' ? 'Play-off' : r);
  const missingLegs = twoLegged.filter(t => !cardReport.text.includes(`${shownRound(t.round)} L1`) || !cardReport.text.includes(`${shownRound(t.round)} L2`));
  const firstLegBadged = cardReport.ties.filter(t => t.firstHasBadge);

  console.log('\nThe card a player actually saw');
  console.log(`      ${cardReport.text.slice(0, 260)}`);

  check('2. every two legged tie shows its aggregate on screen',
    twoLegged.length > 0 && missingAgg.length === 0,
    twoLegged.length === 0
      ? 'the campaign contained no two legged tie at all, so this checked nothing'
      : missingAgg.length === 0
        ? `${twoLegged.length} of ${cardReport.ties.length} ties are two legged and every one prints its aggregate (${twoLegged.map(t => `${t.round} ${t.agg} by ${t.decidedBy}`).join(', ')})`
        : `${missingAgg.length} tie(s) print no aggregate: ${missingAgg.map(t => `${t.round} should read "${t.agg} on aggregate" (settled by ${t.decidedBy})`).join('; ')}`);

  check('3. both legs of a two legged tie are labelled',
    twoLegged.length > 0 && missingLegs.length === 0,
    missingLegs.length === 0 ? `L1 and L2 present for all ${twoLegged.length}` : `missing a leg label: ${missingLegs.map(t => t.round).join(', ')}`);

  check('4. no first leg claims a result',
    firstLegBadged.length === 0,
    firstLegBadged.length === 0 ? 'a first leg wins nothing, and none claims to' : `${firstLegBadged.map(t => t.round).join(', ')} put a W or L on the first leg`);
}

/* ------------------------------------------------------------------ *
 * The page survived being played.
 * ------------------------------------------------------------------ */
const health = await page.evaluate(() => {
  const root = document.getElementById('root');
  return {
    rootLen: root ? root.innerText.trim().length : 0,
    boundary: /Something went wrong|went wrong on this page/i.test(document.body.innerText),
  };
});
console.log('\nThe page survived');
check('5. the error boundary never appeared and the root is not empty',
  !health.boundary && health.rootLen > 200,
  health.boundary ? 'the Round 544 boundary is on screen' : `root holds ${health.rootLen} characters`);
console.log(`      database requests the walk aborted itself: ${dbAbortCount}; their resource lines set aside: ${ownAbortLines}`);
const allErrors = [...consoleErrors, ...pageErrors];
const distinctErrors = [...allErrors.reduce((m, e) => m.set(e, (m.get(e) || 0) + 1), new Map())];
check('6. no console or page errors across the walk',
  allErrors.length === 0,
  allErrors.length
    ? `${allErrors.length} error(s), ${distinctErrors.length} distinct: ${distinctErrors.slice(0, 8).map(([e, n]) => `${n}x ${e}`).join(' | ')}${distinctErrors.length > 8 ? ` | and ${distinctErrors.length - 8} more` : ''}`
    : 'none');

if (stuckPhases.size) {
  console.log(`\n      phases the walk could not drive, named rather than hidden: ${[...stuckPhases].join(', ')}`);
}

await browser.close();
report();

function report() {
  console.log('');
  if (CONTROL) {
    const targets = CONTROL_TARGETS[CONTROL];
    const targeted = failed.filter(f => targets.some(t => f.startsWith(t)));
    const stray = failed.filter(f => !targets.some(t => f.startsWith(t)));
    if (CONTROL === 'noagg' && controlSwaps === 0) {
      console.error('control "noagg": no served chunk was rewritten, so the swap changed nothing and this run proves nothing.');
      stop(1);
    }
    if (CONTROL === 'noagg') console.log(`control "noagg": ${controlSwaps} served response(s) rewritten`);
    if (CONTROL === 'strayload' && strayAborts === 0) {
      console.error('control "strayload": no page fetched the stray address, so the control changed nothing and this run proves nothing.');
      stop(1);
    }
    if (CONTROL === 'strayload') console.log(`control "strayload": ${strayAborts} stray request(s) aborted outside the walk's own list`);
    if (targeted.length === 0) {
      console.error(`control "${CONTROL}": the targeted check stayed green, so it is not measuring what it claims to.`);
      stop(1);
    }
    if (stray.length > 0) {
      console.error(`control "${CONTROL}": other checks went red too, so the control is not isolated: ${stray.join('; ')}`);
      stop(1);
    }
    console.log(`control "${CONTROL}": exactly the targeted check went red, the check works`);
    stop(0);
  }
  console.log(`${checksRun} checks, ${failed.length} failed`);
  if (failed.length) { failed.forEach(f => console.log('  - ' + f)); stop(1); }
  console.log('ALL SOCCER CAREER WALK CHECKS PASSED');
  stop(0);
}
