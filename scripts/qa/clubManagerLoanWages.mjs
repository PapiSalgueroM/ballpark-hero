// TZ=UTC node scripts/qa/clubManagerLoanJobs.mjs --wages [--browser] [--webkit]
// Run the regular calendar. The job harness supplies accepted offers only.
// Keep the weekly wages separate from any paid, non-refundable loan fees.
import assert from 'node:assert/strict';

export async function checkLoanWages({ game, reload, join }) {
  const { cm, loanWageAdjustment, extensionBalance } = game;
  const parent = 'Nottingham Forest', club = 'Everton', name = 'Ibrahim Sangaré';
  const player = s => s.squad.find(p => p.name === name);
  const move = (s, c) => reload(join(reload(s), c, 'Premier League'));
  const bill = cm.wageBill;
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' != ' + b);
  const previous = { now: Date.now, random: Math.random };
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('incoming loan|now|0');
  const start = game.turnOnNoSack(cm.startCareer(club, 'now', undefined, undefined, undefined, undefined,
    { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
  const card = cm.marketForScreen(start).find(p => p.name === name && p.club === parent);
  const [quarter, half] = cm.loanWageQuotes(start, card);
  assert.deepEqual([quarter.fee, half.fee, half.parentWage], [1.8, 2.1, 13]);
  const signed = reload(cm.loanIn(start, card, true, half.quote));
  close(start.budget - signed.budget, 2.1);
  const key = player(signed).worldRosterKey;
  const assignment = (s, paid) => {
    const row = s.loanExtensions.find(r => r.key === key);
    assert.equal(row.wage, 27);
    assert.equal(row.parentWage, 13);
    assert.equal(row.ended, undefined);
    assert.equal(game.worldRosterOwner(s, key), parent);
    assert.equal(s.squad.filter(p => p.name === name).length, Number(s.clubName === club));
    assert.equal(s.loanedOut.filter(l => l.player.name === name).length, Number(s.clubName === parent));
    assert.equal(loanWageAdjustment(s), s.clubName === club ? -13 : s.clubName === parent ? 13 : 0);
    if (s.clubName === club) {
      assert.equal(player(s).wage, 27);
      assert.equal(player(s).worldRosterKey, key);
      assert.equal(bill(s) - bill({ ...s, loanExtensions: [], squad: s.squad.filter(p => p.name !== name) }), 14);
    }
    close(extensionBalance(s, parent, 0), paid);
    close(extensionBalance(s, club, 0), -paid);
  };
  assert.equal(bill(signed) - bill(start), 14);
  assignment(signed, 2.1);
  const calendar = (s, stop, paid) => {
    let state = s;
    for (let i = 0; i < 160; i++) {
      const available = cm.withUpcomingMatchAvailability(state).squad;
      const xiIds = cm.autoPickXI(available, cm.FORMATIONS[state.formationIndex], true);
      const step = cm.playNextEntry({ ...state, xiIds }, { skipHalftime: true });
      assert.ok(!step.blocked, step.blocked);
      state = step.state;
      assignment(state, paid);
      const date = game.isoDate(game.entryDatesOf(state)[state.week - 1]);
      if (stop === 'summer' ? step.kind === 'seasonOver' : stop === 'winter' ? state.transferWindow === 'january'
        : date.slice(5, 7) === '03') {
        const resumed = reload(state);
        assignment(resumed, paid);
        assert.equal(bill(resumed), bill(state));
        assert.equal(resumed.budget, state.budget);
        console.log(date, stop, state.season, player(state).apps, 'apps, wage', player(state).wage, 'split 14/13, paid', paid);
        return resumed;
      }
      assert.notEqual(step.kind, 'seasonOver');
    }
    throw new Error('Missing checkpoint ' + stop);
  };
  const winter = calendar(signed, 'winter', 2.1);
  const p = player(winter);
  const offer = cm.loanExtensionOffer(winter, p);
  assert.ok(offer.quote, offer.reason);
  if (process.argv.includes('--browser')) {
    const atParent = move(signed, parent);
    Date.now = previous.now;
    Math.random = previous.random;
    return wagesInBrowser({ start, winter, atParent, cm, name, player, card, half, offer });
  }
  const renewed = reload(cm.requestLoanExtension(winter, p.id, offer.quote));
  const paid = 2.1 + offer.fee;
  close(winter.budget - renewed.budget, offer.fee);
  assert.equal(cm.requestLoanExtension(renewed, p.id, offer.quote), null);
  assignment(renewed, paid);
  const march = calendar(renewed, 'march', paid);
  const summer = calendar(march, 'summer', paid);
  const second = reload(cm.startNextSeason(cm.finishSeason(summer).state));
  assignment(second, 0);
  const march2 = calendar(second, 'march', 0);
  const end = calendar(march2, 'summer', 0);
  const third = reload(cm.startNextSeason(cm.finishSeason(end).state));
  assert.equal(third.season, 3);
  assert.equal(loanWageAdjustment(third), 0);
  assert.equal(player(third), undefined);
  assert.equal(third.loanExtensions.some(r => r.key === key), false);
  const atParent = move(signed, parent);
  assignment(atParent, 2.1);
  const away = atParent.loanedOut.find(l => l.player.name === name);
  const recalled = reload(cm.recallLoanedPlayer(atParent, away.player.id));
  assert.equal(bill(recalled) - bill(atParent), 14);
  assert.equal(loanWageAdjustment(recalled), 0);
  assert.equal(player(recalled).wage, 27);
  close(extensionBalance(recalled, parent, 0), 2.1 - away.recallFee);
  for (const [s, fees] of [[march, paid], [march2, 0]]) {
    const other = move(s, 'Arsenal');
    assignment(other, fees);
    const forest = move(other, parent);
    assignment(forest, fees);
    assignment(move(forest, club), fees);
  }
  for (const s of [renewed, second]) {
    const person = player(s);
    const amount = s.season === 1 ? paid : 0;
    const released = reload(cm.breakLoan(s, person.id));
    const purchased = reload(cm.exerciseLoanOption(s, person.id));
    assert.equal(player(released), undefined);
    assert.equal(bill(s) - bill(released), 14);
    assert.equal(loanWageAdjustment(released), 0);
    assert.equal(loanWageAdjustment(purchased), 0);
    assert.equal(bill(purchased) - bill(released), player(purchased).wage);
    assert.equal(game.worldRosterOwner(purchased, key), club);
    for (const [closed, fee] of [[released, person.loanBreakFee], [purchased, person.loanOptionFee]]) {
      close(s.budget - closed.budget, fee);
      close(extensionBalance(closed, parent, 0), amount + fee);
      assert.equal(loanWageAdjustment(move(closed, parent)), 0);
    }
  }
  Date.now = previous.now;
  Math.random = previous.random;
  console.log('Two real seasons, both March reloads, three jobs, purchase, release, recall, expiry');
}

async function wagesInBrowser({ start, winter, atParent, cm, name, player, card, half, offer }) {
  const { chromium, webkit } = await import('../lib/playwrightLoader.mjs');
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const key = cm.SAVE_KEY;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [fixture, state, width, height] of [
      ['split', start, 320, 568], ['split', start, 1408, 791],
      ['extend', winter, 360, 640], ['recall', atParent, 1080, 758],
      ['commit', start, 320, 568], ['commit', start, 1408, 791],
      ['short', { ...start, budget: 18.2 }, 375, 667], ['plain', start, 360, 640],
    ]) {
      const touch = width < 1408;
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [
          { origin, localStorage: [{ name: key, value: JSON.stringify(cm.trimCareer(state)) }, { name: 'cookie-consent', value: 'essential' }] },
        ] } });
      try {
        await ctx.routeWebSocket('**/*', socket => socket.close());
        await ctx.route('**/*', r => r.request().method() === 'GET' && new URL(r.request().url()).origin === origin
          ? r.continue() : r.abort());
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(String(e)));
        const press = b => touch ? b.tap() : b.press('Enter');
        const read = async () => cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), key));
        const shot = async (node, label) => {
          await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          const rect = await node.boundingBox();
          assert.ok(rect && rect.x >= -1 && rect.width + rect.x <= width + 1, JSON.stringify(rect));
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/wage-' + label + '-' + width + '.png' });
        };
        const assertVisibleTogether = async (...items) => {
          for (const item of items) {
            assert.ok(await item.evaluate(el => {
              const r = el.getBoundingClientRect();
              return r.top >= 0 && r.bottom <= innerHeight &&
                el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
            }), await item.innerText());
          }
        };
        const resume = async () => {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await page.getByTestId('cm-show-slots').waitFor();
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          await page.getByRole('button', { name: 'Loans only', exact: true }).waitFor();
        };
        await resume();
        const before = await read();
        const line = page.locator('[data-loan-wages]').first();
        let expected;
        if (['commit', 'short', 'plain'].includes(fixture)) {
          await page.getByLabel('Search player or club', { exact: true }).fill(name);
          await press(page.getByRole('button', { name: 'Loans only', exact: true }));
          const row = page.locator('[data-market-result]').filter({ hasText: name });
          const select = row.getByLabel('Purchase terms for ' + name);
          const choices = cm.loanPurchaseChoices(before, card);
          assert.equal(await select.inputValue(), '');
          assert.equal(await select.evaluate(el => getComputedStyle(el).appearance), 'none');
          await select.selectOption(choices.plain);
          assert.match(await row.innerText(), /No buy option/);
          if (fixture === 'plain') {
            expected = cm.loanIn(before, card, true, undefined, choices.plain);
            await press(row.getByRole('button', { name: /^Loan .*No buy option/ }));
          } else {
            await select.selectOption(choices.january.quote);
            assert.match(await row.innerText(), /Set aside £16\.2m/);
            const confirm = row.getByRole('button', { name: 'Agree January deal' });
            assert.ok(await confirm.isEnabled());
            await row.getByLabel('Your weekly share for ' + name).selectOption(half.quote);
            await shot(row.locator('[data-purchase-terms]'), fixture);
            assert.deepEqual(await read(), before);
            if (fixture === 'short') {
              assert.ok(await confirm.isDisabled());
              assert.match(await row.innerText(), /another £100k/);
              await assertVisibleTogether(row.locator('[data-loan-shortfall]'), confirm);
              assert.deepEqual(errors, []);
              console.log(engine.name(), width, 'short budget prevented the purchase');
              continue;
            }
            assert.match(await row.innerText(), /£35\.7m left to spend/);
            expected = cm.loanIn(before, card, true, half.quote, choices.january.quote);
            await press(confirm);
          }
        } else if (fixture === 'split') {
          await page.getByLabel('Search player or club', { exact: true }).fill(name);
          await press(page.getByRole('button', { name: 'Loans only', exact: true }));
          const row = page.locator('[data-market-result]').filter({ hasText: name });
          const share = row.getByLabel('Your weekly share for ' + name, { exact: true });
          const loan = row.getByRole('button', { name: /^Loan / });
          assert.match(await loan.innerText(), /£1\.3m/);
          // WebKit's native light select can cover the dark background
          // and leave pale text on white even when computed colors agree.
          assert.equal(await share.evaluate(el => getComputedStyle(el).appearance), 'none');
          const cap = row.locator('[data-loan-cap]');
          assert.equal(await cap.innerText(), '£53k a week left under the cap.');
          await share.selectOption({ index: 1 });
          assert.equal(await cap.innerText(), '£60k a week left under the cap.');
          assert.match(await loan.innerText(), /£1\.8m/);
          await share.selectOption({ index: 2 });
          assert.equal(await share.inputValue(), half.quote);
          assert.equal(await cap.innerText(), '£66k a week left under the cap.');
          assert.match(await row.innerText(), /Nottingham Forest pays £13k a week/);
          assert.match(await row.innerText(), /Early return £1\.1m/);
          assert.match(await loan.innerText(), /£2\.1m/);
          const ceiling = page.getByLabel(/Maximum loan fee/);
          await ceiling.fill('2');
          assert.ok(await loan.isDisabled());
          assert.match(await row.innerText(), /above your fee filter/);
          await ceiling.fill('');
          assert.ok(await loan.isEnabled());
          await shot(row, 'quote');
          assert.deepEqual(await read(), before);
          expected = cm.loanIn(before, card, true, half.quote);
          await press(loan);
        } else if (fixture === 'extend') {
          const group = page.getByRole('group', { name: 'Extend ' + name + '’s loan' });
          assert.match(await line.innerText(), /You pay £14k a week\. Nottingham Forest pays £13k/);
          expected = cm.requestLoanExtension(before, player(before).id, offer.quote);
          const open = group.getByRole('button', { name: 'Request extension' });
          await press(open);
          await press(group.getByRole('button', { name: 'Cancel' }));
          assert.deepEqual(await read(), before);
          await press(open);
          await shot(group, 'extend');
          await press(group.getByRole('button', { name: /^Confirm · £2\.1m/ }));
        } else {
          await press(page.getByRole('button', { name: /^Sell(\s*\d+)?$/ }));
          const share = page.locator('[data-loan-wages]').filter({ hasText: 'Everton' });
          assert.match(await share.innerText(), /You pay £13k a week\. Everton pays £14k/);
          const entry = before.loanedOut.find(l => l.player.name === name);
          expected = cm.recallLoanedPlayer(before, entry.player.id);
          const group = share.locator('..');
          await shot(group, 'recall');
          const recall = group.getByRole('button', { name: /^Recall · / });
          assert.ok((await recall.boundingBox()).height >= 44);
          await press(recall);
        }
        assert.ok(expected);
        await page.waitForFunction(([key, budget]) => JSON.parse(localStorage.getItem(key)).budget === budget, [key, expected.budget]);
        await resume();
        const current = await read();
        assert.deepEqual(current.loanExtensions, expected.loanExtensions);
        assert.equal(current.budget, expected.budget);
        assert.equal(cm.wageBill(current), cm.wageBill(expected));
        assert.equal(player(current).wage, 27);
        if (fixture === 'split') assert.equal(cm.wageCapOf(current) - cm.wageBill(current), 66);
        if (fixture === 'commit' || fixture === 'plain') {
          const man = player(current);
          assert.ok(man.onLoan);
          assert.equal(man.loanOptionFee, undefined);
          await press(page.getByRole('button', { name: /^Sell(\s*\d+)?$/ }));
          const send = page.getByRole('button', { name: /^Send him back ·/ });
          if (fixture === 'commit') {
            const details = page.locator('[data-january-deal]');
            assert.match(await details.innerText(), /£16\.2m set aside/);
            await shot(details, 'january-held');
            await assertVisibleTogether(details, send);
          }
          assert.ok((await send.boundingBox()).height >= 44);
          const released = cm.breakLoan(current, man.id);
          await press(send);
          await page.waitForFunction(([key, budget]) => JSON.parse(localStorage.getItem(key)).budget === budget, [key, released.budget]);
          await resume();
          const returned = await read();
          assert.equal(player(returned), undefined);
          assert.equal(returned.budget, released.budget);
          assert.deepEqual(returned.loanExtensions, released.loanExtensions);
          console.log(engine.name(), width, fixture, 'returned', returned.budget);
        } else if (fixture === 'recall') {
          assert.equal(!!player(current).onLoan, false);
          assert.equal(await line.count(), 0);
        } else {
          assert.match(await line.innerText(), /You pay £14k a week\. Nottingham Forest pays £13k/);
          await shot(line, fixture + '-resumed');
        }
        assert.deepEqual(errors, []);
        console.log(engine.name(), width, fixture, name, 'reopened', current.budget, cm.wageBill(current), 'per week');
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}

// Test both fee choices on fresh starts. Do not alter a dated agreement
// already in a historical squad. Each card starts from the same save.
export function checkWageMarkets({ game, reload, join }) {
  const { cm, loanWageAdjustment } = game;
  let deals = 0, moves = 0;
  for (const era of ['era2005', 'era2010', 'era2015', 'era2020', 'now']) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('incoming loan|' + era + '|0');
    const club = era === 'era2010' ? 'Udinese' : 'Everton';
    const state = cm.startCareer(club, era, undefined, undefined, undefined, undefined,
      { ...game.CAREER_RULES, openingEnglishSeed: 143 });
    const original = JSON.stringify(state);
    const before = cm.wageBill(state);
    const opening = state.squad.filter(p => p.onLoan).map(p => [p.name, p.loanFrom, p.wage]);
    assert.equal(loanWageAdjustment(state), 0);
    const domestic = new Set(state.leagueClubs);
    const eligible = cm.marketForScreen(state).filter(p => !cm.doorRefusal(state, p, 'loan') &&
      cm.loanWageQuotes(state, p).some(q => q.fee <= state.budget));
    const home = eligible.filter(p => domestic.has(p.club) && cm.managerJobAvailable(state, p.club));
    const foreign = eligible.filter(p => !domestic.has(p.club));
    assert.ok(home.length > 1 && foreign.length > 1);
    for (const p of [home[0], home.at(-1), foreign[0], foreign.at(-1)]) {
      const quotes = cm.loanWageQuotes(state, p);
      for (const q of quotes.filter(row => row.fee <= state.budget)) {
        const signed = cm.loanIn(state, p, true, q.quote);
        assert.ok(signed, era + ' failed on ' + p.name + ' of ' + p.club);
        const loan = reload(signed);
        deals++;
        assert.deepEqual(loan.squad.filter(m => m.onLoan && m.name !== p.name).map(m => [m.name, m.loanFrom, m.wage]), opening);
        assert.equal(cm.wageBill(loan) - before, q.wage - q.parentWage);
        assert.equal(loanWageAdjustment(loan), -q.parentWage);
        assert.ok(Math.abs(state.budget - loan.budget - q.fee) < 1e-6);
        const man = loan.squad.find(m => m.name === p.name);
        assert.equal(game.worldRosterOwner(loan, man.worldRosterKey), p.club);
        if (p === home[0] && q === quotes[0]) {
          const parent = reload(join(loan, p.club, era === 'era2010' ? 'Serie A' : 'Premier League'));
          assert.equal(parent.clubName, p.club);
          assert.equal(loanWageAdjustment(parent), q.parentWage);
          assert.equal(parent.loanedOut.filter(l => l.player.name === p.name && l.club === club).length, 1);
          moves++;
        }
        const ended = reload(cm.breakLoan(loan, man.id));
        assert.equal(loanWageAdjustment(ended), 0);
        assert.equal(cm.wageBill(ended), before);
        console.log(era, p.name, p.club, q.wage - q.parentWage, '+', q.parentWage, 'fee', q.fee, 'returned');
      }
    }
    assert.equal(JSON.stringify(state), original);
  }
  assert.ok(deals >= 20);
  assert.equal(moves, 5);
  console.log('Wage shares', { deals, moves });
}

// Replay the exact same January deal with two real offers. Switching
// jobs rebuilds the earlier season, when neither share was in effect.
export function checkWageDates({ game, reload, join }) {
  const { cm } = game;
  const parent = 'Nottingham Forest', host = 'Everton';
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('incoming loan|now|0');
  const step = s => {
    const result = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!result.blocked);
    return result.state;
  };
  const date = s => game.isoDate(game.entryDatesOf(s)[s.week - 1]);
  let jan = game.turnOnNoSack(cm.startCareer(host, 'now', undefined, undefined, undefined, undefined,
    { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
  while (jan.transferWindow !== 'january' && jan.week < 60) jan = step(jan);
  jan = reload(jan);
  assert.equal(jan.transferWindow, 'january');
  assert.equal(jan.books.season.weeks, 28);
  const card = cm.marketForScreen(jan).find(p => p.name === 'Ibrahim Sangaré' && p.club === parent);
  const quotes = cm.loanWageQuotes(jan, card);
  assert.deepEqual(quotes.map(q => q.parentWage), [7, 13]);
  const start = quotes.map(q => reload(cm.loanIn(jan, card, true, q.quote)));
  const charge = s => Math.round(s.books.season.playerWages * 1000);
  const move = (s, club) => {
    Math.random = game.keyedRng('job-mirror:' + club);
    tick = Date.UTC(2027, 0, 5);
    const next = reload(join(reload(s), club, 'Premier League'));
    assert.equal(next.clubName, club);
    return next;
  };
  function check(states, weeks) {
    assert.equal(charge(states[1]) - charge(states[0]), -weeks * 6 || 0);
    for (const club of [parent, host]) {
      const [small, large] = states.map(s => move(club === parent ? s : move(s, 'Arsenal'), club));
      for (const state of [small, large]) assert.equal(state.books.season.weeks, 28 + weeks);
      const weekly = club === parent ? 6 : -6;
      assert.equal(cm.wageBill(large) - cm.wageBill(small), weekly);
      assert.equal(charge(large) - charge(small), weeks * weekly || 0);
      console.log(date(states[0]), club, weeks, 'loan weeks, difference', charge(large) - charge(small), 'thousand');
    }
  }
  check(start, 0);
  const march = start.map(state => {
    Math.random = game.keyedRng('march payroll');
    tick = Date.UTC(2027, 0, 5);
    while (date(state) < '2027-03-01' && state.week < 55) state = step(state);
    assert.equal(state.books.season.weeks, 40);
    return reload(state);
  });
  check(march, 12);
}

// Compare two wage splits after a January loan from a different league.
// The appointment clock maps the proportion of paid weeks, not cup nights.
export function checkLoanCalendars({ game, reload, join }) {
  const { cm } = game;
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('incoming loan|now|0');
  let jan = game.turnOnNoSack(cm.startCareer('Everton', 'now', undefined, undefined, undefined, undefined,
    { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
  const play = state => {
    const next = cm.playNextEntry(state, { skipHalftime: true });
    assert.ok(!next.blocked);
    return next.state;
  };
  while (jan.transferWindow !== 'january' && jan.week < 60) jan = play(jan);
  jan = reload(jan);
  assert.equal(jan.transferWindow, 'january');
  const market = cm.marketForScreen(jan);
  const weeks = s => s.calendar.filter(e => !e.night).length;
  const earned = s => Math.round(1000 * s.books.season.playerWages);
  let different = 0;
  for (const id of ['bundesliga', 'championship', 'laliga']) {
    const league = cm.REAL_LEAGUES.find(l => l.id === id);
    const p = market.find(m => league.clubs.includes(m.club) && m.position !== 'GK'
      && cm.managerJobAvailable(jan, m.club) && !cm.doorRefusal(jan, m, 'loan') && cm.loanWageQuotes(jan, m).length === 2);
    assert.ok(p, id);
    const offers = cm.loanWageQuotes(jan, p);
    const delta = offers[1].parentWage - offers[0].parentWage;
    const starts = offers.map(q => reload(cm.loanIn(jan, p, true, q.quote)));
    const next = s => {
      tick = Date.UTC(2027, 0, 6);
      Math.random = game.keyedRng('calendar ' + id);
      const parent = join(s, p.club, league.name);
      assert.equal(parent?.clubName, p.club);
      return reload(parent);
    };
    const check = states => {
      const [a, b] = states.map(next);
      const first = Math.round(jan.books.season.weeks / weeks(jan) * weeks(a));
      const elapsed = Math.max(0, a.books.season.weeks - first);
      assert.equal(a.books.season.weeks, b.books.season.weeks);
      assert.equal(cm.wageBill(b) - cm.wageBill(a), delta);
      console.log(id, p.club, p.name, 'pay weeks', weeks(jan), weeks(a), 'first', first,
        'charged', a.books.season.weeks, 'loan', elapsed, 'delta', delta, 'actual', earned(b) - earned(a));
      assert.equal(earned(b) - earned(a), elapsed * delta);
      if (weeks(a) !== weeks(jan)) different++;
    };
    check(starts);
    check(starts.map(s => {
      tick = Date.UTC(2027, 0, 6);
      Math.random = game.keyedRng('spring ' + id);
      while (s.books.season.weeks < 40 && s.week < 60) s = play(s);
      return reload(s);
    }));
  }
  assert.ok(different > 0);
}
