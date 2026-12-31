// TZ=UTC PORT=4173 [PRIOR_PORT=4174] node scripts/qa/clubManagerLoanMarket.mjs [--webkit]
// Reconstruct the 26 Dec report from play. No edited table, budget or listings.
import { chromium, webkit } from '../lib/playwrightLoader.mjs';
import { join } from 'node:path';
import { modernOpening } from './clubManagerOpeningInjuries.mjs';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { marketForMe } from './src/lib/clubManagerDifficulty';
    export * as cm from './src/lib/clubManager';
    export { clubManagerSeasonReport } from './src/lib/clubManagerSeasonReport';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { openTrainingYear } from './src/lib/clubManagerTrainingHistory';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm } = game;
await game.ensureAllEraRosters();

function thirdSeason(seed, club) {
  let now = Date.UTC(2026, 7, 1);
  Date.now = () => now++;
  Math.random = game.keyedRng('free-agent-report|' + seed);
  let state = modernOpening(game, club);
  for (let year = 1; year <= 2; year++) {
    for (const p of [...state.squad].sort((a, b) => b.rating - a.rating)) {
      if (p.rating >= 80 && p.contractYears === 1) state = cm.renewContract(state, p.id) ?? state;
    }
    for (let i = 0; ; i++) {
      assert.ok(i < 150, 'Season never ended');
      const squad = cm.withUpcomingMatchAvailability(state).squad;
      const xiIds = cm.autoPickXI(squad, cm.FORMATIONS[state.formationIndex], true);
      const result = cm.playNextEntry({ ...state, xiIds }, { skipHalftime: true });
      assert.ok(!result.blocked, result.blocked);
      state = result.state;
      if (result.kind === 'seasonOver') break;
    }
    state = game.openTrainingYear(cm.startNextSeason(cm.finishSeason(state).state));
  }
  return state;
}

function report(state) {
  return game.clubManagerSeasonReport({ phase: 'hub', career: state, slots: [], saveFailed: false, saveMoved: false });
}

function advance(s) {
  const squad = cm.withUpcomingMatchAvailability(s).squad;
  const xiIds = cm.autoPickXI(squad, cm.FORMATIONS[s.formationIndex], true);
  const result = cm.playNextEntry({ ...s, xiIds }, { skipHalftime: true });
  assert.ok(!result.blocked, result.blocked);
  assert.notEqual(result.kind, 'seasonOver');
  return result.state;
}

const s0 = thirdSeason(40, 'Real Madrid');
let tick = Date.UTC(2028, 7, 1);
Date.now = () => tick++;
Math.random = game.keyedRng('loan-window|117');
let s = s0;
while (report(s).week < 29) s = advance(s);
const offers = game.marketForMe(s, cm.marketForScreen(s)).sort((a,b) => b.rating - a.rating);
const available = offers.filter(p => !cm.doorRefusal(s, p, 'loan'));

const { startYear, promotion, automaticDropBoundary, ...reported } = report(s);
// This local start also records the Segunda exchange. The old report had
// no drop boundary, and provided no club, balance or player identity.
assert.deepEqual(reported, {
  phase: 'hub', save: { writeWarning: false, moved: false, restoredCheckpoint: false, slot: 'available' },
  competition: 'La Liga', season: 3, week: 29, leagueMatchesPlayed: 19, leagueMatchesRemaining: 19,
  rank: 1, points: 50, goalDifference: 35,
  review: { season: 2, rank: 1, points: 99, outcome: null, nextLeague: 'La Liga' },
});
assert.equal(s.transferWindow, 'january');
assert.equal(s.windowWeeksLeft, 3);
assert.equal(cm.activeLoans(s), 0);
assert.ok(available.length > 100 && offers.indexOf(available[0]) >= 50);
console.log('January', offers.length, 'listings', available.length, 'loans. First rank', offers.indexOf(available[0]) + 1);
const [first, second, extra] = available;
const one = cm.loanIn(s, first);
const two = cm.loanIn(one, second);
assert.equal(cm.loanIn(two, extra), null);
const deals = [
  { player: first, expected: one, fee: 1.5, option: undefined, early: 0.8 },
  { player: second, expected: two, fee: 1.8, option: 25.6, early: 0.9 },
];
const key = cm.SAVE_KEY;
const save = JSON.stringify(cm.trimCareer(s));
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});

async function check(width, height, prior = false) {
  const origin = 'http://127.0.0.1:' + Number(prior ? process.env.PRIOR_PORT : process.env.PORT || 4173);
  const touch = width === 360;
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block',
    hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1, reducedMotion: 'reduce' });
  const errors = [];
  const page = await context.newPage();
  try {
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ origin, key, save }) => {
      if (window !== window.top || location.origin !== origin || sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', 'yes');
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem(key, save);
    }, { origin, key, save });
    page.setDefaultTimeout(30000);
    page.on('pageerror', err => errors.push(String(err)));
    const press = async el => touch ? el.tap() : el.press('Enter');
    const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const rows = page.locator('[data-market-result]');
    const filter = page.getByRole('button', { name: 'Loans only', exact: true });
    const loan = rows.getByRole('button', { name: /^Loan / });
    const shot = async name => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.SHOTS) await page.screenshot({
        path: join(process.env.SHOTS, 'loans-' + name + '-' + engine.name() + '-' + width + '.png'),
      });
    };
    async function open() {
      if (page.url() === 'about:blank') await page.goto(origin + '/club-manager');
      else await page.reload();
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
      await rows.nth(49).waitFor();
    }
    await open();
    assert.equal(await rows.count(), 50);
    assert.equal(await loan.count(), 0);
    if (prior) {
      assert.equal(await filter.count(), 0);
      console.log(engine.name(), width, 'prior build, zero loans on page one');
      return;
    }
    let budget = s.budget;
    for (const [i, { player, expected, fee, option, early }] of deals.entries()) {
      const before = await saved();
      assert.equal(before.budget, budget);
      await press(filter);
      await loan.first().waitFor();
      assert.equal(await filter.getAttribute('aria-pressed'), 'true');
      assert.equal(await loan.count(), 50);
      assert.equal(await rows.first().locator('[data-market-name]').textContent(), player.name);
      const terms = (option ? 'Buy option ' + cm.money(option, s) : 'No buy option') + ' · Early return ' + cm.money(early, s);
      assert.ok((await rows.first().innerText()).includes(terms), terms);
      assert.ok((await loan.first().textContent()).includes(cm.money(fee, s)));
      assert.deepEqual(await saved(), before);
      await loan.first().evaluate(b => b.scrollIntoView({ block: 'center' }));
      await shot('offer' + (i + 1));
      await press(loan.first());
      budget = Math.round((budget - fee) * 100) / 100;
      await page.waitForFunction(({ key, budget }) => JSON.parse(localStorage.getItem(key)).budget === budget, { key, budget });
      assert.equal((await saved()).squad.length, expected.squad.length);
      await open();
      const restored = await saved();
      assert.equal(restored.budget, budget);
      assert.equal(cm.activeLoans(restored), i + 1);
      for (const deal of deals.slice(0, i + 1)) {
        const additions = restored.squad.filter(p => p.name === deal.player.name);
        assert.equal(additions.length, 1);
        const [added] = additions;
        assert.ok(added.onLoan);
        assert.equal(added.loanFrom, deal.player.club);
        assert.equal(added.loanBreakFee, deal.early);
        assert.equal(added.loanOptionFee, deal.option);
      }
      console.log(engine.name(), width, player.name, 'after reload', restored.budget, 'option', option, 'early', early);
    }
    await press(filter);
    await page.getByText(/No loan spots left. Open Sell/).waitFor();
    assert.equal(await rows.count(), 0);
    assert.equal(await loan.count(), 0);
    await filter.evaluate(b => b.scrollIntoView({ block: 'center' }));
    await shot('limit');
    assert.equal((await saved()).budget, budget);
    assert.deepEqual(errors, []);
  } catch (err) {
    console.error('Page errors', errors.slice(0, 3));
    throw err;
  } finally { await context.close(); }
}

try {
  if (process.env.PRIOR_PORT) await check(360, 377, true);
  await check(360, 377);
  await check(1300, 609);
} finally { await browser.close(); }
