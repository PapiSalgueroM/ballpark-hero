import assert from 'node:assert/strict';
import { checkFounderReturn } from './clubManagerFoundingCup.mjs';

// Four real promotions, no changes to cash, contract terms, offers or slots.
// Give the club up to one bench sale per window before shopping. Compare the
// same draws with the original recruitment policy, without selling.
export function checkFounderSales(context, rules, compareDelay = false) {
  const { game, storage, checkTable, reopen, hash, improveXI } = context;
  const { cm } = game;
  const log = { seasons: 0, sales: 0, reloads: 0, peakChars: 0, games: 0 };
  const delayed = { ...log };
  const now = Date.now, random = Math.random;
  const units = amount => Math.round(amount * 100);
  const summary = s => hash([s.budget, s.transferLog, s.seasonSignings, s.incomingBids,
    s.squad.map(p => [p.id, p.wage, p.rating, p.transferStatus, p.worldRosterKey]), s.xiIds, s.table, s.boardConfidence]);
  function verifyRegistration(s, sale) {
    assert.ok(!s.squad.some(p => p.id === sale.id));
    assert.ok(!s.xiIds.includes(sale.id));
    assert.ok(!s.incomingBids.some(b => b.playerId === sale.id));
    assert.equal(game.worldRosterOwner(s, sale.key), sale.buyer);
    const roster = cm.worldRosterFor(s, sale.buyer);
    assert.equal(roster.filter(p => p.worldRosterKey === sale.key && p.n === sale.name).length, 1);
  }
  function run(bytes, year, sell, resume, control) {
    const audit = control ? delayed : log;
    const starts = {}, wait = {}, additions = {};
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let time = Date.UTC(2027, 7, 1);
    Date.now = () => time++;
    Math.random = game.keyedRng('back|' + year + '|flex');
    let s = cm.loadCareer(bytes);
    assert.ok(s?.startOptions.noSack && s.buyerSquadLimit === 1);
    const hires = [], sales = [], listed = new Map(), done = new Set(), trace = [];
    const pick = state => ({ ...state, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(state).squad,
      cm.FORMATIONS[state.formationIndex], true) });
    const checkpoint = state => {
      if (!resume) return state;
      const before = summary(state);
      const held = reopen(state, audit);
      assert.equal(held.buyerSquadLimit, 1);
      assert.equal(summary(held), before);
      return held;
    };
    for (let i = 0; i < 160; i++) {
      s = pick(s);
      const window = s.transferWindow;
      if (window && !done.has(window)) {
        starts[window] ??= i;
        const elapsed = i - starts[window];
        if (sell && !listed.has(window)) {
          const ids = s.squad.filter(p => !s.xiIds.includes(p.id) && !p.onLoan && p.position !== 'GK'
            && !p.injuryWeeks && !cm.squadDepartureRefusal(s, p))
            .sort((a, b) => a.rating - b.rating || b.wage - a.wage).slice(0, 5).map(p => p.id);
          listed.set(window, ids);
          for (const id of ids) s = cm.setTransferStatus(s, id, 'listed');
          s = checkpoint(s);
        }
        const ids = listed.get(window) ?? [];
        const bid = s.incomingBids.find(b => !b.loan && ids.includes(b.playerId));
        if (bid) {
          s = checkpoint(s);
          const p = s.squad.find(player => player.id === bid.playerId);
          const buyer = bid.club;
          const previous = summary(s);
          const count = cm.worldRosterFor(s, buyer).length;
          assert.ok(count < cm.SQUAD_LIMIT);
          const sold = cm.acceptBid(s, p.id);
          assert.ok(sold, 'Sale refused for ' + p.name);
          assert.equal(summary(s), previous);
          assert.equal(sold.squad.length, s.squad.length - 1);
          assert.equal(cm.wageBill(sold), cm.wageBill(s) - (p.wage ?? cm.wageFor(p)));
          const net = bid.offer - Math.round(bid.offer * (p.sellOnOwed?.pct ?? 0) / 10) / 10;
          assert.equal(units(sold.budget), units(s.budget) + units(net));
          assert.equal(sold.seasonSignings.at(-1).dir, 'out');
          assert.equal(units(sold.seasonSignings.at(-1).fee), units(net));
          const receipt = sold.transferLog.at(-1);
          assert.deepEqual([receipt.name, receipt.from, receipt.to, receipt.fee], [p.name, s.clubName, buyer, bid.offer]);
          const roster = cm.worldRosterFor(sold, buyer);
          assert.equal(roster.length, count + 1);
          const player = roster.find(row => row.n === p.name);
          assert.ok(player?.worldRosterKey);
          if (p.worldRosterKey) assert.equal(player.worldRosterKey, p.worldRosterKey);
          const sale = { window, id: p.id, key: player.worldRosterKey, name: p.name, buyer, fee: bid.offer };
          verifyRegistration(sold, sale);
          s = checkpoint(sold);
          verifyRegistration(s, sale);
          assert.equal(cm.acceptBid(s, p.id), null);
          sales.push(sale);
          for (const id of ids) s = cm.setTransferStatus(s, id, null);
        }
        // Use entries since the window opened. Cup paths can shift the
        // absolute week, and a new season can have a different calendar.
        const ready = sell ? !!bid : elapsed >= (control?.wait[window] ?? 0);
        if (ready || s.windowWeeksLeft <= 1) {
          wait[window] = elapsed;
          done.add(window);
          s = pick(s);
          const before = s.budget, start = hires.length;
          s = improveXI(game, s, 'flex', hires, control?.additions[window]);
          additions[window] = hires.length - start;
          const step = cm.WAGE_ROOM_STEP;
          const spent = hires.slice(start).reduce((sum, h) => sum + units(h.fee) + units(step.cost) * h.extraRoom / step.weekly, 0);
          assert.equal(units(s.budget), units(before) - spent);
          assert.ok(s.squad.length <= cm.SQUAD_LIMIT);
          s = checkpoint(s);
        }
      }
      const turn = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!turn.blocked, turn.blocked);
      s = turn.state;
      trace.push(summary(s));
      if (turn.kind === 'seasonOver') break;
      assert.ok(i < 159);
    }
    assert.deepEqual([...done], ['summer', 'january']);
    assert.equal(sales.length, sell ? 2 : 0);
    if (control) {
      assert.deepEqual(wait, control.wait);
      assert.deepEqual(additions, control.additions);
    }
    const end = cm.finishSeason(s);
    checkTable(end);
    const { position, points, wins, draws, losses, fate } = end.summary;
    assert.equal(wins + draws + losses, 38);
    assert.equal(fate === 'down', position > 17);
    const quote = game.summerFinanceQuote(end.state, position);
    const next = reopen(game.openTrainingYear(cm.startNextSeason(end.state)), audit);
    assert.equal(next.budget, quote.opening);
    assert.equal(cm.careerLeagueOf(next).id, (position > 17 ? 'championship' : 'premier') + year);
    for (const sale of sales) verifyRegistration(next, sale);
    audit.seasons++;
    audit.games += wins + draws + losses;
    audit.sales += sales.length;
    return { year, sell, position, points, next: next.budget, hires: hires.length, sales, wait, additions,
      history: hash(trace), purchases: hash(hires), nextSeason: summary(next) };
  }
  // [finish, points, summer balance, new players] with identical budgets
  // and draws. The comparison counts only signings made after promotion.
  const outcomes = {
    2005: [[3, 68, 189.72, 7], [13, 44, 195.05, 9]],
    2010: [[18, 36, 129.07, 6], [20, 22, 130.03, 8]],
    2015: [[19, 22, 61.64, 4], [19, 22, 57.86, 6]],
    2020: [[20, 10, 65.23, 7], [20, 10, 65.65, 9]],
  };
  // Separate from the original pair. Wait as many entries as the selling
  // club, but make the same number of signings as the no-sale club in
  // each window. Holding the count constant does not fix the player pool.
  const matched = {
    2005: [[4, 61, 205.8], [10, 51, 207.73]],
    2010: [[20, 28, 137.82], [17, 35, 136.06]],
    2015: [[17, 39, 61.98], [19, 18, 64.45]],
    2020: [[19, 14, 67.59], [20, 11, 67.55]],
  };
  function follow(year, bytes) {
    const original = [];
    for (const sell of [false, true]) {
      const first = run(bytes, year, sell, false);
      original.push(first);
      assert.deepEqual(run(bytes, year, sell, true), first);
      const { position, points, next, hires, sales } = first;
      assert.deepEqual([position, points, next, hires], outcomes[year][Number(sell)]);
      console.log('Promotion sales', JSON.stringify({ year, sell, position, points, next, hires,
        moves: sales.map(p => [p.window, p.name, p.buyer, p.fee]) }));
    }
    if (!compareDelay) return;
    const control = { wait: original[1].wait, additions: original[0].additions };
    for (const sell of [false, true]) {
      const result = run(bytes, year, sell, false, control);
      assert.deepEqual(run(bytes, year, sell, true, control), result);
      const { position, points, next, wait, additions } = result;
      assert.deepEqual([position, points, next], matched[year][Number(sell)]);
      console.log('Matched windows', JSON.stringify({ year, sell, position, points, next, wait, additions }));
    }
  }
  try {
    checkFounderReturn(context, { ...rules, foundingWindowTier: 1, buyerSquadLimit: 1 }, false, follow);
    assert.equal(log.seasons, 16);
    assert.equal(log.games, 608);
    assert.equal(log.sales, 16);
    console.log('Sales audit', JSON.stringify(log));
    if (compareDelay) {
      assert.equal(delayed.seasons, 16);
      assert.equal(delayed.games, 608);
      assert.equal(delayed.sales, 16);
      console.log('Delay audit', JSON.stringify(delayed));
    }
  } finally {
    Date.now = now;
    Math.random = random;
  }
}
