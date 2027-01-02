// Four real match reports, each with an open bid and an injury lasting
// beyond the deadline. Historical availability follows fixture ticks.
import assert from 'node:assert/strict';

const samples = [
  ['era2005', 2, 'Lee Carsley', 12, 'Werder Bremen', 2.9, '2005-09-10'],
  ['era2010', 9, 'Tim Cahill', 15, 'Fiorentina', 14.9, '2010-09-18'],
  ['era2015', 1, 'Romelu Lukaku', 23, 'Borussia Dortmund', 23.7, '2015-09-12'],
  ['era2020', 4, 'Michael Keane', 84, 'Arsenal', 21.8, '2020-10-14'],
];

export function checkListedInjury({ game, storage, reopen, rules }) {
  const { cm, entryDatesOf, isoDate, lastClosedWindow } = game;
  const record = { reloads: 0, peakChars: 0 };
  const fixtures = [];
  for (const [era, seed, name, minute, buyer, fee, eligible] of samples) {
    let now = Date.UTC(2026, 7, 1);
    Date.now = () => now++;
    Math.random = game.keyedRng('injury|' + era + '|' + seed);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let s = cm.startCareer('Everton', era, undefined, undefined, undefined, undefined, { ...rules, deadlineHistory: 1 });
    assert.equal(s.eraId, era);
    assert.equal(s.premierLeagueAvailability, undefined);
    for (const id of s.xiIds) if (id) s = cm.setTransferStatus(s, id, 'listed');
    const player = state => state.squad.find(p => p.name === name);
    const id = player(s).id;
    const bid = state => state.incomingBids?.find(b => b.playerId === id);
    let injury;
    for (let i = 0; i < 7 && !injury; i++) {
      assert.equal(player(s).transferStatus, 'listed');
      assert.equal(player(s).injuryWeeks, 0);
      const result = cm.playNextEntry(s, { skipHalftime: true });
      assert.equal(result.kind, 'match');
      s = result.state;
      injury = result.report.detail.injuries.find(p => p.id === id);
    }
    assert.equal(injury?.minute, minute, name);
    assert.equal(injury.name, name);
    assert.ok(player(s).injuryWeeks > s.windowWeeksLeft);
    assert.equal(player(s).injuryWeeks, injury.weeks - 1);
    assert.ok(!cm.isAvailable(player(s)));
    // Compare the full persisted bid. Optional fields set to undefined
    // (for example a missing rival) are absent from JSON saves.
    const offer = JSON.parse(JSON.stringify(bid(s)));
    assert.equal(offer.club, buyer);
    assert.equal(offer.offer, fee);
    assert.equal(offer.status, 'open');
    assert.ok(!offer.loan && !offer.clauseMet);
    const original = structuredClone(player(s));
    s = reopen(s, record);
    assert.deepEqual(player(s), original);
    const listed = s;
    const budget = s.budget;
    s = reopen(cm.setTransferStatus(s, id, null), record);
    const { transferStatus, ...unlisted } = original;
    assert.equal(transferStatus, 'listed');
    assert.deepEqual(player(s), unlisted);
    assert.equal(s.budget, budget);
    assert.deepEqual(bid(s), offer);
    let receipt, closed;
    for (let i = 0; i < 10; i++) {
      const p = player(s);
      if (s.transferWindow === 'summer') {
        assert.deepEqual(bid(s), offer);
        assert.equal(lastClosedWindow(s), undefined);
      } else {
        assert.equal(bid(s), undefined);
        assert.equal(cm.acceptBid(s, id), null);
        const archive = lastClosedWindow(s);
        assert.equal(archive?.window, 'summer');
        const expired = archive.bids.find(b => b.playerId === id);
        assert.deepEqual(expired, { playerId: id, playerName: name, club: buyer, offer: fee });
        if (receipt) assert.deepEqual(archive, receipt);
        else {
          receipt = structuredClone(archive);
          closed = s;
        }
      }
      if (p.injuryWeeks === 0 && cm.fixtureFor(s, s.calendar[s.week])) {
        assert.ok(cm.isAvailable(p));
        break;
      }
      if (p.injuryWeeks) assert.ok(!cm.isAvailable(p));
      const previous = s;
      const tick = cm.playNextEntry(s, { skipHalftime: true });
      assert.equal(tick.kind, 'match');
      s = reopen(tick.state, record);
      assert.equal(player(s).injuryWeeks, Math.max(0, p.injuryWeeks - (s.week - previous.week)));
      assert.equal(player(s).transferStatus, undefined);
    }
    assert.ok(closed && receipt && cm.isAvailable(player(s)));
    const ready = isoDate(entryDatesOf(s)[s.week]);
    assert.equal(ready, eligible);
    assert.ok(!s.seasonSignings.some(transfer => transfer.name === name && transfer.dir === 'out'));
    fixtures.push({ name, id, listed, closed, buyer, fee, ready });
    console.log('Listed injury', era, name, minute, buyer, fee, ready);
  }
  console.log('Listed injury reopens', record.reloads);
  return fixtures;
}

export async function inspectExpiredBids(key, fixtures, summers = []) {
  const { chromium } = await import('../lib/playwrightLoader.mjs');
  const { join } = await import('node:path');
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const browser = await chromium.launch({ timeout: 150000 });
  try {
    for (const [i, item] of [...fixtures, ...summers].entries()) {
      const width = i % 2 ? 1408 : 320;
      const touch = width === 320;
      for (const closed of item.saved ? [false] : [false, true]) {
        const state = item.saved ?? (closed ? item.closed : item.listed);
        const context = await browser.newContext({ viewport: { width, height: touch ? 568 : 791 }, hasTouch: touch,
          serviceWorkers: 'block', reducedMotion: 'reduce', storageState: { cookies: [], origins: [{ origin, localStorage: [
            { name: 'cookie-consent', value: 'essential' }, { name: key, value: JSON.stringify(state) },
          ] }] } });
        try {
          await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
            ? r.continue() : r.abort());
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', e => errors.push(e.message));
          const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
          const own = s => s.squad.find(p => p.id === item.id);
          const center = el => el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const press = async el => {
            await el.waitFor();
            await center(el);
            if (touch) await el.tap();
            else await el.press('Enter');
          };
          const resume = async () => {
            await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
            await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
            await press(page.getByRole('tab', { name: 'Market', exact: true }));
            await press(page.getByRole('button', { name: /^Sell( [0-9]+)?$/ }));
          };
          await resume();
          if (item.saved) {
            const before = await read();
            assert.equal(before.closedWindow, undefined);
            assert.equal(before.clubName, item.club);
            assert.equal(before.season, state.season);
            assert.equal(before.budget, state.budget);
            assert.deepEqual(before.incomingBids, state.incomingBids);
            assert.equal(await page.locator('summary').filter({ hasText: /expired offer/ }).count(), 0);
            const bids = page.locator('[data-sale-bid]');
            assert.equal(await bids.count(), state.incomingBids.length);
            if (item.current) {
              const offer = bids.filter({ hasText: item.name });
              assert.equal(await offer.count(), 1);
              assert.ok((await offer.innerText()).includes(item.current.club));
              await center(offer);
              if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'new-bid-' + state.eraId + '.png') });
              if (item.sale) {
                const panel = offer.locator('../..');
                await press(panel.getByRole('button', { name: item.current.clauseMet ? 'Let him go' : 'Accept', exact: true }));
                await offer.waitFor({ state: 'detached' });
                await resume();
                const after = await read();
                assert.equal(own(after), undefined);
                assert.equal(after.budget, item.sale.budget);
                assert.equal(after.closedWindow, undefined);
                assert.deepEqual(after.incomingBids, item.sale.incomingBids);
                assert.equal(after.seasonSignings.filter(row => row.name === item.name && row.dir === 'out').length, 1);
              }
            }
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
            assert.deepEqual(errors, []);
            console.log('Following summer browser', item.name, item.club, width, item.sale ? 'sold to ' + item.current.club : 'reopened');
            continue;
          }
          if (closed) {
            const summary = page.locator('summary').filter({ hasText: /Summer deadline · .*expired offer/ });
            await press(summary);
            const panel = summary.locator('..');
            const line = panel.getByRole('listitem').filter({ hasText: item.name });
            assert.ok((await line.innerText()).includes(item.buyer));
            assert.ok((await line.innerText()).includes(String(item.fee)));
            assert.equal(await panel.getByRole('button').count(), 0);
            assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
            assert.ok(await summary.evaluate(el => el.offsetHeight >= 44));
            await center(line);
            const saved = await read();
            assert.deepEqual(saved.closedWindow, state.closedWindow);
            assert.equal(saved.budget, state.budget);
            assert.equal(saved.incomingBids.length, 0);
            assert.equal(own(saved).injuryWeeks, own(state).injuryWeeks);
          } else {
            const group = page.getByRole('group', { name: 'Transfer options for ' + item.name, exact: true });
            await group.getByText('Unlisting keeps the current offer open.').waitFor();
            await group.getByText('Injured for ' + own(state).injuryWeeks + ' more weeks').waitFor();
            await press(group.getByRole('button', { name: 'Unlist', exact: true }));
            const off = group.getByRole('button', { name: 'Transfer list', exact: true });
            await off.waitFor();
            await resume();
            await off.waitFor();
            await center(group);
            const saved = await read();
            assert.equal(own(saved).transferStatus, undefined);
            assert.equal(own(saved).injuryWeeks, own(state).injuryWeeks);
            assert.deepEqual(saved.incomingBids, state.incomingBids);
            assert.equal(saved.budget, state.budget);
          }
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          assert.deepEqual(errors, []);
          if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS,
            'injury-' + state.eraId + '-' + (closed ? 'expired' : 'unlisted') + '.png') });
          console.log('Listed injury browser', item.name, width, closed ? 'expired' : 'unlisted');
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}

// Follow the same four saves to the next window. In 2010 the same
// player gets a different bid. It must not revive the summer amount.
export function checkJanuary({ game, storage, reopen }, fixtures) {
  const { cm, lastClosedWindow } = game;
  const cases = [
    [7, 'James Beattie', 90, 'Juventus', 5],
    [5, 'Tim Cahill', 44, 'Villarreal', 11.2],
    [6, 'Ross Barkley', 27, 'Wolfsburg', 9.6],
    [13, 'James Rodríguez', 11, 'Sevilla', 24.2],
    // Earlier injury in the same 2005 career. Two additional calendar
    // entries let him recover by closing day even with fewer market weeks.
    [1, 'Steve Watson', 32, 'Barcelona', 2.9],
  ];
  const record = { peakChars: 0, reloads: 0 };
  const deadlines = [];
  for (const [i, { closed }] of [...fixtures, fixtures[0]].entries()) {
    const [seed, name, minute, club, offer] = cases[i];
    let s = closed;
    let now = Date.UTC(2026, 8, 1);
    Date.now = () => now++;
    Math.random = game.keyedRng('winter|' + s.eraId + (s.eraId === 'era2015' ? '|1' : ''));
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const summer = structuredClone(lastClosedWindow(s));
    assert.equal(summer.window, 'summer');
    for (let step = 0; step < 50 && s.transferWindow !== 'january'; step++) {
      assert.ok(!s.sacked, name);
      const tick = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!tick.blocked && tick.kind !== 'seasonOver');
      s = tick.state;
      assert.deepEqual(lastClosedWindow(s), summer);
    }
    assert.equal(s.transferWindow, 'january');
    assert.equal(s.windowWeeksLeft, 3);
    s = reopen(s, record);
    for (const id of s.xiIds) if (id) s = cm.setTransferStatus(s, id, 'listed');
    const own = state => state.squad.find(p => p.name === name);
    const id = own(s).id;
    const bid = state => state.incomingBids.find(b => b.playerId === id);
    Math.random = game.keyedRng('january|' + s.eraId + '|' + seed);
    let hit = false, due;
    for (let step = 0; step < 6 && s.transferWindow; step++) {
      assert.ok(!s.sacked, name);
      assert.deepEqual(lastClosedWindow(s), summer);
      const tick = cm.playNextEntry(s, { skipHalftime: true });
      assert.equal(tick.kind, 'match');
      s = tick.state;
      if (tick.report.detail.injuries.some(line => line.id === id && line.minute === minute)) {
        hit = true;
        due = s.week + own(s).injuryWeeks;
        assert.equal(own(s).transferStatus, 'listed');
        assert.ok(own(s).injuryWeeks > s.windowWeeksLeft);
        assert.equal(bid(s).club, club);
        assert.equal(bid(s).offer, offer);
        const saved = reopen(s, record);
        s = reopen(cm.setTransferStatus(saved, id, null), record);
        assert.deepEqual(bid(s), bid(saved));
        assert.equal(own(s).injuryWeeks, own(saved).injuryWeeks);
        assert.equal(s.budget, saved.budget);
      }
    }
    assert.ok(hit && !s.transferWindow && !s.sacked, name);
    s = reopen(s, record);
    const january = lastClosedWindow(s);
    assert.equal(january.window, 'january');
    const row = january.bids.find(b => b.playerId === id);
    assert.deepEqual(row, { playerId: id, playerName: name, club, offer });
    assert.equal(cm.acceptBid(s, id), null);
    assert.equal(s.week, 33);
    assert.equal(own(s).injuryWeeks, Math.max(0, due - s.week));
    if (name === 'Steve Watson') {
      assert.equal(due, 32);
      assert.ok(cm.isAvailable(own(s)));
    } else {
      assert.equal(due, 34);
      assert.ok(!cm.isAvailable(own(s)));
    }
    assert.equal(own(s).transferStatus, undefined);
    deadlines.push({ state: s, id, name, due, january });
    console.log('January replacement', s.eraId, name, minute, club, offer);
  }
  assert.equal(record.reloads, 20);
  console.log('January reopens', record.reloads);
  return deadlines;
}

// Check the actual first playable fixture, including skipped midweek ties.
// Run the same end-of-season save both ways when an employer makes an offer.
export function checkFollowingSummer({ game, storage, reopen, seasonEnd, checkTable }, deadlines) {
  const { cm, isoDate, entryDatesOf, lastClosedWindow } = game;
  const expected = {
    'James Beattie': ['2006-02-11', 3],
    'Tim Cahill': ['2011-02-05', 0, 'Blackpool', 'Roma'],
    'Ross Barkley': ['2016-02-06', 0, undefined, 'Manchester United'],
    'James Rodríguez': ['2021-02-06', 0, 'Leeds United'],
    'Steve Watson': ['2006-02-04', 0, undefined, 'Unterhaching'],
  };
  const record = { peakChars: 0, reloads: 0 };
  const cases = [];
  for (const { state, id, name, due, january } of deadlines) {
    const [date, spring, destination, bidder] = expected[name];
    const own = s => s.squad.find(p => p.id === id);
    let now = Date.UTC(2026, 8, 1);
    Date.now = () => now++;
    Math.random = game.keyedRng('summer-deadline|' + name);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let s = state;
    for (let i = 0; i < 5; i++) {
      assert.ok(!s.sacked);
      assert.deepEqual(lastClosedWindow(s), january);
      assert.equal(cm.acceptBid(s, id), null);
      assert.equal(own(s).injuryWeeks, Math.max(0, due - s.week));
      const match = cm.fixtureFor(s, s.calendar[s.week]);
      if (s.week >= due && match) break;
      if (match) assert.ok(!cm.isAvailable(own(s)));
      const result = cm.playNextEntry(s, { skipHalftime: true, untilWeek: s.week + 1 });
      assert.equal(result.kind, match ? 'match' : 'reached');
      assert.equal(result.state.week, s.week + 1);
      s = result.state;
    }
    assert.ok(cm.fixtureFor(s, s.calendar[s.week]) && cm.isAvailable(own(s)));
    assert.equal(isoDate(entryDatesOf(s)[s.week]), date, name);
    const returned = reopen(s, record);
    assert.ok(cm.isAvailable(own(returned)));
    assert.deepEqual(lastClosedWindow(returned), january);
    const target = cm.applyTargets(returned)
      .filter(t => returned.table.some(r => r.club === t.club) && !cm.jobApplyRefusal(returned, t.club))
      .map(t => ({ club: t.club, odds: cm.applicationOdds(returned, t.club) }))
      .sort((a, b) => b.odds - a.odds)[0];
    assert.ok(target);
    if (destination) assert.equal(target.club, destination);
    const applied = cm.applyForJob(returned, target.club);
    assert.equal(applied.jobHunt.open.club, target.club);
    Math.random = game.keyedRng('spring-92|' + name + '|' + spring);
    const outcome = seasonEnd(applied);
    checkTable(outcome);
    assert.ok(!outcome.state.sacked);
    assert.deepEqual(lastClosedWindow(outcome.state), january);
    const final = reopen(outcome.state, record);
    assert.equal(cm.acceptBid(final, id), null);
    if (destination) assert.ok(outcome.summary.offers.some(o => o.club === destination));
    for (const club of destination ? [undefined, destination] : [undefined]) {
      Math.random = game.keyedRng('new-year-92|' + name + '|' + (club ?? 'stay'));
      const next = cm.startNextSeason(final, club);
      assert.equal(next.season, final.season + 1);
      assert.equal(next.clubName, club ?? 'Everton');
      assert.equal(next.deadlineHistory, 1);
      assert.equal(next.closedWindow, undefined);
      assert.equal(lastClosedWindow(next), undefined);
      assert.equal(lastClosedWindow({ ...next, closedWindow: january }), undefined);
      assert.equal(next.transferWindow, 'summer');
      const current = next.incomingBids.find(b => b.playerId === id);
      assert.equal(current?.club, club ? undefined : bidder);
      if (current) assert.notEqual(current.club, january.bids.find(b => b.playerId === id).club);
      else assert.equal(cm.acceptBid(next, id), null);
      const saved = reopen(next, record);
      assert.deepEqual(saved.incomingBids, JSON.parse(JSON.stringify(next.incomingBids)));
      assert.equal(saved.closedWindow, undefined);
      assert.equal(saved.budget, next.budget);
      assert.deepEqual(lastClosedWindow(final), january);
      const sale = current && !current.loan && cm.acceptBid(saved, id);
      cases.push({ name, date, club: saved.clubName, saved, id, current, sale });
    }
    console.log('Eligible again', name, date, 'next job', destination ?? 'stay');
  }
  assert.equal(cases.length, 7);
  assert.ok(cases.some(row => row.sale));
  assert.equal(record.reloads, 17);
  console.log('Summer reopens', record.reloads);
  return cases;
}

// Branch each summer from the untouched save. No cash top-ups, invented
// offers, removed players or relaxed squad limits to make a move possible.
export function checkSummerSpending({ game, storage, reopen }, summers) {
  const { cm, marketForMe, worldRosterOwner } = game;
  const record = { reloads: 0, peakChars: 0 };
  const pence = m => Math.round(m * 100_000_000);
  for (const { saved, name } of summers) {
    const employer = saved.clubName;
    const original = JSON.stringify(saved);
    assert.equal(saved.exactTransferCosts, 1);
    assert.equal(saved.exactSaleBalance, 1);
    const market = marketForMe(saved, cm.marketForScreen(saved))
      .filter(p => p.club !== employer && p.value > 0)
      .sort((a, b) => a.price - b.price);
    const recover = (state, old, ...charges) => {
      assert.equal(pence(state.budget), pence(old.budget) - charges.reduce((n, amount) => n + pence(amount), 0));
      assert.ok(state.budget >= 0);
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      const loaded = reopen(state, record);
      assert.equal(loaded.exactTransferCosts, 1);
      assert.equal(loaded.clubName, employer);
      assert.equal(loaded.closedWindow, undefined);
      return loaded;
    };
    Math.random = game.keyedRng('summer-spending|' + name + '|' + employer);
    const bought = market.find(p => p.price <= saved.budget && !cm.doorRefusal(saved, p, 'buy'));
    assert.ok(bought, employer + ' needs an affordable signing');
    const paid = cm.buyPlayer(saved, bought);
    const paidFee = cm.transferApproach(saved, bought).askingFee;
    assert.equal(paid.seasonSignings.at(-1).fee, paidFee);
    const permanent = recover(paid, saved, paidFee);
    const registered = (s, p) => s.squad.filter(row => row.name === p.name);
    assert.equal(registered(permanent, bought).length, 1);
    const owns = (s, p) => {
      const [member] = registered(s, p);
      assert.ok(member && !member.onLoan);
      if (member.worldRosterKey) assert.equal(worldRosterOwner(s, member.worldRosterKey), employer);
    };
    owns(permanent, bought);
    assert.equal(cm.buyPlayer(permanent, bought), null);
    const clause = market.find(p => {
      const terms = cm.buyoutPackage(p, saved.season);
      return terms?.bonus && terms.total <= saved.budget && !cm.doorRefusal(saved, p, 'clause');
    });
    assert.ok(clause, employer + ' needs an affordable fee and bonus');
    {
      const { fee, bonus } = cm.buyoutPackage(clause, saved.season);
      const signed = recover(cm.payClause(saved, clause), saved, fee, bonus);
      owns(signed, clause);
      const last = signed.seasonSignings.at(-1);
      assert.deepEqual([last.name, last.fee, last.bonus], [clause.name, fee, bonus]);
      assert.equal(cm.payClause(signed, clause), null);
    }
    const target = market.find(p => cm.loanEligible(saved, p) && !cm.doorRefusal(saved, p, 'loan'));
    assert.ok(target, employer + ' needs an available loan');
    const loan = recover(cm.loanIn(saved, target), saved, cm.loanFeeOf(target));
    const [man] = registered(loan, target);
    assert.ok(man.onLoan && man.loanFrom === target.club && man.loanOptionFee > 0 && man.loanBreakFee > 0);
    const signed = recover(cm.exerciseLoanOption(loan, man.id), loan, man.loanOptionFee);
    owns(signed, target);
    const returned = recover(cm.breakLoan(loan, man.id), loan, man.loanBreakFee);
    assert.equal(registered(returned, target).length, 0);
    for (const settled of [returned, signed]) {
      assert.equal(cm.exerciseLoanOption(settled, man.id), null);
      assert.equal(cm.breakLoan(settled, man.id), null);
    }
    console.log('Summer purchases', employer, saved.eraId, saved.budget, bought.name, permanent.budget, clause?.name, target.name,
      [loan.budget, signed.budget, returned.budget]);
    assert.equal(JSON.stringify(saved) === original, true);
  }
  assert.equal(record.reloads, 35);
  console.log('Summer purchase reloads', record.reloads);
}
