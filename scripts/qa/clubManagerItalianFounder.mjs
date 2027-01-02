// Run clubManagerCareerContinuity.mjs --italian-founder.
// Follow the original manager across twelve summers. No-sack mode isolates
// the save, roster and finance checks from the board's dismissal policy.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';
import { improveXI } from './clubManagerEnglishCareers.mjs';

export function checkItalianFounder({ game, storage, reopen, checkTable, hash }) {
  const { cm } = game;
  const previous = cm.engineRegistrations(), now = Date.now, random = Math.random;
  const record = { signings: 0, reloads: 0, peakChars: 0, purchases: 0, renewals: 0, games: 0, years: 0 };
  const snapshot = s => hash([s.clubName, s.customClub, s.budget, s.table, s.history, s.pairResults,
    s.cupBracket, s.domesticCupScorers, s.squad.map(p => [p.id, p.wage, p.contractYears, p.name]), s.xiIds]);
  try {
    // Keep the fixed-field 12-season comparison on its original rules.
    // The linked division checks run separately in clubManagerItalianCareer.
    const { fresh, draft } = foundClub(game, storage, { ...game.CAREER_RULES, historicalItalianPyramid: undefined }, record, 'era2010', 83, 'seriea');
    const { clubName, customClub: { replacedClub } } = fresh;
    assert.equal(fresh.squad.length, 15);
    assert.ok(fresh.squad.every(p => !p.generated));
    assert.equal(draft.budget, fresh.budget);
    assert.equal(replacedClub, 'Cesena');
    console.log('DRAFT', record.signings, 'real market players, 83 opened,', fresh.budget, 'left');
    function read(s) {
      const before = snapshot(s);
      const next = reopen(s, record);
      assert.equal(snapshot(next), before);
      assert.equal(next.customClub.replacedClub, replacedClub);
      assert.ok(!next.leagueClubs.includes(replacedClub));
      assert.equal(next.leagueClubs.filter(c => c === clubName).length, 1);
      assert.equal(next.clubName, clubName);
      assert.equal(next.squad.length, new Set(next.squad.map(p => p.id)).size);
      return next;
    }

    let s = game.turnOnNoSack(fresh);
    for (let year = 1; year <= 12; year++) {
      s = read(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season })));
      assert.equal(s.season, year);
      assert.equal(s.history.length, year - 1);
      const extraDates = game.CAREER_RULES.italianFinalDates ? 9 : 5;
      if (year === 1 && s.italianDates?.fixtures) {
        // Cesena's league game and the rest of the last 16 share 19 January.
        const dates = game.entryDatesOf(s).map(game.isoDate);
        assert.equal(s.calendar.filter(e => e.coppaDate).length, 8);
        assert.equal(dates.filter(d => d === '2011-01-19').length, 1);
        assert.equal(cm.fixtureFor(s, s.calendar[dates.indexOf('2011-01-19')]).opponent, 'Inter Milan');
      } else {
        assert.equal(s.calendar.filter(e => e.coppaDate).length, year === 1 ? extraDates : 0);
      }
      assert.equal(s.customClub.leagueId, cm.careerLeagueOf(s).id);
      const opponents = s.leagueClubs.filter(c => c !== clubName).sort();
      const schedule = s.calendar.filter(e => e.type === 'league').map(e => cm.fixtureFor(s, e));
      for (const home of [false, true]) {
        assert.deepEqual(schedule.filter(m => m.home === home).map(m => m.opponent).sort(), opponents);
      }

      const renewed = [];
      for (const p of cm.expiringPlayers(s).filter(p => s.xiIds.includes(p.id))) {
        const years = cm.renewalLengthOptions(s, p).find(term => term >= 3 && term > p.contractYears);
        if (!years) continue;
        const terms = cm.renewalTerms(p, years);
        if (terms.fee > s.budget) continue;
        const next = cm.renewContract(s, p.id, years);
        assert.ok(next);
        assert.equal(next.budget, cm.afterTransferCost(s, terms.fee));
        const signed = next.squad.find(t => t.id === p.id);
        assert.deepEqual([signed.name, signed.contractYears, signed.wage], [p.name, years, terms.wage]);
        renewed.push(signed);
        record.renewals++;
        s = read(next);
      }
      const windows = new Set(), recruits = [];
      for (let step = 0; step < 180; step++) {
        // Give the original 15 the full first year, then shop once each window.
        if (year > 1) {
          s = { ...s, xiIds: cm.autoPickXI(cm.withUpcomingMatchAvailability(s).squad, cm.FORMATIONS[s.formationIndex], true) };
          if (s.transferWindow && !windows.has(s.transferWindow)) {
            windows.add(s.transferWindow);
            s = read(improveXI(game, s, 'flex', recruits));
          }
        }
        const tick = cm.playNextEntry(s, { skipHalftime: true });
        s = tick.state;
        assert.ok(!s.sacked);
        if (step % 6 === 0 || s.calendar[s.week - 1]?.coppaDate) s = read(s);
        if (tick.kind === 'seasonOver') break;
        assert.ok(step < 179, 'Season stalled');
      }
      const review = cm.finishSeason(read(s));
      checkTable(review);
      const { position, points, wins, draws, losses } = review.summary;
      assert.equal(wins + draws + losses, opponents.length * 2);
      record.games += wins + draws + losses;
      record.purchases += recruits.length;
      const quote = game.summerFinanceQuote(review.state, position);
      console.log('YEAR', year, s.customClub.leagueId, position, points, 'next', quote.division,
        'funds', quote.opening, 'recruits', recruits.length, 'extensions', renewed.length);
      s = read(cm.startNextSeason(read(review.state)));
      assert.equal(s.season, year + 1);
      assert.equal(s.budget, quote.opening);
      assert.equal(cm.careerLeagueOf(s).name, quote.division);
      assert.equal(s.history.length, year);
      for (const p of renewed) {
        const t = s.squad.find(t => t.id === p.id);
        if (t) assert.deepEqual([t.name, t.contractYears, t.wage], [p.name, p.contractYears - 1, p.wage]);
        else assert.ok(s.retiredLastSummer?.some(t => t.name === p.name));
      }
      record.years++;
    }
    assert.equal(s.season, 13);
    assert.equal(record.games, 456);
    assert.ok(record.purchases > 0 && record.renewals > 0);
    console.log('FOUNDER', JSON.stringify(record));
  } finally {
    cm.restoreEngineRegistrations(previous);
    Date.now = now;
    Math.random = random;
  }
}
