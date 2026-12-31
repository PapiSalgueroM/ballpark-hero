// Normal board decisions and actual job applications throughout. A single
// saved promotion per club feeds both strategies and their reload checks.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { improveXI } from './clubManagerEnglishCareers.mjs';

// Year, draw, destination, title points and summer funds, measured before
// adding the strategy branches. No injected offers, promotions or money.
const starts = [
  [2005, 1, 'Cardiff City', 93, 29.93],
  [2010, 4, 'Millwall', 105, 29.54],
  [2015, 4, 'Huddersfield Town', 100, 29.39],
  [2020, 1, 'Barnsley', 93, 29.64],
  [2026, 1, 'Burnley', 88, 73.10],
  [2026, 4, 'Wolves', 103, 90],
];

export function checkPromotedBoard({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const initial = cm.engineRegistrations(), clock = Date.now, random = Math.random;
  const stats = { reloads: 0, peakChars: 0 };
  const save = s => reopen(s, stats);
  function reset(key) {
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.restoreEngineRegistrations(initial);
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng(key);
  }
  const pick = s => ({ ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad,
    cm.FORMATIONS[s.formationIndex], true) });
  const begin = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  function promote([year, seed, club, points, cash]) {
    reset(['promotion', year, 'Everton', seed].join('|'));
    const era = year === 2026 ? 'now' : 'era' + year;
    const suffix = year === 2026 ? '' : year;
    let s = begin(cm.startCareer('Everton', era, undefined, undefined, undefined, undefined, game.CAREER_RULES));
    for (let step = 0; step < 16 && !s.sacked; step++) s = cm.playNextEntry(s, { skipHalftime: true }).state;
    assert.ok(!s.sacked && !s.startOptions?.noSack);
    const division = 'championship' + suffix;
    const jobs = cm.applyTargets(s).filter(t => t.leagueId === division).sort((a, b) => a.pos - b.pos);
    const target = jobs.find(t => !cm.jobApplyRefusal(s, t.club));
    assert.equal(target?.club, club);
    assert.equal(target.pos, 1);
    s = save(cm.applyForJob(s, club));
    for (let i = 0; i < 10 && !s.sacked && s.jobHunt?.open?.status === 'pending'; i++) {
      s = cm.playNextEntry(s, { skipHalftime: true }).state;
    }
    assert.equal(s.jobHunt?.open?.status, 'accepted');
    s = save(game.joinClubNow(s));
    assert.deepEqual([s.clubName, cm.careerLeagueOf(s).id], [club, division]);
    for (let step = 0; step < 160 && !s.sacked && s.week < s.calendar.length; step++) {
      if (cm.nextFixture(s).kind === 'match') s = pick(s);
      s = cm.playNextEntry(s, { skipHalftime: true }).state;
      if (step % 8 === 5) s = save(s);
    }
    assert.ok(!s.sacked && !s.startOptions?.noSack);
    const end = cm.finishSeason(save(s));
    checkTable(end);
    assert.deepEqual([end.summary.position, end.summary.points, end.summary.fate], [1, points, 'up']);
    const quote = game.summerFinanceQuote(end.state, 1);
    assert.equal(quote.divisionBasis, 'settled');
    assert.equal(quote.opening, cash);
    const next = save(cm.startNextSeason(end.state));
    assert.deepEqual([next.budget, cm.careerLeagueOf(next).id, next.season], [cash, 'premier' + suffix, 2]);
    const opponents = next.leagueClubs.filter(n => n !== club).sort();
    const schedule = next.calendar.filter(e => e.type === 'league').map(e => cm.fixtureFor(next, e));
    assert.equal(new Set(opponents).size, 19);
    for (const home of [true, false]) {
      assert.deepEqual(schedule.filter(f => f.home === home).map(f => f.opponent).sort(), opponents);
    }
    console.log('PROMOTION', year, club, points, cash, next.squad.length, cm.wageBill(next), cm.wageCapOf(next));
    return storage.get(cm.SAVE_KEY);
  }

  // Prioritise thin positions, with different parents. A league fixture
  // against the parent is a useful test of the resulting team sheet.
  function borrow(s, records) {
    const positions = new Set(), parents = new Set();
    for (let i = 0; i < 2 && cm.squadPlacesUsed(s) < 30; i++) {
      const room = cm.wageCapOf(s) - cm.wageBill(s);
      const count = new Map();
      for (const p of s.squad) count.set(p.position, (count.get(p.position) || 0) + 1);
      const candidates = game.marketForMe(s, cm.marketForScreen(s)).filter(p =>
        p.club !== s.clubName && s.leagueClubs.includes(p.club) && !parents.has(p.club) &&
        !positions.has(p.position) && cm.loanEligible(s, p) && p.position !== 'GK')
        .sort((a, b) => (count.get(a.position) || 0) - (count.get(b.position) || 0) ||
          b.rating - a.rating || a.age - b.age);
      let signed;
      for (const p of candidates) {
        if (cm.doorRefusal(s, p, 'loan')) continue;
        const split = cm.loanWageQuotes(s, p).at(-1);
        const cost = split?.fee ?? cm.loanFeeOf(p);
        const wage = (split?.wage ?? cm.wageFor(p)) - (split?.parentWage ?? 0);
        const steps = Math.max(0, Math.ceil((wage - room) / cm.WAGE_ROOM_STEP.weekly));
        const quote = steps && cm.wageRoomQuote(s, steps);
        if (steps ? !quote || quote.budget < cost : s.budget < cost) continue;
        const funded = steps ? cm.buyWageRoom(s, steps) : s;
        assert.equal(funded.budget, steps ? quote.budget : s.budget);
        signed = cm.loanIn(funded, p, true, split?.quote);
        assert.ok(signed, 'Quoted loan refused for ' + p.name);
        assert.equal(signed.budget, cm.afterTransferCost(funded, cost));
        assert.equal(cm.wageBill(signed), cm.wageBill(s) + wage);
        assert.ok(cm.wageBill(signed) <= cm.wageCapOf(signed));
        assert.equal(cm.activeLoans(signed), cm.activeLoans(s) + 1);
        const arrival = signed.squad.at(-1);
        assert.ok(arrival.onLoan && arrival.loanFrom === p.club && arrival.name === p.name);
        records.push({ name: p.name, parent: p.club, wage, fee: cost, steps, split: !!split });
        parents.add(p.club);
        positions.add(p.position);
        break;
      }
      assert.ok(signed, s.clubName + ' needs a second loan candidate');
      s = pick(signed);
    }
    return s;
  }
  function simulate(raw, club, plan, reload) {
    reset('top flight|' + club);
    let s = begin(cm.loadCareer(raw));
    const trace = [], loans = [], purchases = [], windows = new Set();
    let missed = 0;
    const row = state => state.table.find(t => t.club === club);
    const snapshot = state => hash([state.week, state.boardObjectives, state.budget, cm.wageBill(state), cm.wageCapOf(state),
      state.xiIds, state.boardConfidence, state.sacked, state.table, state.pairResults, state.loanExtensions,
      state.squad.map(p => [p.id, p.name, p.rating, p.wage, p.fitness, p.contractYears, p.loanFrom, p.onLoan, p.morale])]);
    const check = state => {
      if (!reload) return state;
      const before = snapshot(state);
      const loaded = save(state);
      assert.equal(snapshot(loaded), before, club + ' changed after reloading in week ' + state.week);
      return loaded;
    };
    for (let step = 0; step < 180 && !s.sacked && s.week < s.calendar.length; step++) {
      assert.equal(s.clubName, club);
      assert.ok(!s.startOptions?.noSack);
      if (s.transferWindow && !windows.has(s.transferWindow)) {
        windows.add(s.transferWindow);
        s = pick(s);
        if (plan === 'depth' && s.transferWindow === 'summer') s = borrow(s, loans);
        s = improveXI(game, s, plan === 'depth' ? 'spread' : 'flex', purchases, plan === 'depth' ? 2 : 4);
        assert.ok(cm.wageBill(s) <= cm.wageCapOf(s));
        assert.ok(s.budget >= 0 && cm.squadPlacesUsed(s) <= 30);
        s = check(s);
      }
      if (reload && step % 6 === 3) s = check(s);
      const fx = cm.nextFixture(s);
      if (fx.kind === 'match') s = pick(s);
      const held = s.squad.filter(p => p.onLoan && fx.competition === 'league' && p.loanFrom === fx.opponent);
      assert.deepEqual([...cm.parentLoanAbsences(s)].sort(), held.map(p => p.id).sort());
      for (const p of held) assert.ok(!cm.effectiveXIWithSlots(s).some(t => t.p.id === p.id));
      const tick = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!tick.blocked, tick.blocked);
      if (tick.kind === 'match') missed += held.length;
      s = tick.state;
      trace.push(snapshot(s));
    }
    const final = check(s);
    const summary = row(final);
    const games = summary.w + summary.d + summary.l;
    let outcome, nextCash, nextJob;
    if (final.sacked) {
      assert.equal(final.boardConfidence, 0);
      outcome = 'dismissed';
      let out = check(cm.enterWilderness(final)), joined;
      for (let w = 0; w <= 26; w++) {
        for (const { club: dest } of out.wilderness.offers) {
          joined = cm.acceptWildernessJob(out, dest);
          if (joined) {
            assert.equal(joined.clubName, dest);
            break;
          }
        }
        if (joined) break;
        out = check(cm.wildernessWeek(out));
      }
      assert.ok(joined, club + ' did not find another job');
      const back = check(joined);
      assert.ok(!back.sacked && !back.wilderness && !back.startOptions?.noSack);
      assert.equal(back.season, final.season + 1);
      nextJob = back.clubName;
      assert.equal(check(cm.playNextEntry(back, { skipHalftime: true }).state).clubName, nextJob);
    } else {
      assert.equal(final.week, final.calendar.length);
      assert.equal(games, 38);
      const end = cm.finishSeason(final);
      checkTable(end);
      const expected = final.eraId === 'now' ? cm.clubDefFor(club).expectation
        : cm.eraClubDefFor(club, final.eraId, final).expectation;
      const fate = end.summary.position > 17 ? 'down' : expected > 17 ? 'escape' : undefined;
      assert.equal(end.summary.fate, fate);
      assert.equal(end.summary.position, cm.leaguePosition(final));
      const quote = game.summerFinanceQuote(end.state, end.summary.position);
      const next = check(begin(cm.startNextSeason(end.state)));
      assert.equal(next.budget, quote.opening);
      assert.equal(cm.careerLeagueOf(next).name, quote.division);
      const target = end.summary.position > 17 ? 'championship' : 'premier';
      assert.equal(cm.careerLeagueOf(next).id, target + (final.eraId === 'now' ? '' : final.startYear));
      nextCash = next.budget;
      outcome = end.summary.fate || 'stayed';
      for (const { name } of loans) assert.ok(!next.squad.some(p => p.name === name && p.onLoan));
    }
    return { games, points: summary.pts, outcome, nextCash, nextJob, loans, missed, purchases: purchases.length, trace };
  }
  try {
    for (const entry of starts) {
      const raw = promote(entry);
      const club = entry[2];
      if (process.env.CM_PROMOTION_FIXTURES && entry[0] === 2005) {
        writeFileSync(join(process.env.CM_PROMOTION_FIXTURES, 'cardiff.json'), raw, { flag: 'wx' });
      }
      for (const plan of ['starters', 'depth']) {
        const direct = simulate(raw, club, plan, false);
        const restored = simulate(raw, club, plan, true);
        assert.deepEqual(restored, direct, club + ' ' + plan);
        const { trace, ...report } = restored;
        console.log('PLAN', entry[0], club, plan, JSON.stringify(report), hash(trace));
      }
    }
    console.log('PROMOTED BOARD', JSON.stringify(stats));
  } finally {
    cm.restoreEngineRegistrations(initial);
    Date.now = clock;
    Math.random = random;
  }
}
