// Controlled offers, on copies of a real career. No fixture or club
// memberships are injected. Compare what the old and new managers see.
import assert from 'node:assert/strict';
import { creditCheck } from './clubManagerGermanCredits.mjs';

function played(cm, s, id) {
  if (cm.careerLeagueOf(s).id !== id) return s.world[id];
  return { table: s.table, fixtureClubs: s.leagueClubs,
    round: s.calendar.slice(0, s.week).filter(e => e.type === 'league').length };
}

export function appointments(cm, reload, original, ids) {
  const stream = Math.random;
  try {
    for (const id of ids) {
      Math.random = cm.keyedRng('takeover|' + original.season + '|' + id);
      const s = reload(original);
      const targets = cm.applyTargets(s).filter(t => t.leagueId === id);
      const incoming = played(cm, s, id);
      const order = incoming.fixtureClubs ?? s.leagueOverrides[id];
      const bye = team => Array.from({ length: incoming.round }, (_, r) => r)
        .filter(r => !cm.careerRoundPairs(s, r, order, id).some(pair => pair.includes(team)));
      const target = id.startsWith('national') ? targets.find(t => bye(t.club).length) : targets[0];
      assert.ok(target, id + ' has no target');
      const club = target.club;
      const app = cm.applyForJob(s, club);
      assert.ok(app, club + ' could not apply');
      // The decision belongs to the application engine. Force only its
      // answer to branch at an identical week for the two or three jobs.
      app.jobHunt.open = { ...app.jobHunt.open, status: 'accepted' };
      const before = JSON.stringify(app);
      const record = cm.germanOfferRecord(app, club);
      assert.ok(record, club + ' missing offer details');
      const row = incoming.table.find(t => t.club === club);
      assert.equal(record.games, row.w + row.d + row.l);
      assert.equal(record.points, row.pts);
      assert.equal(record.cupName, 'Coupe de France');
      const broken = structuredClone(app);
      const scores = broken.pairResults[id];
      delete scores[Object.keys(scores)[0]];
      assert.equal(cm.germanOfferRecord(broken, club), null);
      assert.equal(cm.joinClubNow(broken), null);
      assert.equal(broken.jobHunt.open.status, 'accepted');
      const joined = cm.joinClubNow(app);
      assert.ok(joined, club + ' could not join');
      assert.equal(JSON.stringify(app) === before, true, 'Original changed');
      let after = reload(joined);
      assert.equal(after.season, app.season);
      assert.equal(after.clubName, club);
      assert.equal(cm.careerLeagueOf(after).id, id);
      assert.deepEqual(after.leagueOverrides, app.leagueOverrides);
      assert.deepEqual(after.pairResults, app.pairResults);
      creditCheck(cm, app, after, record.player ? record : undefined);
      for (const l of ids) {
        const prior = played(cm, app, l);
        const next = played(cm, after, l);
        assert.equal(next.round, prior.round);
        assert.deepEqual(next.table, prior.table);
        assert.deepEqual(next.fixtureClubs ?? after.leagueOverrides[l], prior.fixtureClubs ?? app.leagueOverrides[l]);
      }
      const strip = ties => ties.map(({ mine, ...rest }) => rest);
      assert.deepEqual(strip(after.cupBracket), strip(app.cupBracket));
      assert.deepEqual(after.domesticCupScorers, app.domesticCupScorers);
      assert.equal(after.resultLog.filter(e => e.competition === 'league').length, record.games);
      const leagueWeeks = after.calendar.slice(after.week).filter(e => e.type === 'league');
      assert.equal(leagueWeeks.length + incoming.round, cm.leagueRounds(order.length));
      const count = ids.reduce((n, l) => n + Object.keys(app.pairResults[l]).length, 0);
      console.log(cm.worldYear(s), 'week', app.week, club, id, 'retained', count, 'scores and', record.games, 'games, rests', bye(club));
      // Continue through summer. A bad fixture order may only cause a
      // missing or repeated match when the last pair has played twice.
      while (after.week < after.calendar.length) {
        const d = cm.uclRegistrationDesk(after);
        if (d?.status === 'open' || d?.status === 'emergency') after = reload(cm.submitUclList(after, d.suggested));
        const next = cm.playNextEntry(after, { skipHalftime: true, noCoach: true });
        assert.ok(next.state.week > after.week, club + ' stalled ' + next.blocked);
        after = next.state;
      }
      after = reload(after);
      for (const l of ids) {
        for (const [key, line] of Object.entries(app.pairResults[l])) assert.deepEqual(after.pairResults[l][key], line);
      }
      assert.ok(after.frenchPlayoffs?.barrage?.winner);
      const summer = reload(cm.startNextSeason(reload(cm.finishSeason(after).state)));
      assert.equal(summer.season, s.season + 1);
      assert.equal(summer.clubName, club);
    }
  } finally {
    Math.random = stream;
    reload(original);
  }
}
