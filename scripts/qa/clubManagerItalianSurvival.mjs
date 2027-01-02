// node scripts/qa/clubManagerCareerContinuity.mjs --italian-survival
// Let the same manager keep playing after their team leaves Serie B.
// Never promote one of the four exits in the same summer.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';

export function checkItalianSurvival({ game, storage, reopen, checkTable, hash, primaEdition = false, academyEdition = false }) {
  const saves = [];
  const { cm, italianChanges } = game;
  const before = cm.engineRegistrations(), clock = Date.now, rng = Math.random;
  const log = { signings: 0, reloads: 0, peakChars: 0, seasons: 0, moves: 0, ties: 0, direct: 0, scores: 0, rejected: 0 };
  function read(s) {
    const stamp = c => hash([c.italianThirdTier, c.italianReserveClubs, c.leagueOverrides, c.pairResults,
      c.table, c.cupBracket, c.domesticCupScorers, c.loanedOut, c.pendingSummary?.offers]);
    const expected = stamp(s);
    const next = reopen(s, log);
    assert.equal(stamp(next), expected);
    assert.equal(next.italianSurvival, 1);
    assert.equal(next.italianPrima2011, primaEdition ? 1 : undefined);
    if (academyEdition) {
      assert.equal(next.customClub?.foundingAcademyCarry, next.season <= 3 ? 1 : undefined);
      assert.equal(next.historicalAcademyIds, next.season > 3 ? 1 : undefined);
      const intake = next.squad.filter(p => p.id.startsWith('youth-'));
      assert.ok(intake.every(p => p.id.startsWith('youth-de-')));
      if (next.season === 5 && next.week === 0) {
        assert.equal(next.clubName, 'Torino');
        assert.equal(intake.length, 4);
        assert.ok(intake.every(p => p.id.startsWith('youth-de-' + next.worldSeed.toString(36) + '-torino-4-')));
      }
      saves.push(hash(next));
    }
    return next;
  }
  function reject(s, damage) {
    const c = JSON.parse(JSON.stringify(cm.trimCareer(s)));
    damage(c);
    assert.equal(cm.loadCareer(JSON.stringify(c)), null);
    log.rejected++;
  }
  try {
    let time = Date.UTC(2026, 7, 1);
    Date.now = () => time++;
    Math.random = game.keyedRng('italian-first|null');
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.registerCustomClub(null);
    cm.registerLeagueOverrides(null);
    const { fresh } = foundClub(game, storage, game.CAREER_RULES, log, 'era2010', 83, 'seriea');
    const start = game.turnOnNoSack(fresh);
    let s = read(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: 1 })));
    for (let season = 1; season <= 16; season++) {
      assert.equal(s.season, season);
      assert.ok(!s.italianThirdTier?.includes(s.clubName));
      while (s.week < s.calendar.length) {
        const tick = cm.playNextEntry(s, { skipHalftime: true, untilWeek: s.week + 1 });
        assert.ok(tick.state.week > s.week);
        s = tick.state;
      }
      const moves = italianChanges(s);
      assert.ok(moves);
      const review = cm.finishSeason(read(s));
      checkTable(review);
      const closed = read(review.state);
      assert.deepEqual(italianChanges(closed), moves);
      assert.equal(moves.outside.length, 36);
      const nextField = [...moves.top, ...moves.second, ...(moves.waiting ?? []), ...moves.outside];
      assert.equal(new Set(nextField).size, 78);
      if (primaEdition && season === 2) {
        assert.deepEqual(moves.prima.promoted, moves.promotedToB);
        assert.deepEqual(moves.prima.promoted, ['Como', 'Pavia', 'Cremonese', 'Bassano']);
        assert.equal(moves.prima.groups.length, 2);
        const members = moves.prima.groups.flatMap(g => g.table.map(r => r.club));
        assert.deepEqual([...members].sort(), [...s.italianThirdTier].sort());
        for (const g of moves.prima.groups) {
          assert.equal(g.table.length, 18);
          assert.ok(g.table.every(r => r.w + r.d + r.l === 34 && r.pts === 3 * r.w + r.d));
          assert.equal(g.table[0].club, g.direct);
          assert.equal(g.ties.length, 3);
          assert.equal(g.ties[2].winner, g.playoff);
          assert.ok(g.ties.every(t => t.games.length === 2 && !t.games.some(p => p.penalties)));
          console.log('PRIMA', g.direct, g.playoff, g.ties.map(t => t.decision).join('/'));
        }
        reject(closed, c => { c.italianPrima2011 = 2; });
        reject(closed, c => { delete c.italianSurvival; delete c.italianThirdTier; });
      } else assert.equal(moves.prima, undefined);
      const { offers } = closed.pendingSummary;
      let choice;
      if (season > 1) {
        const n = season === 9 ? 19 : season >= 10 ? 20 : 22;
        assert.equal(s.leagueOverrides.serieb2010.length, n);
        const scores = Object.keys(s.pairResults.serieb2010).length;
        assert.equal(scores, n * (n - 1));
        log.scores += scores;
        const { survival, promotedToB } = moves;
        const { out, stayed, games, gap } = survival;
        assert.equal(out.length, 4);
        assert.ok(out.every(c => moves.outside.includes(c) && s.leagueOverrides.serieb2010.includes(c)));
        assert.ok(!moves.outside.includes(stayed));
        assert.equal(promotedToB.length, 4);
        assert.ok(promotedToB.every(c => s.italianThirdTier.includes(c) && moves.second.includes(c)));
        assert.equal(games.length, gap >= 5 ? 0 : 2);
        if (games.length) log.ties++;
        else log.direct++;
        assert.ok(!offers.some(o => moves.outside.includes(o.club) || moves.waiting?.includes(o.club)));
        if (out.includes(s.clubName)) {
          assert.ok(offers.length);
          assert.equal(cm.startNextSeason(closed), closed);
          choice = offers.find(o => moves.second.includes(o.club))?.club ?? offers[0].club;
          log.moves++;
        }
        assert.equal(cm.startNextSeason(closed, out[0]), closed);
        reject(closed, c => { c.italianThirdTier[0] = c.leagueOverrides.serieb2010[0]; });
        reject(closed, c => { c.italianThirdTier[1] = c.italianThirdTier[0]; });
        reject(closed, c => { delete c.italianSurvival; });
        reject(closed, c => { c.italianThirdTier[0] = 'Absent team'; });
        console.log('SURVIVAL', season, s.clubName, survival.decision, gap, out.join('/'), promotedToB.join('/'), choice ?? 'stay');
      }
      const next = read(cm.startNextSeason(closed, choice));
      assert.equal(next.season, season + 1);
      assert.equal(next.clubName, choice ?? s.clubName);
      const roster = c => choice && s.customClub?.name === c ? s.customClub.replacedClub : c;
      assert.deepEqual(next.italianThirdTier, moves.outside.map(roster));
      assert.deepEqual(next.leagueOverrides.serieb2010, moves.second.map(roster));
      assert.deepEqual(next.leagueOverrides.seriea2010, moves.top.map(roster));
      assert.ok(!next.cupBracket?.some(t => next.italianThirdTier.includes(t.home) || next.italianThirdTier.includes(t.away)));
      s = choice && !next.noSack ? game.turnOnNoSack(next) ?? next : next;
      log.seasons++;
    }
    assert.equal(log.scores, 6236);
    if (academyEdition) {
      assert.deepEqual([log.signings, log.seasons, log.moves, log.ties, log.direct, log.rejected], [15, 16, 4, 13, 2, 62]);
    } else if (primaEdition) {
      assert.deepEqual([log.signings, log.seasons, log.moves, log.ties, log.direct, log.rejected], [15, 16, 4, 14, 1, 62]);
    } else {
      assert.deepEqual([log.signings, log.seasons, log.moves, log.ties, log.direct, log.rejected], [15, 16, 4, 11, 4, 60]);
    }
    console.log('ITALIAN SURVIVAL', JSON.stringify(log));
    return saves;
  } finally {
    Date.now = clock;
    Math.random = rng;
    cm.restoreEngineRegistrations(before);
    game.saveFence.release(cm.SAVE_KEY);
  }
}
