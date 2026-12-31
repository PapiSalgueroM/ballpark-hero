// One ordinary signing in each era. The third opening must contain no repeat bill.
import assert from 'node:assert/strict';
import { historicalRules } from './clubManagerEraContinuity.mjs';

export function checkSplitPayments({ game, storage, reopen, seasonEnd, checkTable }) {
  const { cm, summerFinanceQuote, transferInstalmentDesk, seasonTransferInstalmentSpend, transferInstalmentReceipts } = game;
  const rules = { ...historicalRules, exactSaleBalance: 1, exactTransferCosts: 1 };
  const stats = { reloads: 0, peakChars: 0 };
  const reload = state => {
    const next = reopen(state, stats);
    assert.deepEqual(next.transferInstalments, state.transferInstalments);
    return next;
  };
  const kickoff = state => game.openTrainingYear(cm.beginLeagueCoachSeason({...state, worldRatingSeason: state.season}));
  for (const [year, club, later] of [[2005, 'Borussia Dortmund', 0.5], [2010, 'Juventus', 1],
    [2015, 'Barcelona', 1.5], [2020, 'Lyon', 1]]) {
    const era = 'era' + year;
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('deferred signing|' + club + '|' + era);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const start = game.turnOnNoSack(kickoff(cm.startCareer(club, era, undefined, undefined, undefined, undefined, rules)));
    const targets = game.marketForMe(start, cm.marketForScreen(start))
      .filter(p => p.club !== club && p.price >= 4 && p.price <= start.budget / 2 && !cm.doorRefusal(start, p, 'talk'))
      .sort((a, b) => a.price - b.price);
    assert.ok(targets.length, club);
    const open = cm.startNegotiation(start, targets[0]);
    const fee = Math.round((open.negotiation.theirAsk - 2) * 10) / 10;
    const offered = cm.makeOffer(open, fee, { addOn: 2, guaranteedNextSummer: true, secondSummer: later });
    assert.equal(offered.negotiation.phase, 'terms', club);
    const terms = reload(offered);
    assert.equal(terms.transferInstalments, undefined);
    const want = terms.negotiation.terms.want;
    let current = reload(cm.offerTerms(terms, want));
    assert.equal(Math.round(current.budget * 1e8), Math.round(start.budget * 1e8) - Math.round((fee + want.bonus) * 1e8));
    const liabilities = transferInstalmentDesk(current);
    const key = liabilities[0].worldKey;
    assert.ok(key, club + ' needs a stable registration');
    assert.equal(liabilities[1].worldKey, key);
    // Untouched historical squads still use the roster data. The permanent
    // key is materialised on the first transfer, with the original season.
    const registered = (s, team) => cm.worldRosterFor(s, team).filter(p =>
      (p.worldRosterKey ?? JSON.stringify([era, team, p.n, p.p, year - p.a, p.since ?? null])) === key);
    const source = registered(terms, targets[0].club);
    assert.deepEqual(source.map(p => [p.n, p.p, p.a]), [[targets[0].name, targets[0].position, targets[0].age]]);
    assert.equal(registered(terms, targets[0].club).length, 1);
    assert.equal(terms.squad.filter(p => p.worldRosterKey === key).length, 0);
    assert.equal(registered(current, targets[0].club).length, 0);
    assert.equal(current.squad.filter(p => p.worldRosterKey === key).length, 1);
    assert.equal(game.worldRosterOwner(current, key), club);
    assert.equal(cm.offerTerms(current, want), null);
    assert.deepEqual(liabilities.map(r => [r.player, r.seller, r.due.season, r.amount, r.paid]), [
      [targets[0].name, targets[0].club, 3, later, 0], [targets[0].name, targets[0].club, 2, 2 - later, 0],
    ]);
    const openings = [];
    for (const amount of [2 - later, later, 0]) {
      const outcome = seasonEnd(current);
      checkTable(outcome);
      const end = reload(outcome.state);
      const forecast = summerFinanceQuote(end, outcome.summary.position);
      assert.equal(forecast.guaranteesDue, amount);
      assert.equal(forecast.laterGuarantees, end.season === 1 ? later : 0);
      const next = reload(kickoff(cm.startNextSeason(end)));
      assert.equal(next.clubName, club);
      assert.equal(next.budget, forecast.opening);
      assert.equal(seasonTransferInstalmentSpend(next), amount);
      const payments = transferInstalmentDesk(next).flatMap(r => r.payments).sort((a, b) => a.season - b.season);
      assert.deepEqual(payments, [{season: 2, week: 0, amount: 2 - later}, {season: 3, week: 0, amount: later}]
        .filter(payment => payment.season <= next.season));
      const seller = transferInstalmentReceipts(next, targets[0].club);
      assert.equal(seller.thisSeason, amount);
      assert.equal(seller.received, next.season === 2 ? 2 - later : 2);
      assert.equal(seller.scheduled, next.season === 2 ? later : 0);
      assert.equal(seller.due, 0);
      assert.deepEqual(seller.receipts.map(({ season, week, amount }) => ({ season, week, amount })).reverse(), payments);
      assert.ok(seller.receipts.every(r => r.buyer === club && r.player === targets[0].name));
      openings.push(next.budget);
      current = next;
    }
    console.log('Two-summer purchase', year, club, targets[0].name, fee, want.bonus, 2 - later, later, openings);
  }
  assert.equal(stats.reloads, 32);
  console.log('Two-summer agreement checks', stats);
}

// Both budgets come from genuine appointments. Recreate each one without
// the agreement to distinguish a debit from a receipt already collected.
export function sellerHandover({ game, storage, reopen }) {
  const { cm, joinClubNow, transferInstalmentReceipts, settleTransferInstalments } = game;
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  storage.clear();
  const stats = { reloads: 0, peakChars: 0 };
  const reload = s => reopen(s, stats);
  function seed(n) {
    Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  function closeSeason(state) {
    for (let i = 0; i < 120 && state.week < state.calendar.length; i++) {
      seed(33652 + Math.imul(i, 2654435761));
      state = cm.playNextEntry(state, { skipHalftime: true }).state;
    }
    assert.equal(state.week, state.calendar.length);
    seed(33955);
    return cm.finishSeason(state).state;
  }
  function apply(state, target) {
    let submitted;
    for (let i = 1; i <= 160; i++) {
      seed(Math.imul(i, 2654435761));
      const applied = cm.applyForJob(state, target);
      if (applied?.jobHunt?.open?.roll < 0.05) { submitted = applied; break; }
    }
    assert.ok(submitted, 'Cannot apply to ' + target);
    for (let i = 0; i < 10 && submitted.jobHunt?.open?.status === 'pending'; i++) {
      seed(300 + i);
      submitted = cm.playNextEntry(submitted, { skipHalftime: true }).state;
    }
    assert.equal(submitted.jobHunt.open.status, 'accepted');
    const control = structuredClone(submitted);
    delete control.transferInstalments;
    seed(241);
    const baseline = joinClubNow(control);
    seed(241);
    const hired = reload(joinClubNow(submitted));
    assert.equal(Math.round((baseline.budget - hired.budget) * 1e8), target === 'Real Betis' ? 0 : 300000000);
    assert.equal(hired.clubName, target);
    return hired;
  }
  const rules = { championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true,
    inSeasonRatings: true, worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true };
  seed(1974);
  const start = cm.beginLeagueCoachSeason(cm.startCareer('Aston Villa', 'now', undefined, undefined, undefined, undefined, rules));
  const target = cm.buildMarket(start).find(p => p.name === 'Abde Ezzalzouli');
  seed(516);
  const open = cm.startNegotiation(start, target);
  seed(7345);
  const offer = cm.makeOffer(open, 27.8, { addOn: 5, guaranteedNextSummer: true, secondSummer: 3 });
  seed(511);
  const signed = cm.offerTerms(offer, offer.negotiation.terms.want);
  const end = closeSeason(reload(signed));
  seed(1013904226);
  const buyer = reload(cm.startNextSeason(end));
  const seller = apply(buyer, 'Real Betis');
  const second = closeSeason(seller);
  seed(1013904226);
  const later = reload(cm.startNextSeason(second));
  const back = apply(later, 'Aston Villa');
  const paid = apply(back, 'Real Betis');

  const totals = state => {
    const statement = transferInstalmentReceipts(state, 'Real Betis');
    assert.ok(statement.receipts.every(p => p.player === target.name && p.buyer === 'Aston Villa'));
    const record = JSON.stringify([state.budget, state.transferInstalments]);
    settleTransferInstalments(state, { season: state.season, week: state.week });
    assert.equal(JSON.stringify([state.budget, state.transferInstalments]), record);
    assert.deepEqual(transferInstalmentReceipts(reload(state), 'Real Betis'), statement);
    return [statement.received, statement.thisSeason, statement.due, statement.scheduled];
  };
  assert.deepEqual(totals(buyer), [2, 2, 0, 3]);
  assert.deepEqual(totals(seller), [2, 2, 0, 3]);
  assert.deepEqual(totals(later), [2, 0, 3, 0]);
  assert.deepEqual(totals(back), [5, 3, 0, 0]);
  assert.deepEqual(totals(paid), [5, 3, 0, 0]);
  assert.deepEqual(transferInstalmentReceipts(paid).receipts.map(p => [p.season, p.week, p.amount]), [[3, back.week, 3], [2, 0, 2]]);
  console.log('Villa to Betis, back and back again', back.week, stats);
  return { seller, later, paid };
}

export async function inspectReceipts(key, cases) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await chromium.launch();
  try {
    for (const [label, width, height, amounts] of [
      ['seller', 320, 568, [2, 2, 0, 3]], ['later', 320, 568, [2, 0, 3, 0]],
      ['paid', 320, 568, [5, 3, 0, 0]], ['paid', 1408, 791, [5, 3, 0, 0]],
    ]) {
      const state = cases[label];
      const touch = width === 320;
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block' });
      const page = await context.newPage();
      const errors = [];
      const press = async node => {
        await node.waitFor();
        await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await node.tap(); else await node.press('Enter');
      };
      try {
        page.on('pageerror', err => errors.push(err.message));
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        await context.addInitScript(({ key, raw }) => {
          if (localStorage.getItem(key) !== null) return;
          localStorage.setItem('cookie-consent', 'essential');
          localStorage.setItem(key, raw);
        }, { key, raw: JSON.stringify(state) });
        const resume = async () => {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career' }));
          await page.getByTestId('cm-show-slots').waitFor();
          const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
          assert.equal(saved.clubName, 'Real Betis');
          assert.equal(saved.budget, state.budget);
          assert.deepEqual(saved.transferInstalments, state.transferInstalments);
        };
        await resume();
        await press(page.locator('[data-cm-hub-tiles] button').filter({hasText: 'Finances'}));
        await press(page.locator('summary').filter({hasText: 'Transfer instalments'}));
        const statement = page.getByRole('region', { name: 'Seller receipts' });
        await press(statement.locator('summary'));
        assert.deepEqual(await statement.locator('dd').allTextContents(), amounts.map(n => '£' + (n * 1e6).toLocaleString('en-GB')));
        assert.equal(await statement.locator('li').count(), label === 'paid' ? 2 : 1);
        assert.match(await statement.innerText(), /£2,000,000 from Aston Villa for Abde Ezzalzouli/);
        if (label === 'paid') assert.match(await statement.innerText(), /£3,000,000 from Aston Villa for Abde Ezzalzouli/);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await statement.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/betis-' + label + '-' + width + '.png' });
        await resume();
        assert.deepEqual(errors, []);
        console.log('Seller receipts', label, width, amounts, 'resumed');
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
