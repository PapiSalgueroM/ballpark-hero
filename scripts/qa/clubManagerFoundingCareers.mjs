// Exercise the same save and season transitions as a custom English or Spanish club.
// Leave dismissals to the separate --summer --board --rotation --jobs sample.
// Here the founder stays for twelve complete years, even after relegation.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';
import { improveXI } from './clubManagerEnglishCareers.mjs';

export function checkFoundingCareers({ game, storage, reopen, checkTable, hash }, league = 'premier') {
  assert.ok(league === 'premier' || league === 'laliga');
  const spain = league === 'laliga';
  const { cm } = game;
  const previous = cm.engineRegistrations();
  const records = [], offers = [];
  try {
    for (const year of [2005, 2010, 2015, 2020, 2026]) {
      const record = { signings: 0, reloads: 0, peakChars: 0, games: 0, purchases: 0,
        renewals: 0, retained: 0, retired: 0, up: 0, down: 0 };
      const { fresh } = foundClub(game, storage, game.CAREER_RULES, record,
        year === 2026 ? 'now' : 'era' + year, spain ? 150 : year === 2020 ? 9 : 8, league);
      const original = fresh.customClub.replacedClub;
      const name = fresh.clubName;
      assert.equal(fresh.startYear, year);
      assert.equal(fresh.customClub.leagueId, year === 2026 ? league : league + year);
      assert.equal(fresh.squad.length, 15);
      assert.ok(fresh.squad.every(p => !p.generated));
      const read = state => {
        const stamp = s => hash([s.customClub, s.budget, s.xiIds, s.leagueClubs, s.table,
          s.squad.map(p => [p.id, p.name, p.worldRosterKey, p.wage, p.contractYears])]);
        const before = stamp(state);
        const loaded = reopen(state, record);
        assert.equal(stamp(loaded), before, year + ' changed roster, wages or results');
        assert.equal(loaded.clubName, name);
        assert.equal(loaded.customClub.replacedClub, original);
        assert.equal(loaded.leagueClubs.filter(c => c === name).length, 1);
        assert.ok(!loaded.leagueClubs.includes(original));
        assert.equal(new Set(loaded.squad.map(p => p.id)).size, loaded.squad.length);
        return loaded;
      };
      const begin = state => read(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...state, worldRatingSeason: state.season })));
      let s = begin(game.turnOnNoSack(fresh));
      const history = [];
      for (let season = 1; season <= 12; season++) {
        const label = year + ' season ' + season;
        const division = cm.careerLeagueOf(s);
        assert.equal(s.season, season, label);
        assert.equal(s.history.length, season - 1, label);
        assert.equal(s.customClub.leagueId, division.id, label);
        assert.equal(new Set(s.xiIds).size, 11, label);
        assert.ok(s.xiIds.every(id => s.squad.some(p => p.id === id)), label);
        const opponents = s.leagueClubs.filter(c => c !== name).sort();
        const schedule = s.calendar.filter(e => e.type === 'league').map(e => cm.fixtureFor(s, e));
        for (const home of [true, false]) {
          assert.deepEqual(schedule.filter(m => m.home === home).map(m => m.opponent).sort(), opponents, label);
        }
        const renewed = [];
        for (const p of cm.expiringPlayers(s).filter(p => s.xiIds.includes(p.id))) {
          const years = cm.renewalLengthOptions(s, p).find(term => term >= 3 && term > p.contractYears);
          if (!years) continue;
          const terms = cm.renewalTerms(p, years);
          if (terms.fee > s.budget) continue;
          const signed = cm.renewContract(s, p.id, years);
          assert.ok(signed, label + ' ' + p.name);
          assert.equal(signed.budget, cm.afterTransferCost(s, terms.fee), label);
          const player = signed.squad.find(t => t.id === p.id);
          assert.deepEqual([player.name, player.wage, player.contractYears], [p.name, terms.wage, years]);
          renewed.push(player);
          record.renewals++;
          s = signed;
        }
        if (renewed.length) s = read(s);
        const recruits = [], windows = new Set();
        for (let step = 0; step < 180; step++) {
          if (season > 1) {
            s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true) };
            if (s.transferWindow && !windows.has(s.transferWindow)) {
              windows.add(s.transferWindow);
              s = read(improveXI(game, s, 'flex', recruits));
            }
          }
          const tick = cm.playNextEntry(s, { skipHalftime: true });
          s = tick.state;
          assert.ok(!s.sacked, label);
          if (step % 8 === 4) s = read(s);
          if (tick.kind === 'seasonOver') break;
          assert.ok(step < 179, label + ' calendar stalled');
        }
        const end = cm.finishSeason(read(s));
        checkTable(end);
        const { position, points, wins, draws, losses, fate } = end.summary;
        assert.equal(wins + draws + losses, opponents.length * 2, label);
        record.games += wins + draws + losses;
        record.purchases += recruits.length;
        const quote = game.summerFinanceQuote(end.state, position);
        // Historical La Liga is a fixed field. The current season has a linked Segunda.
        if (spain && year !== 2026) {
          assert.equal(quote.divisionBasis, 'current', label);
          assert.equal(quote.division, 'La Liga', label);
        } else assert.equal(quote.divisionBasis, 'settled', label);
        const saved = read(end.state);
        // Keep a copy only. Taking a job inside the loop would change the next
        // summer's random draws and the promotion paths we are comparing.
        const destinations = new Set();
        for (const offer of end.summary.offers) {
          assert.ok(offer.club !== name && offer.club !== original, label);
          assert.ok(!destinations.has(offer.club), label + ' repeated offer from ' + offer.club);
          destinations.add(offer.club);
        }
        if (destinations.size) {
          offers.push({ year, season, name, original, club: [...destinations][0], raw: storage.get(cm.SAVE_KEY) });
        }
        s = begin(cm.startNextSeason(saved));
        assert.equal(s.season, season + 1, label);
        assert.equal(s.budget, quote.opening, label);
        if (spain) {
          assert.equal(s.summerBudget.usualAllocation, quote.usualAllocation, label);
          assert.equal(s.summerBudget.allocation, quote.allocation, label);
          assert.equal(s.summerBudget.carried, quote.carried, label);
          assert.equal(s.summerBudget.unspent, saved.budget, label);
          console.log('CASH', year, season, saved.budget, quote.carried, quote.allocation, quote.opening, s.budget);
        }
        assert.equal(s.history.length, season, label);
        const next = cm.careerLeagueOf(s);
        assert.equal(next.name, quote.division, label);
        if (fate === 'down' || fate === 'up') {
          const suffix = year === 2026 ? '' : String(year);
          const top = spain ? ['laliga', 'La Liga'] : ['premier' + suffix, 'Premier League'];
          const lower = spain ? ['segunda', 'Segunda División']
            : ['championship' + suffix, year === 2026 ? 'EFL Championship' : 'Championship'];
          assert.deepEqual([division.id, division.name], fate === 'down' ? top : lower, label);
          assert.deepEqual([next.id, next.name], fate === 'up' ? top : lower, label);
          record[fate]++;
        } else assert.equal(next.id, division.id, label);
        for (const p of renewed) {
          const retained = s.squad.find(t => t.id === p.id);
          if (retained) {
            assert.deepEqual([retained.name, retained.contractYears, retained.wage],
              [p.name, p.contractYears - 1, p.wage], label + ' ' + p.name);
            record.retained++;
          } else {
            assert.ok(s.retiredLastSummer?.some(t => t.name === p.name), label + ' lost ' + p.name);
            record.retired++;
          }
        }
        history.push([season, division.id, position, points, next.id, s.budget, recruits.length, renewed.length]);
        console.log('SEASON', year, ...history.at(-1));
      }
      assert.equal(s.season, 13);
      assert.equal(record.renewals, record.retained + record.retired);
      assert.ok(record.purchases && record.renewals);
      records.push(record);
      console.log('FOUNDED', year, JSON.stringify(record), hash(history));
    }
    assert.equal(records.length, 5);
    assert.ok(records.some(r => r.down && r.up));
    assert.ok(offers.length, 'No job changes to exercise');
    const moves = { reloads: 0, peakChars: 0 };
    for (const { year, season, name, original, club, raw } of offers) {
      game.saveFence.release(cm.SAVE_KEY);
      storage.clear();
      const from = cm.loadCareer(raw);
      assert.equal(from.clubName, name);
      assert.equal(from.season, season);
      assert.equal(from.customClub.replacedClub, original);
      const moved = cm.startNextSeason(from, club);
      const joined = reopen(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...moved, worldRatingSeason: moved.season })), moves);
      assert.equal(joined.season, season + 1);
      assert.equal(joined.clubName, club);
      assert.ok(!joined.customClub && !joined.leagueClubs.includes(name));
      assert.ok(!game.worldRosterView(joined).records.some(r => r.owner === name));
      assert.equal(joined.history.at(-1).club, name);
      assert.equal(new Set(joined.xiIds).size, 11);
      assert.ok(joined.xiIds.every(id => joined.squad.some(p => p.id === id)));
      const next = reopen(cm.playNextEntry(joined, { skipHalftime: true }).state, moves);
      assert.equal(next.clubName, club);
      assert.ok(next.week > 0);
      assert.ok(!game.worldRosterView(next).records.some(r => r.owner === name));
      console.log('OFFER', year, season, original, 'to', club, joined.budget, next.week);
    }
    assert.equal(moves.reloads, offers.length * 2);
    console.log('JOB BRANCHES', offers.length, 'reloads', moves.reloads);
  } finally {
    cm.restoreEngineRegistrations(previous);
  }
}
