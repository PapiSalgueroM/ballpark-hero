// TZ=UTC node scripts/qa/clubManagerLoanSellOn.mjs [--browser] [--webkit]
// Only the outstanding 20% clause is supplied. Play a season on the same
// signed option, then compare two seeded summers with the same no-clause save.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import '@/lib/clubManagerTactics';
    export * as cm from './src/lib/clubManager';
    export { seasonSellOnIncome } from './src/lib/clubManagerSellOns';
    export { summerFinanceQuote } from './src/lib/clubManagerSummerForecast';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const { cm } = game;
const reload = state => cm.loadCareer(JSON.stringify(state));
const round = number => Math.round(number * 1e8) / 1e8;
let tick = Date.UTC(2026, 7, 1);
Date.now = () => tick++;
let seed = 2;
Math.random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const villa = cm.beginLeagueCoachSeason(cm.startCareer('Aston Villa', 'now', undefined, undefined, undefined, undefined, {
  championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
  worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true, exactSaleBalance: 1, exactTransferCosts: 1,
}));
const player = villa.squad.find(p => p.name === 'Amadou Onana');
const share = { club: 'Fulham', pct: 20 };
player.sellOnOwed = share;
const lent = reload(cm.loanOutPlayer(villa, player.id, 'Everton'));
const loan = career => career.loanedOut.find(l => l.player.id === player.id);
const owned = career => career.squad.find(p => p.id === player.id);
const registered = career => game.worldRosterView(career).records.find(r => r.player.name === player.name);
assert.equal(loan(lent).optionFee, 37.8);
assert.equal(loan(lent).fee, 2.6);
assert.deepEqual(loan(lent).player.sellOnOwed, share);
assert.equal(lent.sellOnReceipts, undefined);
let state = game.turnOnNoSack(lent);
let weeks = 0;
for (; weeks < 160; weeks++) {
  const step = cm.playNextEntry(state, { skipHalftime: true });
  assert(!step.blocked);
  state = step.state;
  if (step.kind === 'seasonOver') break;
}
assert(weeks > 30 && weeks < 160);
const end = reload(cm.finishSeason(state).state);
const before = JSON.stringify(end);
const other = reload(end);
delete loan(other).player.sellOnOwed;
function advance(source, i = 16, club) {
  Math.random = game.keyedRng('loan exercise ' + i);
  return reload(cm.startNextSeason(reload(source), club));
}
const sold = advance(end);
const plain = advance(other);
const finish = end.pendingSummary.position;
const quote = game.summerFinanceQuote(end, finish, undefined, player.id);
const fullQuote = game.summerFinanceQuote(other, finish, undefined, player.id);
assert.equal(fullQuote.loanOptionIncome, 37.8);
assert.equal(plain.summerBudget.loanOptionIncome, 37.8);
assert.equal(registered(sold).owner, 'Everton');
assert.equal(registered(sold).player.sellOnOwed, undefined);
assert.equal(owned(sold), undefined);
const history = sold.transferLog.filter(l => l.name === player.name && l.to === 'Everton' && !l.loan);
assert.equal(history.length, 1);
assert.equal(history[0].fee, 37.8);
console.log('Onana after', weeks, 'weeks, gross', history[0].fee, 'forecast', quote.loanOptionIncome,
  'paid', sold.summerBudget.loanOptionIncome, 'delta', round(sold.budget - plain.budget));
assert.equal(sold.summerBudget.loanOptionIncome, 30.2);
assert.equal(quote.loanOptionIncome, 30.2);
assert.equal(round(sold.budget - plain.budget), -7.6);
assert.equal(round(quote.opening - fullQuote.opening), -7.6);
assert.equal(plain.sellOnReceipts, undefined);
assert.equal(sold.sellOnReceipts.length, 1);
const [row] = sold.sellOnReceipts;
assert.deepEqual({ ...row, id: '' }, { id: '', version: 1, season: 2, week: 0, via: 'option', player: player.name,
  seller: 'Aston Villa', buyer: 'Everton', recipient: 'Fulham', gross: 37.8, percent: 20, amount: 7.6 });
assert.equal(game.seasonSellOnIncome(sold), 0);
assert.deepEqual(reload(sold).sellOnReceipts, sold.sellOnReceipts);
const decline = advance(end, 1);
assert.deepEqual(owned(decline).sellOnOwed, share);
assert.equal(decline.sellOnReceipts, undefined);
assert.equal(decline.summerBudget.loanOptionIncome, undefined);
const recall = cm.recallLoanedPlayer(lent, player.id);
assert.deepEqual(owned(recall).sellOnOwed, share);
assert.equal(recall.sellOnReceipts, undefined);
console.log('No payment on loan, recall or return. Exactly one on purchase.');
const invalid = reload(end);
loan(invalid).player.sellOnOwed.pct = 101;
assert.equal(game.summerFinanceQuote(invalid, finish, undefined, player.id), null);
const home = advance(invalid);
assert(owned(home));
assert.equal(home.summerBudget.loanOptionIncome, undefined);
assert.equal(home.sellOnReceipts, undefined);
const moving = advance(end, 16, 'Fulham');
const movingPlain = advance(other, 16, 'Fulham');
assert.equal(moving.clubName, 'Fulham');
assert.equal(moving.budget, movingPlain.budget);
assert.equal(registered(moving).owner, 'Everton');
assert.deepEqual(moving.sellOnReceipts, sold.sellOnReceipts);
assert.equal(game.seasonSellOnIncome(moving), 7.6);
assert.equal(game.seasonSellOnIncome(movingPlain), 0);
assert.equal(JSON.stringify(end), before);
console.log('Malformed clause refused. Fulham received £7.6m without changing the joining budget.');

async function checkLoan(browser, origin, width, height, source, view) {
  const key = cm.SAVE_KEY;
  const touch = width === 320;
  const press = el => touch ? el.tap() : el.click();
  const engine = browser.browserType().name();
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch,
    isMobile: touch, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin
    && route.request().method() === 'GET' ? route.continue() : route.abort());
  await context.addInitScript(({ key, save, origin }) => {
    if (window !== top || location.origin !== origin || localStorage.getItem(key)) return;
    localStorage.setItem('cookie-consent', 'essential');
    localStorage.setItem(key, save);
  }, { key, save: JSON.stringify(source), origin });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  try {
    await page.goto(origin + '/club-manager');
    for (let visit = 1; visit <= 2; visit++) {
      if (visit > 1) await page.reload();
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await press(page.locator('[data-cm-hub-tiles]').getByText('Finances', { exact: true }));
      const title = view === 'loan' ? 'Summer budget forecast' : 'Sell-on payments';
      await press(page.getByText(title, { exact: true }));
      const area = page.getByRole('region', { name: title, exact: true });
      let focus = area;
      if (view === 'loan') {
        const select = area.getByLabel(/Loan sale comparison/);
        await area.getByText(/Fulham get £7,600,000. You keep £30,200,000./).waitFor();
        assert((await area.innerText()).includes('Fulham get £7,600,000. You keep £30,200,000.'));
        if (await area.getByRole('checkbox', { name: /Amadou Onana/ }).count()) {
          await press(area.getByRole('checkbox', { name: /Amadou Onana/ }));
        } else {
          await select.selectOption(player.id);
        }
        focus = area.getByText(/you get £30,200,000/);
        await focus.waitFor();
        assert((await area.innerText()).includes('Everton · £37,800,000'));
        assert((await focus.innerText()).includes('Fulham get £7,600,000 (20%), so you get £30,200,000.'));
        assert.equal(await select.evaluate(el => el.options[el.selectedIndex].text), 'Amadou Onana');
      } else {
        const statement = await area.innerText();
        for (const part of ['Amadou Onana', 'Aston Villa', '7,600,000', 'Fulham', 'Everton', '37,800,000', '20%', 'make the loan permanent']) {
          assert(statement.includes(part), statement);
        }
      }
      await focus.evaluate(el => el.scrollIntoView({ block: 'center' }));
      assert(await area.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + engine + '-' + width + '-' + view + visit + '.png' });
      const loaded = cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
      assert.equal(loaded.budget, source.budget);
      assert.deepEqual(loaded.sellOnReceipts, source.sellOnReceipts);
      console.log('PASS', engine, width, view, visit, 'budget', loaded.budget);
    }
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
if (process.argv.includes('--browser')) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [width, height] of [[320, 568], [1300, 609]]) {
      await checkLoan(browser, origin, width, height, lent, 'loan');
      await checkLoan(browser, origin, width, height, sold, 'purchase');
    }
  } finally {
    await browser.close();
  }
}
