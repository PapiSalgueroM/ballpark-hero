import assert from 'node:assert/strict';
import { checkFounderReturn } from './clubManagerFoundingCup.mjs';

// Promotion Year, target, summer cash, then finish, points, next summer
// and purchases for an unchanged squad and a club trading in both windows.
const controls = {
  2020: [4, 17, 70.64, [20, 9, 75.85, 0], [20, 10, 65.23, 7]],
  2015: [4, 17, 69.94, [19, 15, 75.1, 0], [19, 22, 61.64, 4]],
  2005: [6, 10, 178.33, [20, 32, 192.02, 0], [5, 62, 156.32, 5]],
  2010: [7, 17, 136.02, [20, 9, 148.62, 0], [20, 18, 126.81, 7]],
};

export function checkFirstSeasonBack(context, rules) {
  const { game, storage, hash, checkTable, reopen, improveXI } = context;
  const { cm } = game;
  const log = { seasons: 0, games: 0, reloads: 0, peakChars: 0, stayed: 0, purchases: 0 };
  const random = Math.random, now = Date.now;
  function season(year, bytes, policy, interval) {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    let clock = Date.UTC(2027, 7, 1), draws = 0;
    Date.now = () => clock++;
    const rng = game.keyedRng('back|' + year + '|' + policy);
    Math.random = () => { draws++; return rng(); };
    let s = cm.loadCareer(bytes);
    const [number, target, budget, hold, trade] = controls[year];
    assert.ok(s.startOptions.noSack);
    assert.deepEqual([s.season, s.boardObjectives.find(o => o.id === 'league').target, s.budget], [number, target, budget]);
    const opening = s.customClub.boardOpeningXI;
    const summer = cm.openingBoardClub(s).tier;
    assert.equal(s.customClub.marketTier, summer);
    const trace = [], windows = new Map(), recruits = [];
    function observe(state) {
      return {
        week: state.week, draws, clock, rank: cm.leaguePosition(state),
        table: hash(state.table), results: hash(state.resultLog), cup: hash(state.cupBracket),
        fixtures: hash(state.pairResults), board: state.boardConfidence, goals: hash(state.boardObjectives),
        tier: state.customClub.marketTier, registered: cm.engineRegistrations().custom.xi,
        cash: state.budget, gate: state.finance.seasonGate, books: hash(state.books.season),
        squad: hash(state.squad.map(p => [p.id, p.age, p.rating, p.contractYears, p.wage, p.fitness, p.morale, p.lastTen])),
      };
    }
    for (let i = 0; i < 160; i++) {
      if (interval && i && i % interval === 0) s = reopen(s, log);
      assert.equal(cm.engineRegistrations().custom.xi, opening);
      s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad,
        cm.FORMATIONS[s.formationIndex], true) };
      const window = s.transferWindow;
      if (window && !windows.has(window)) {
        windows.set(window, s.customClub.marketTier);
        if (policy === 'flex') s = improveXI(game, s, policy, recruits);
      }
      if (window) assert.equal(s.customClub.marketTier, windows.get(window));
      const tick = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!tick.blocked, tick.blocked);
      s = tick.state;
      assert.ok(!s.sacked);
      trace.push(observe(s));
      if (tick.kind === 'seasonOver') break;
      assert.ok(i < 159);
    }
    assert.deepEqual([...windows.keys()], ['summer', 'january']);
    const end = cm.finishSeason(s);
    checkTable(end);
    const { position, points, fate, wins, draws: ties, losses } = end.summary;
    assert.equal(wins + ties + losses, 38);
    assert.equal(fate, position > 17 ? 'down' : undefined);
    assert.ok(!end.state.sacked);
    const quote = game.summerFinanceQuote(end.state, position);
    assert.equal(quote.divisionBasis, 'settled');
    const previous = { ...end.state.customClub };
    const next = reopen(game.openTrainingYear(cm.startNextSeason(end.state)), log);
    assert.deepEqual(end.state.customClub, previous);
    assert.equal(next.budget, quote.opening);
    assert.equal(next.season, number + 1);
    assert.equal(next.customClub.boardOpeningXI, cm.squadXIAvg(next.squad));
    assert.equal(next.customClub.marketTier, cm.openingBoardClub(next).tier);
    assert.equal(cm.careerLeagueOf(next).id, (fate === 'down' ? 'championship' : 'premier') + year);
    assert.equal(next.calendar.filter(e => e.type === 'league').length, fate === 'down' ? 46 : 38);
    assert.deepEqual([position, points, next.budget, recruits.length], policy === 'none' ? hold : trade);
    trace.push(observe(next));
    log.games += wins + ties + losses;
    log.seasons++;
    log.purchases += recruits.length;
    if (position <= 17) log.stayed++;
    return { result: { year, policy, target, budget, position, points, next: next.budget,
      tiers: [...windows.values()], buys: recruits.length, draws }, recruits, trace };
  }
  function follow(year, bytes) {
    assert.ok(bytes);
    for (const policy of ['none', 'flex']) {
      const straight = season(year, bytes, policy, 0);
      const resumed = season(year, bytes, policy, 5);
      assert.deepEqual(resumed.result, straight.result);
      assert.deepEqual(resumed.recruits, straight.recruits);
      assert.equal(resumed.trace.length, straight.trace.length);
      resumed.trace.forEach((step, i) => assert.deepEqual(step, straight.trace[i], year + ' ' + policy + ' entry ' + (i + 1)));
      console.log('First season back', JSON.stringify(straight.result));
    }
  }
  try {
    checkFounderReturn(context, { ...rules, foundingWindowTier: 1 }, false, follow);
    assert.equal(log.seasons, 16);
    assert.equal(log.games, 608);
    console.log('Return season audit', JSON.stringify(log));
  } finally {
    Date.now = now;
    Math.random = random;
  }
}
