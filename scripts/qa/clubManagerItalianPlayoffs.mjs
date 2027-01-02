// Run from clubManagerCareerContinuity.mjs --italian-playoffs. The historic
// 2010 field must survive the 2013/14 and 2017/18 rule changes in one save.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';

export function checkItalianPlayoffs({ game, storage, reopen, checkTable, hash, inspect }) {
  const { cm } = game;
  const current = cm.engineRegistrations(), random = Math.random, now = Date.now;
  const log = { peakChars: 0, reloads: 0, seasons: 0, scores: 0, signings: 0, reviews: 0, direct: 0, games: 0, managers: 0 };
  function read(state) {
    const stamp = s => hash([s.clubName, s.season, s.week, s.budget, s.table, s.pairResults,
      s.customClub, s.leagueOverrides, s.squad.map(p => [p.id, p.name, p.age, p.contractYears])]);
    const before = stamp(state);
    const next = reopen(state, log);
    assert.equal(stamp(next), before);
    assert.equal(next.expandedItalianPlayoffs, 1);
    return next;
  }

  function start(name) {
    let clock = Date.UTC(2026, 7, 1);
    Date.now = () => clock++;
    Math.random = game.keyedRng('italian-first|' + name);
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.registerCustomClub(null);
    cm.registerLeagueOverrides(null);
    if (name) return read(game.turnOnNoSack(cm.startCareer(name, 'era2010', undefined, undefined, undefined, undefined, game.CAREER_RULES)));
    const { fresh } = foundClub(game, storage, game.CAREER_RULES, log, 'era2010', 83, 'seriea');
    const s = game.turnOnNoSack(fresh);
    return read(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...s, worldRatingSeason: 1 })));
  }

  function finish(opening) {
    let state = opening;
    for (let step = 0; step < 160; step++) {
      const turn = cm.playNextEntry(state, { skipHalftime: true });
      state = turn.state;
      if (turn.kind === 'seasonOver') {
        const review = cm.finishSeason(read(state));
        checkTable(review);
        const closed = read(review.state);
        assert.equal(Object.keys(closed.pairResults.seriea2010).length, 380);
        if (state.season > 1) assert.equal(Object.keys(closed.pairResults.serieb2010).length, 462);
        log.scores += state.season > 1 ? 842 : 380;
        return closed;
      }
      if (step % 14 === 4) state = read(state);
      if (step === 12 && state.season >= 4) {
        assert.equal(game.italianChanges(state), null);
        inspect?.(state, null);
      }
    }
    assert.fail('Season stalled');
  }

  try {
    for (const name of [null, 'Lecce', 'AC Milan']) {
      let s = start(name);
      const invalid = { ...s, expandedItalianPlayoffs: 2 };
      assert.equal(cm.loadCareer(JSON.stringify(cm.trimCareer(invalid))), null);
      for (let year = 1; year <= 12; year++) {
        assert.equal(s.season, year);
        const closed = finish(s);
        const digest = hash(closed);
        const moves = game.italianChanges(closed);
        const { playoffs } = moves;
        assert.deepEqual(game.italianChanges(read(closed)), moves);
        assert.equal(hash(closed), digest);
        if (year < 4) assert.equal(playoffs, null);
        else {
          const field = closed.leagueOverrides.serieb2010;
          const rows = cm.sortedWorldTable(closed, 'serieb2010',
            field.includes(closed.clubName) ? closed.table : closed.world.serieb2010.table);
          const gap = rows[2].pts - rows[3].pts;
          const free = gap >= (year < 8 ? 10 : 15);
          const last = free ? 3 : year >= 8 ? 8 : rows.slice(0, 8).filter(r => r.pts >= rows[2].pts - 14).length;
          assert.equal(playoffs.lastPlace, last);
          assert.equal(playoffs.gap, gap);
          assert.equal(playoffs.ties.length, last - 3);
          assert.equal(playoffs.promoted, free ? rows[2].club : playoffs.ties.at(-1).winner);
          assert.deepEqual(moves.up, [rows[0].club, rows[1].club, playoffs.promoted]);
          const games = playoffs.ties.flatMap(t => t.games);
          const participants = new Set(games.flatMap(g => [g.home, g.away]));
          assert.deepEqual(participants, new Set(free ? [] : rows.slice(2, last).map(r => r.club)));
          if (participants.has(closed.clubName)) log.managers++;
          if (free) log.direct++;
          log.reviews++;
          log.games += games.length;
          console.log('PLAYOFF', closed.clubName, year, last, games.length, playoffs.promoted, hash(playoffs).slice(0, 12));
          inspect?.(closed, playoffs);
        }
        const quote = game.summerFinanceQuote(closed, closed.pendingSummary.position);
        const next = read(cm.startNextSeason(closed));
        assert.equal(next.season, year + 1);
        assert.equal(next.budget, quote.opening);
        assert.equal(cm.careerLeagueOf(next).name, quote.division);
        assert.deepEqual(new Set(next.leagueOverrides.seriea2010), new Set(moves.top));
        assert.deepEqual(new Set(next.leagueOverrides.serieb2010), new Set(moves.second));
        assert.equal(new Set([...moves.top, ...moves.second]).size, 42);
        assert.ok(next.leagueClubs.includes(next.clubName));
        if (name === null) assert.ok(![...moves.top, ...moves.second].includes('Cesena'));
        log.seasons++;
        s = next;
      }
    }
    assert.deepEqual([log.signings, log.seasons, log.reviews, log.scores], [15, 36, 27, 28926]);
    console.log('SERIE B', JSON.stringify(log));
  } finally {
    Date.now = now;
    Math.random = random;
    cm.restoreEngineRegistrations(current);
    game.saveFence.release(cm.SAVE_KEY);
  }
}
