import assert from 'node:assert/strict';
import { opts } from './frenchMovement.mjs';
import { creditCheck } from './clubManagerGermanCredits.mjs';

const france = ['ligue12020', 'ligue22020', 'national2020'];
const germany = ['bundesliga2020', 'zweite2020'];

function play(cm, reload, state) {
  const d = cm.uclRegistrationDesk(state);
  if (d?.status === 'open' || d?.status === 'emergency') state = reload(cm.submitUclList(state, d.suggested));
  const n = cm.playNextEntry(state, { skipHalftime: true, noCoach: true });
  assert.ok(n.state.week > state.week, 'Stalled ' + state.clubName + ' week ' + state.week + ' ' + n.blocked);
  return n.state;
}

function opening(cm, reload, club) {
  Math.random = cm.keyedRng('France 2022|' + club);
  let s = cm.turnOnNoSack(cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined,
    { ...opts, historicalFrenchPlayoffs: 1 }));
  const uneven = process.argv.includes('--offset');
  for (let year = 2020; year <= 2024; year++) {
    s = reload(cm.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season })));
    for (const p of s.squad.filter(p => p.contractYears === 1 && !p.onLoan)) s = cm.renewContract(s, p.id) ?? s;
    while (s.week < s.calendar.length) {
      if (uneven && year === 2023 && s.week === (club === 'Dijon' ? 22 : 21)) return reload(s);
      if (year === 2024 && s.week >= 19 && !uneven) return reload(s);
      s = play(cm, reload, s);
    }
    s = reload(cm.startNextSeason(reload(cm.finishSeason(reload(s)).state)));
  }
}

const neutral = ties => ties.map(t => ({ ...t, mine: false }));

function tableAt(cm, s, id) {
  const own = cm.careerLeagueOf(s).id === id;
  return {
    table: own ? s.table : s.world[id].table,
    round: own ? s.calendar.slice(0, s.week).filter(e => e.type === 'league').length : s.world[id].round,
    order: own ? s.leagueClubs : s.world[id].fixtureClubs ?? s.leagueOverrides[id],
  };
}

function assertMove(cm, prior, next, record, ids) {
  const cup = prior.otherDomesticCup;
  assert.equal(next.season, prior.season);
  assert.equal(next.clubName, prior.jobHunt.open.club);
  if (cm.worldYear(prior) === 2023 && prior.clubName === 'Dijon') {
    // Switching from spectator to group participant materializes the five
    // matchdays already visible in Europe. Include every one of those games.
    const watched = cm.evalWorldUcl(prior, 5);
    assert.equal(watched.nightsDone, 5);
    const uclGroups = Object.fromEntries(watched.nights.slice(0, 5).flatMap(n =>
      n.fixtures.map(t => [t.home + '|' + t.away, [t.hg, t.ag]])));
    assert.equal(Object.keys(uclGroups).length, 80);
    assert.deepEqual(next.pairResults, { ...prior.pairResults, uclGroups });
    assert.equal(next.uclGroup.matchday, 5);
  } else {
    assert.deepEqual(next.pairResults, prior.pairResults);
  }
  assert.deepEqual(next.leagueOverrides, prior.leagueOverrides);
  for (const id of ids) assert.deepEqual(tableAt(cm, next, id), tableAt(cm, prior, id), id);
  assert.deepEqual(neutral(next.cupBracket), cup.bracket);
  assert.deepEqual(next.domesticCupScorers, cup.scorers);
  assert.deepEqual(next.otherDomesticCup.bracket, neutral(prior.cupBracket));
  assert.deepEqual(next.otherDomesticCup.scorers, prior.domesticCupScorers);
  assert.equal(next.otherDomesticCup.nation, cup.nation === 'germany' ? 'france' : 'germany');
  const games = next.resultLog.filter(r => r.competition === 'cup');
  const entered = cup.bracket.filter(t => t.home === next.clubName || t.away === next.clubName);
  assert.equal(games.length, entered.filter(t => t.winner).length);
  assert.ok(games.every(r => r.comp.startsWith(cm.careerLeagueOf(next).cupName + ' · ')));
  assert.equal(next.cupRound, entered.find(t => !t.winner)?.round ?? 'out');
  assert.equal(next.resultLog.filter(r => r.competition === 'league').length, record.games);
  assert.equal(next.calendar.filter(e => e.type === 'league').length, cm.leagueRounds(next.leagueClubs.length));
  creditCheck(cm, prior, next, record.player ? record : undefined);
}

function damagedAndLegacy(cm, reload, app, id) {
  const club = app.jobHunt.open.club;
  for (const damage of [
    c => { delete c.pairResults[id][Object.keys(c.pairResults[id])[0]]; },
    c => { c.otherDomesticCup.bracket[1].winner = 'Wrong team'; },
    c => { c.otherDomesticCup.bracket[8].slot = 2; },
    c => { c.otherDomesticCup.scorers.unresolved++; },
    c => { c.otherDomesticCup.season++; },
    c => { c.cupBracket[0].winner = null; },
  ]) {
    const invalid = structuredClone(app);
    damage(invalid);
    const before = JSON.stringify(invalid);
    assert.equal(cm.germanOfferRecord(invalid, club), null);
    assert.equal(cm.joinClubNow(invalid), null);
    assert.equal(JSON.stringify(invalid) === before, true, 'Rejected move consumed the offer');
  }
  const old = reload(app);
  delete old.otherDomesticCup;
  for (const l of cm.careerLeagueOf(old).id.startsWith('ligue') ? germany : france) delete old.world[l].recordedBook;
  const before = JSON.stringify(old);
  const record = cm.germanOfferRecord(old, club);
  assert.equal(record.reconstructed, true);
  assert.equal(record.player, undefined);
  const next = reload(cm.joinClubNow(old));
  assert.deepEqual(next.pairResults, old.pairResults);
  assert.equal(next.domesticCupScorers, undefined);
  assert.equal(cm.leagueBoardsOf(next)?.from, record.games);
  assert.deepEqual(next.cupBracket, cm.joinClubNow(old).cupBracket);
  assert.equal(JSON.stringify(old) === before, true);
}

function finish(cm, reload, app, joined, ids) {
  let s = joined;
  while (s.week < s.calendar.length) s = play(cm, reload, s);
  s = reload(s);
  for (const id of ids) {
    const { order } = tableAt(cm, s, id);
    assert.equal(Object.keys(s.pairResults[id]).length, order.length * (order.length - 1), id);
    for (const [pair, goals] of Object.entries(app.pairResults[id])) assert.deepEqual(s.pairResults[id][pair], goals);
  }
  for (const cup of [s.otherDomesticCup, { bracket: s.cupBracket, scorers: s.domesticCupScorers }]) {
    assert.equal(cup.bracket.length, 15);
    assert.ok(cup.bracket.every(t => t.winner));
    assert.equal(cup.scorers.nights, 4);
    assert.equal(cup.bracket.reduce((n, t) => n + t.homeGoals + t.awayGoals, 0),
      cup.scorers.players.reduce((n, row) => n + row[3], cup.scorers.unresolved + cup.scorers.ownGoals));
  }
  assert.ok(s.frenchPlayoffs?.barrage.winner);
  const summer = reload(cm.startNextSeason(reload(cm.finishSeason(s).state)));
  assert.equal(summer.season, s.season + 1);
  assert.equal(summer.clubName, s.clubName);
  assert.equal(summer.otherDomesticCup.season, summer.season);
  assert.equal(summer.otherDomesticCup.scorers.nights, 0);
  assert.equal(summer.otherDomesticCup.bracket.length, 8);
}

export async function internationalMove(cm, reload) {
  const original = Math.random;
  try {
    for (const club of ['Dijon', 'Bayern Munich']) {
      const s = opening(cm, reload, club);
      const uneven = process.argv.includes('--offset');
      const ids = [...france.slice(0, uneven ? 2 : 3), ...germany];
      const destinations = uneven ? [club === 'Dijon' ? germany[0] : france[1]] : club === 'Dijon' ? germany : france;
      if (process.argv.includes('--browser')) {
        const { appointmentBrowser } = await import('./frenchAppointmentBrowser.mjs');
        await appointmentBrowser(cm, reload, s, original, club === 'Dijon' ? 'Bayern Munich' : 'Bordeaux');
        continue;
      }
      for (const id of destinations) {
        reload(s);
        const target = cm.applyTargets(s).find(t => t.leagueId === id);
        assert.ok(target, 'No offer ' + id);
        Math.random = cm.keyedRng('handover|' + id);
        const app = cm.applyForJob(s, target.club);
        // Branch all five jobs at exactly the same time. The browser case
        // waits for the application's real response on later dates.
        app.jobHunt.open = { ...app.jobHunt.open, status: 'accepted' };
        const prior = JSON.stringify(app);
        const random = Math.random;
        Math.random = () => { throw new Error('An offer preview consumed a season roll'); };
        const record = cm.germanOfferRecord(app, target.club);
        Math.random = random;
        assert.ok(record && !record.reconstructed);
        assert.equal(record.points, app.world[id].table.find(t => t.club === target.club).pts);
        if (!uneven && id === destinations[0]) damagedAndLegacy(cm, reload, app, id);
        const joined = cm.joinClubNow(app);
        assert.ok(joined, target.club);
        const after = reload(joined);
        assertMove(cm, app, after, record, ids);
        if (uneven) {
          const weeks = after.calendar.slice(0, after.week);
          assert.equal(weeks.filter(e => e.type === 'cup').length, club === 'Dijon' ? 2 : 1);
          assert.equal(weeks.filter(e => e.type === 'league').length, club === 'Dijon' ? 13 : 16);
        }
        assert.equal(JSON.stringify(app) === prior, true, 'Original changed');
        const scores = ids.reduce((n, l) => n + Object.keys(app.pairResults[l]).length, 0);
        console.log(club, 'to', after.clubName, record.league, record.cup, scores, 'scores');
        finish(cm, reload, app, after, ids);
        console.log('Both finals and summer at', target.club);
      }
    }
  } finally { Math.random = original; }
}
