// Run via clubManagerCareerContinuity.mjs --promotion. A voluntary no-fee
// season, with normal wages, board pressure and the real promotion rules.
import assert from 'node:assert/strict';
import { manage } from './clubManagerHistoricBoard.mjs';
import { strategy } from './clubManagerInterventions.mjs';

// First-year finish, then second-year finish on Medium and Easy.
// A dismissal is a separate outcome. It cannot decide the final table.
const starts = [
  [2005, 'Bochum', 1, 9, 12],
  [2010, 'Hertha BSC', 1, 13, 17],
  [2015, 'Freiburg', 2, 14, 15],
  [2020, 'Hamburg', 1, 'dismissed', 18],
];

export function checkPromotions({ game, storage, reopen, checkTable, rules }) {
  const { cm } = game;
  const kickoff = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const rebuild = s => [...s.boardObjectives.filter(o => !game.isBoardAsk(o.id)), ...game.buildBoardAsks(s)];
  const record = { reloads: 0, peakChars: 0, promoted: 0, stayed: 0, relegated: 0, dismissed: 0, matches: 0 };
  function save(s) {
    const loaded = reopen(s, record);
    assert.equal(loaded.wageCap, s.wageCap);
    assert.equal(cm.wageBill(loaded), cm.wageBill(s));
    assert.deepEqual(loaded.leagueOverrides, s.leagueOverrides);
    assert.deepEqual(loaded.bundesligaPlayoff, s.bundesligaPlayoff);
    assert.deepEqual(loaded.table, s.table);
    assert.equal(loaded.sacked, s.sacked);
    return loaded;
  }

  for (const [year, club, first, medium, easy] of starts) for (const level of ['normal', 'easy']) {
    let tick = Date.UTC(2026, 7, 1);
    Date.now = () => tick++;
    Math.random = game.keyedRng('first-german|' + year + '|' + club);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    const fresh = cm.startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, rules);
    let s = save(game.setUpCareer(kickoff(fresh), { level, noSack: false }, rebuild));
    const top = 'bundesliga' + year;
    const lower = 'zweite' + year;
    const second = level === 'normal' ? medium : easy;
    for (const season of [1, 2]) {
      const key = [year, club, level, season].join(' ');
      assert.equal(cm.careerLeagueOf(s).id, season === 1 ? lower : top, key);
      assert.equal(s.season, season, key);
      assert.equal(s.clubName, club, key);
      assert.equal(game.levelFrom(s), level, key);
      assert.ok(!s.startOptions?.noSack && !s.sacked, key);
      const budget = s.budget;
      let warned = false, maxShare = 0;
      for (let i = 0; i < 180 && s.week < s.calendar.length && !s.sacked; i++) {
        const turn = cm.playNextEntry(s, { skipHalftime: true });
        s = turn.state;
        if (turn.report) record.matches++;
        if (turn.report?.events.some(e => e.includes('running out of patience'))) warned = true;
        const share = cm.wageBill(s) / cm.wageCapOf(s);
        assert.ok(share > 0 && share <= 1, key);
        maxShare = Math.max(maxShare, share);
        assert.ok(s.budget >= 0, key);
        assert.equal(s.seasonSignings?.length ?? 0, 0, key);
      }
      s = save(s);
      const position = cm.leaguePosition(s);
      console.log('Promotion budget', key, budget, s.budget, maxShare, position, s.sacked);
      if (s.sacked) {
        assert.equal(season, 2, key);
        assert.equal(second, 'dismissed', key);
        assert.ok(warned && s.week < s.calendar.length && !cm.historicGermanRace(s), key);
        record.dismissed++;
        break;
      }
      assert.equal(s.week, s.calendar.length, key);
      assert.equal(position, season === 1 ? first : second, key);
      const race = cm.historicGermanRace(s);
      assert.equal(race.year, year + season - 1, key);
      for (const id of [top, lower]) assert.equal(Object.keys(s.pairResults[id]).length, 306, key);
      const change = game.germanExchange(race, s.bundesligaPlayoff?.tie);
      assert.ok(change, key);
      if (season === 1) {
        assert.ok(change.up.includes(club), key);
        record.promoted++;
      } else {
        assert.equal(change.down.includes(club), position >= 17, key);
        if (change.down.includes(club)) record.relegated++;
        else record.stayed++;
      }
      const end = cm.finishSeason(s);
      checkTable(end);
      const review = save(end.state);
      s = save(kickoff(cm.startNextSeason(review)));
      assert.equal(s.season, season + 1, key);
      assert.equal(s.clubName, club, key);
      assert.equal(cm.careerLeagueOf(s).id, change.top.includes(club) ? top : lower, key);
      assert.equal(s.leagueOverrides[top].includes(club), change.top.includes(club), key);
      assert.equal(s.leagueOverrides[lower].includes(club), !change.top.includes(club), key);
      assert.equal(s.history.at(-1).points, end.summary.points, key);
    }
  }
  assert.deepEqual([record.promoted, record.stayed, record.relegated, record.dismissed], [8, 5, 2, 1]);
  console.log('Promotion totals', JSON.stringify(record));
}

// Start every club before selecting the lowest balance. Never select a club
// or replay a season based on whether its promotion bid succeeds.
export function checkSmallBudgets({ game, storage, reopen, checkTable, rules }) {
  const { cm } = game;
  const kickoff = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  const rebuild = s => [...s.boardObjectives.filter(o => !game.isBoardAsk(o.id)), ...game.buildBoardAsks(s)];
  const { clubKeyOf, PRIMARY_RIVAL, acceptsDestination } = game;
  const rivals = new Map(Object.entries(PRIMARY_RIVAL).map(([a, b]) => [clubKeyOf(a), clubKeyOf(b)]));
  const refused = {};
  // Independently check the player actually bought against the rule used by
  // computer managers. Do not filter the candidates or change their order.
  function buyPlayer(s, p) {
    const deal = cm.buyPlayer(s, p);
    assert.ok(deal);
    const buyer = cm.eraClubDefFor(s.clubName, s.eraId, s);
    const seller = cm.eraClubDefFor(p.club, s.eraId, s);
    const a = clubKeyOf(buyer.name), b = clubKeyOf(seller.name);
    const rival = rivals.get(a) === b || rivals.get(b) === a;
    if (!acceptsDestination(p, seller.tier, buyer, rival)) refused[p.name] = (refused[p.name] ?? 0) + 1;
    return deal;
  }
  const audited = { ...game, cm: { ...cm, buyPlayer } };
  const record = { starts: 0, reloads: 0, peakChars: 0, matches: 0, signed: 0, promoted: 0,
    dismissed: 0, stayed: 0, relegated: 0, firedAfterPromotion: 0, finishedSecond: 0 };
  for (const year of [2005, 2010, 2015, 2020]) {
    const era = 'era' + year;
    const top = 'bundesliga' + year, lower = 'zweite' + year;
    const teams = cm.openingGermanField(era)[lower];
    assert.equal(new Set(teams).size, 18);
    let tested = 0;
    for (const club of teams) {
      const key = year + ' ' + club;
      let tick = Date.UTC(2026, 7, 1);
      Date.now = () => tick++;
      Math.random = game.keyedRng('first-german|' + year + '|' + club);
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      const fresh = cm.startCareer(club, era, undefined, undefined, undefined, undefined, rules);
      let s = game.setUpCareer(kickoff(fresh), { level: 'normal', noSack: false }, rebuild);
      assert.ok(s.budget >= 3, key);
      if (s.budget !== 3) continue;
      tested++;
      record.starts++;
      for (let season = 1; season <= 2; season++) {
        s = reopen(s, record);
        assert.equal(s.season, season, key);
        assert.equal(cm.careerLeagueOf(s).id, season === 1 ? lower : top, key);
        assert.equal(game.levelFrom(s), 'normal', key);
        assert.ok(!s.startOptions.noSack && !s.sacked, key);
        // Record fees in tenths of a million. Extra income cannot raise the limit.
        const sample = { ceiling: 30, spent: 0, market: true, interval: true, signed: 0, windows: 0,
          breaks: 0, changes: 0, answers: 0, promises: 0, changed: 0, light: 0 };
        assert.equal(s.playerDestinations, rules.playerDestinations, key);
        assert.ok(s.marketFit, key);
        const plan = strategy(audited, key, sample);
        const start = s.budget;
        for (let step = 0; step < 180 && s.week < s.calendar.length && !s.sacked; step++) {
          const bought = plan.recruit(s);
          if (bought !== s) {
            s = reopen(bought, record);
            assert.equal(cm.wageBill(s), cm.wageBill(bought), key);
            // JSON leaves out the optional loan field on permanent purchases.
            assert.equal(JSON.stringify(s.seasonSignings), JSON.stringify(bought.seasonSignings), key);
            assert.ok(!s.seasonSignings.at(-1).loan, key);
            assert.ok(cm.wageBill(s) <= cm.wageCapOf(s), key);
          }
          const turn = plan.play(manage(cm, s, sample));
          if (turn.report) record.matches++;
          s = turn.state;
          assert.ok(s.budget >= 0, key);
        }
        s = reopen(s, record);
        const fees = s.seasonSignings ?? [];
        assert.equal(fees.length, sample.signed, key);
        assert.equal(fees.reduce((n, p) => n + Math.round(p.fee * 10), 0), sample.spent, key);
        assert.ok(sample.spent <= 30);
        record.signed += fees.length;
        const position = cm.leaguePosition(s);
        console.log('Small budget', JSON.stringify({ year, club, season, start, signed: sample.signed,
          spent: sample.spent / 10, position, week: s.week, dismissed: s.sacked, budget: s.budget }));
        if (s.sacked) {
          record[season === 1 ? 'dismissed' : 'firedAfterPromotion']++;
          break;
        }
        assert.equal(s.week, s.calendar.length, key);
        const race = cm.historicGermanRace(s);
        assert.ok(race, key);
        const change = game.germanExchange(race, s.bundesligaPlayoff?.tie);
        assert.ok(change, key);
        const end = cm.finishSeason(s);
        checkTable(end);
        const next = reopen(kickoff(cm.startNextSeason(reopen(end.state, record))), record);
        assert.equal(next.playerDestinations, rules.playerDestinations, key);
        const up = change.top.includes(club);
        assert.equal(cm.careerLeagueOf(next).id, up ? top : lower, key);
        assert.equal(next.history.at(-1).points, end.summary.points, key);
        if (season === 2) record[up ? 'stayed' : 'relegated']++;
        else if (!up) { record.finishedSecond++; break; }
        else record.promoted++;
        s = next;
      }
    }
    assert.equal(tested, { 2005: 10, 2010: 8, 2015: 10, 2020: 10 }[year]);
  }
  assert.equal(record.starts, 38);
  assert.equal(record.promoted + record.dismissed + record.finishedSecond, record.starts);
  assert.equal(record.stayed + record.relegated + record.firedAfterPromotion, record.promoted);
  assert.ok(record.signed > 0);
  assert.deepEqual(refused, rules.playerDestinations ? {} : {
    'Jens Lehmann': 4, 'Andrea Barzagli': 5, 'Giorgio Chiellini': 7,
  });
  console.log('Limited totals', JSON.stringify(record), 'Outside destination rules', JSON.stringify(refused));
}
