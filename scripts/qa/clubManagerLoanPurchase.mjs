// TZ=UTC node scripts/qa/clubManagerLoanJobs.mjs --purchase
import assert from 'node:assert/strict';

export async function checkLoanPurchase({ game, reload, join }) {
  const { cm, worldRosterOwner, extensionBalance } = game;
  const club = 'Everton', parent = 'Nottingham Forest', name = 'Ibrahim Sangaré';
  let tick = Date.UTC(2026, 7, 1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('incoming loan|now|0');
  const initial = game.turnOnNoSack(cm.startCareer(club, 'now', undefined, undefined, undefined, undefined,
    { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
  const card = cm.marketForScreen(initial).find(p => p.name === name && p.club === parent);
  const terms = cm.loanPurchaseChoices(initial, card);
  const split = cm.loanWageQuotes(initial, card)[1];
  console.log('Offer', card.price, card.value, terms?.january?.fee, split.fee);
  const { fee, quote } = terms.january;
  const signed = reload(cm.loanIn(initial, card, true, split.quote, quote));
  const key = signed.loanExtensions[0].key;
  const total = Math.round((split.fee + fee) * 10) / 10;
  const move = (s, team) => reload(join(reload(s), team, 'Premier League'));
  const check = (s, paid) => {
    assert.equal(worldRosterOwner(s, key), paid ? club : parent);
    const here = s.squad.filter(p => p.name === name);
    assert.equal(here.length, Number(s.clubName === club));
    if (here.length) {
      assert.equal(!!here[0].onLoan, !paid);
      assert.equal(here[0].wage, 27);
      assert.equal(here[0].worldRosterKey, key);
    }
    assert.equal(s.loanedOut.filter(l => l.player.name === name).length, Number(!paid && s.clubName === parent));
    assert.equal(extensionBalance(s, parent, 0), paid ? total : split.fee);
    assert.equal(extensionBalance(s, club, 0), -total);
  };
  const advance = (start, stop) => {
    let s = reload(start);
    for (let i = 0; i < 130; i++) {
      const xiIds = cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true);
      const step = cm.playNextEntry({ ...s, xiIds }, { skipHalftime: true });
      assert.ok(!step.blocked, step.blocked);
      const previous = s;
      s = step.state;
      if (step.kind === 'window') {
        console.log('Winter', s.clubName, s.week, previous.budget, s.budget, s.loanExtensions[0].settlement);
        assert.equal(s.transferWindow, 'january');
        assert.equal(s.loanExtensions[0].settlement, 'purchase');
        assert.equal(s.transferLog.filter(t => !t.loan && t.name === name && t.from === parent && t.to === club && t.fee === fee).length, 1);
      }
      const done = stop === 'autumn' ? s.transferWindow === null : stop === 'winter' ? step.kind === 'window' : step.kind === 'seasonOver';
      check(s, stop === 'summer' || step.kind === 'window');
      if (done) return reload(s);
      if (i % 6 === 0) s = reload(s);
    }
    assert.fail('Did not reach ' + stop);
  };
  check(signed, false);
  const autumn = advance(signed, 'autumn');
  assert.ok(autumn.loanExtensions[0].januaryPurchase.locked);
  for (const team of [club, parent, 'Arsenal']) {
    const managed = team === club ? autumn : move(autumn, team);
    check(managed, false);
    const january = advance(managed, 'winter');
    check(january, true);
    const back = move(january, team === club ? parent : club);
    check(back, true);
    check(move(back, team), true);
    const end = advance(january, 'summer');
    const next = reload(cm.startNextSeason(cm.finishSeason(end).state));
    assert.equal(next.season, 2);
    assert.equal(worldRosterOwner(next, key), club);
    assert.equal(next.squad.filter(p => p.name === name).length, Number(team === club));
    assert.equal(next.loanExtensions?.length ?? 0, 0);
    console.log('Summer', team, 'owner', club, 'checked both jobs and reloads');
  }
}

// Offer the same type of deal in five playable eras. Original loans, the
// original roster and season start money are controls, never inputs to edit.
export function checkPurchaseEras({ game, reload }) {
  const { cm, worldRosterOwner, extensionBalance } = game;
  const starts = [['era2005', 'Everton'], ['era2010', 'Udinese'], ['era2015', 'Everton'], ['era2020', 'Everton'],
    ['now', 'Everton'], ['now', 'Liverpool'], ['era2010', 'Cesena']];
  for (const [era, club] of starts) {
    let clock = Date.UTC(2026, 7, 1);
    Date.now = () => clock++;
    Math.random = game.keyedRng('incoming loan|' + era + '|0');
    const start = game.turnOnNoSack(cm.startCareer(club, era, undefined, undefined, undefined, undefined,
      { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
    const snapshot = JSON.stringify(start);
    const inherited = start.squad.filter(p => p.onLoan).map(p => [p.name, p.loanFrom, p.openingLoan]);
    if (club === 'Cesena') {
      assert.equal(inherited.length, 11);
      const candidate = cm.marketForScreen(start).find(m => cm.loanWageQuotes(start, m).length);
      assert.ok(candidate);
      assert.equal(cm.loanPurchaseChoices(start, candidate), null);
      assert.equal(cm.loanIn(start, candidate), null);
      assert.equal(JSON.stringify(start), snapshot);
      assert.deepEqual(reload(start).squad.filter(p => p.onLoan).map(p => [p.name, p.loanFrom, p.openingLoan]), inherited);
      console.log(era, club, 'all 11 previous loans kept, refused another');
      continue;
    }
    if (club === 'Liverpool') assert.equal(inherited.length, 1);
    let s = start;
    const signed = [];
    for (const shared of [true, false]) {
      const market = cm.marketForScreen(s);
      for (const card of market) {
        if (cm.doorRefusal(s, card, 'loan') || card.age > 28 || card.position === 'GK') continue;
        const quote = cm.loanPurchaseChoices(s, card)?.january;
        const half = shared ? cm.loanWageQuotes(s, card).at(-1) : undefined;
        const charge = half?.fee ?? cm.loanFeeOf(card);
        if (!quote || quote.fee + charge > s.budget / (shared ? 2 : 1)) continue;
        const before = s.budget;
        const next = cm.loanIn(s, card, true, half?.quote, quote.quote);
        assert.ok(next, era + ' ' + card.name);
        s = reload(next);
        assert.ok(Math.abs(before - s.budget - charge - quote.fee) < 1e-6);
        const row = s.loanExtensions.at(-1);
        assert.equal(row.januaryPurchase.fee, quote.fee);
        assert.equal(row.parentWage, half?.parentWage);
        assert.equal(worldRosterOwner(s, row.key), card.club);
        signed.push({ name: card.name, key: row.key, fee: quote.fee, charge });
        break;
      }
    }
    assert.ok(signed.length > 0);
    assert.deepEqual(s.squad.filter(p => p.onLoan && !signed.some(r => r.key === p.worldRosterKey))
      .map(p => [p.name, p.loanFrom, p.openingLoan]), inherited);
    const balance = extensionBalance(s, club, 0);
    let done = false;
    for (let i = 0; i < 110; i++) {
      const xiIds = cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true);
      const step = cm.playNextEntry({ ...s, xiIds }, { skipHalftime: true });
      assert.ok(!step.blocked);
      s = step.state;
      if (step.kind === 'window') {
        done = true;
        s = reload(s);
        assert.equal(extensionBalance(s, club, 0), balance);
        assert.deepEqual(s.squad.filter(p => p.onLoan).map(p => [p.name, p.loanFrom, p.openingLoan]), inherited);
        for (const { key, name, fee } of signed) {
          assert.equal(worldRosterOwner(s, key), club);
          assert.equal(s.squad.filter(p => p.worldRosterKey === key && !p.onLoan).length, 1);
          assert.equal(s.seasonSignings.filter(t => t.name === name && !t.loan && t.fee === fee).length, 1);
          assert.equal(s.loanExtensions.find(r => r.key === key).settlement, 'purchase');
        }
        break;
      }
      if (i % 6 === 0) s = reload(s);
    }
    assert.ok(done);
    assert.equal(JSON.stringify(start), snapshot);
    console.log(era, club, 'January', s.week, -balance, 'paid for', signed.map(p => p.name).join(', '), 'inherited', inherited.length);
  }
}

// Play an ordinary board through an early dismissal. Use a deliberately
// weak XI to exercise the job-loss path, not to estimate firing rates.
export function checkPurchaseExit({ game, reload }) {
  const { cm, worldRosterOwner } = game;
  const club = 'Everton', parent = 'Nottingham Forest', name = 'Ibrahim Sangaré';
  for (let seed = 0; seed < 6; seed++) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('purchase dismissal ' + seed);
    const initial = cm.startCareer(club, 'now', undefined, undefined, undefined, undefined,
      { ...game.CAREER_RULES, openingEnglishSeed: 143 });
    const card = cm.marketForScreen(initial).find(p => p.name === name && p.club === parent);
    const quote = cm.loanPurchaseChoices(initial, card).january.quote;
    let s = reload(cm.loanIn(initial, card, true, undefined, quote));
    const [{ key }] = s.loanExtensions;
    for (let match = 0; !s.sacked && match < 40 && s.transferWindow !== 'january'; match++) {
      const available = cm.withUpcomingMatchAvailability(s).squad;
      // Reverse selection preference only. The match uses the real ratings.
      const xiIds = cm.autoPickXI(available.map(p => ({ ...p, rating: 120 - p.rating })), cm.FORMATIONS[s.formationIndex], true);
      const step = cm.playNextEntry({ ...s, xiIds }, { skipHalftime: true });
      assert.ok(!step.blocked);
      s = step.state;
    }
    console.log('Seed', seed, 'week', s.week, 'sacked', s.sacked, 'confidence', s.boardConfidence);
    if (!s.sacked || s.transferWindow === 'january') continue;
    assert.equal(s.boardConfidence, 0);
    assert.equal(worldRosterOwner(s, key), parent);
    s = reload(cm.enterWilderness(s));
    for (let i = 0; i < 9 && !s.wilderness.offers.length; i++) s = reload(cm.wildernessWeek(s));
    const job = s.wilderness.offers[0].club;
    const saved = JSON.stringify(s);
    const next = reload(cm.acceptWildernessJob(s, job));
    assert.equal(JSON.stringify(s), saved);
    assert.equal(next.clubName, job);
    assert.equal(next.season, 2);
    assert.equal(next.sacked, false);
    assert.equal(worldRosterOwner(next, key), club);
    assert.equal(next.loanExtensions?.length ?? 0, 0);
    assert.equal(cm.worldRosterFor(next, club).filter(p => p.n === name).length, 1);
    assert.equal(cm.worldRosterFor(next, parent).filter(p => p.n === name).length, 0);
    console.log('Accepted', job, 'after', s.wilderness.weeksOut, 'weeks, one Everton registration in year two');
    return;
  }
  assert.fail('No first-half dismissal in the sample');
}

// Start the same winter tick with the same registration and wages. The
// control has no obligation and leaves the reserved fee in the budget.
export function checkJanuaryBalances({ game, reload, join }) {
  const { cm, worldRosterOwner } = game;
  const club = 'Everton', parent = 'Nottingham Forest', name = 'Ibrahim Sangaré';
  let tick = Date.UTC(2026,7,1);
  Date.now = () => tick++;
  Math.random = game.keyedRng('incoming loan|now|0');
  const start = game.turnOnNoSack(cm.startCareer(club, 'now', undefined, undefined, undefined, undefined,
    { ...game.CAREER_RULES, openingEnglishSeed: 143 }));
  const card = cm.marketForScreen(start).find(p => p.name === name && p.club === parent);
  const terms = cm.loanPurchaseChoices(start, card);
  const split = cm.loanWageQuotes(start, card)[1];
  const { fee } = terms.january;
  for (const team of [club, parent, 'Arsenal']) {
    const step = quote => {
      tick = Date.UTC(2026,7,10);
      Math.random = game.keyedRng('paired|' + team);
      const loan = reload(cm.loanIn(start, card, true, split.quote, quote));
      const [{ key }] = loan.loanExtensions;
      const s = team === club ? loan : reload(join(loan, team, 'Premier League'));
      cm.settleTransferDeadline(s);
      // Isolate the window tick. Full seasons are covered by --purchase.
      s.week = s.calendar.findIndex(e => e.type === 'window');
      const before = reload(s);
      const { kind, state } = cm.playNextEntry(before, { skipHalftime: true });
      assert.equal(kind, 'window');
      const after = reload(state);
      assert.equal(worldRosterOwner(before, key), parent);
      assert.equal(worldRosterOwner(after, key), quote === terms.plain ? parent : club);
      return { before, after };
    };
    const plain = step(terms.plain);
    const buy = step(terms.january.quote);
    const diff = at => Math.round((buy[at].budget - plain[at].budget) * 1e8) / 1e8;
    const wage = at => cm.wageBill(buy[at]) - cm.wageBill(plain[at]);
    console.log(team, 'budget changes vs plain', diff('before'), diff('after'), 'payroll', wage('before'), wage('after'));
    assert.equal(diff('before'), team === club ? -fee : 0);
    assert.equal(diff('after'), team === club ? -fee : team === parent ? fee : 0);
    assert.equal(wage('before'), 0);
    assert.equal(wage('after'), team === club ? 13 : team === parent ? -13 : 0);
  }
}
