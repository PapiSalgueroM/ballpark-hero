// Exercise both ends of a January loan, including handovers just before and after return.
import assert from 'node:assert/strict';
import { acceptJob, januaryEdition, winterSettings } from './clubManagerEraContinuity.mjs';

const returns = [
  ['Abdoulay Diaby', 'Sporting CP', '2021-01-17'],
  ['Ante Palaversa', 'Manchester City', '2021-01-25'],
  ['Víctor Mollejo', 'Atlético Madrid', '2021-01-31'],
];

export function checkJanuaryReturns({ game, storage, reopen, seasonEnd, checkTable }) {
  const { cm } = game;
  const log = { peakChars: 0, reloads: 0, moves: 0, summers: 0 };
  const day = s => game.isoDate(game.entryDatesOf(s)[s.week]);
  const save = s => reopen(s, log);
  const start = s => game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: s.season }));
  function check(s) {
    if (januaryEdition) assert.equal(s.roster2020, 2020103109);
    else assert.equal(s.roster2020, 2020103110);
    const date = s.season === 1 ? day(s) : '2021-08-01';
    if (s.season === 1) assert.equal(s.januaryReturns20, returns.filter(([, , end]) => end <= date).length, s.clubName + ' ' + date);
    else assert.equal(s.januaryReturns20, undefined);
    const market = cm.buildMarket(s);
    for (const [name, parent, end] of returns) {
      const out = date < end;
      const club = out ? 'Getafe' : parent;
      const onList = s.squad.filter(p => p.name === name);
      const away = s.loanedOut.filter(l => l.player.name === name);
      assert.equal(onList.length, Number(club === s.clubName), name + ' ' + s.clubName);
      assert.equal(away.length, Number(out && parent === s.clubName), name);
      for (const p of [...onList, ...away.map(l => l.player)]) {
        assert.equal(game.worldRosterOwner(s, p.worldRosterKey), parent);
        assert.equal(p.openingLoan?.endDate, out ? end : undefined);
      }
      if (s.clubName !== club) assert.equal(cm.oppRosterFor(s, club).filter(p => p.n === name).length, 1, name);
      const listed = market.filter(p => p.name === name);
      if (out || s.clubName === parent) assert.equal(listed.length, 0, name);
      else if (parent !== 'Sporting CP') assert.deepEqual(listed.map(p => p.club), [parent], name);
    }
  }
  for (const club of ['Getafe', 'Manchester City', 'Atlético Madrid', 'Arsenal', 'Sporting CP']) {
    storage.clear();
    game.saveFence.release(cm.SAVE_KEY);
    Math.random = game.keyedRng('winter|' + club);
    let s = save(game.turnOnNoSack(start(cm.startCareer(club, 'era2020', undefined, undefined, undefined, undefined,
      { ...winterSettings, faCupClock: 1 }))));
    assert.equal(s.clubName, club);
    check(s);
    assert.equal(cm.applyForJob(s, 'Sporting CP'), null);
    const stale = { club: 'Sporting CP', league: 'primeira', season: 1, week: 0, status: 'accepted' };
    assert.equal(game.joinClubNow({ ...s, jobHunt: { open: stale, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } }), null);
    const checked = new Set();
    while (day(s) < '2021-02-12') {
      if (day(s) >= '2021-01-12') {
        s = save(s);
        check(s);
        if (!checked.has(s.januaryReturns20)) {
          checked.add(s.januaryReturns20);
          const move = { Arsenal: 'Getafe', Getafe: 'Manchester City', 'Manchester City': 'Atlético Madrid', 'Atlético Madrid': 'Getafe' }[club];
          if (move) {
            const joined = save(acceptJob(game, structuredClone(s), move));
            assert.equal(joined.clubName, move);
            assert.ok(joined.januaryReturns20 >= s.januaryReturns20);
            check(joined);
            log.moves++;
          }
        }
      }
      const tick = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!tick.blocked && tick.state.week > s.week);
      s = tick.state;
    }
    assert.deepEqual([...checked], [0, 1, 2, 3]);
    const end = seasonEnd(s);
    checkTable(end);
    if (club === 'Sporting CP') {
      // Deliberate out-of-league fixture for testing the owner. A real
      // manager cannot take this job or load it in the league next year.
      assert.ok(!cm.worldLeagueDefs(s).some(l => l.clubs.includes(club)));
      assert.equal(cm.managerJobAvailable(s, club), false);
      const invalid = start(cm.startNextSeason(save(end.state)));
      assert.equal(cm.loadCareer(JSON.stringify(cm.trimCareer(invalid))), null);
      continue;
    }
    const next = save(start(cm.startNextSeason(save(end.state))));
    assert.equal(next.season, 2);
    check(next);
    log.summers++;
  }
  assert.equal(log.summers, 4);
  assert.equal(log.moves, 16);
  console.log('January returns', log);
}
