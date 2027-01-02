// node scripts/qa/clubManagerCareerContinuity.mjs --italian-groups
// Follow the linked 2010/11 rules through the third-tier changes and the
// later Serie B size changes. Use real saves and keep dismissal off.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';

export function checkItalianGroups({ game, storage, checkTable, hash, reopen }) {
  const { cm, italianChanges } = game;
  const before = cm.engineRegistrations(), clock = Date.now, rng = Math.random;
  const log = { signings: 0, reloads: 0, peakChars: 0, rejected: 0, matches: 0, legs: 0, qualifiers: 0, serieB: 0 };
  const saves = [], jobs = [];
  function read(state) {
    const draw = s => hash([s.italianThirdTier, s.italianLowerPool, s.italianReserveClubs, s.leagueOverrides,
      s.table, s.pairResults, s.cupBracket, s.pendingSummary?.offers, s.worldSeed, s.loanedOut]);
    const expected = draw(state);
    const next = reopen(state, log);
    assert.equal(draw(next), expected);
    assert.equal(next.italianPrima2012, 1);
    assert.equal(next.italianPrima2011, 1);
    saves.push(hash(next));
    return next;
  }
  function reject(state, damage) {
    const copy = JSON.parse(JSON.stringify(cm.trimCareer(state)));
    damage(copy);
    assert.equal(cm.loadCareer(JSON.stringify(copy)), null, String(damage));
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
      const inactive = [...(s.italianLowerPool ?? []), ...(s.italianReserveClubs ?? []), ...(s.italianThirdTier ?? [])];
      assert.equal(new Set(inactive).size, inactive.length);
      assert.ok(!inactive.includes(s.clubName));
      assert.ok(!s.cupBracket?.some(t => inactive.includes(t.home) || inactive.includes(t.away)));
      for (const club of inactive) assert.equal(cm.managerJobAvailable(s, club), false, club);
      while (s.week < s.calendar.length) {
        const tick = cm.playNextEntry(s, { skipHalftime: true, untilWeek: s.week + 1 });
        assert.equal(tick.state.week, s.week + 1);
        s = tick.state;
      }
      const moves = italianChanges(s);
      assert.ok(moves);
      const review = cm.finishSeason(read(s));
      checkTable(review);
      const closed = read(review.state);
      assert.deepEqual(italianChanges(closed), moves);
      reject(closed, c => { c.italianPrima2012 = 2; });
      reject(closed, c => { delete c.italianPrima2011; });
      if (season < 3) reject(closed, c => { c.italianLowerPool = []; });
      else {
        reject(closed, c => { delete c.italianLowerPool; });
        reject(closed, c => { delete c.italianPrima2012; });
        reject(closed, c => { c.italianLowerPool[0] = c.italianThirdTier[0]; });
        reject(closed, c => { c.italianLowerPool[0] = c.leagueOverrides.serieb2010[0]; });
        reject(closed, c => { c.italianLowerPool[0] = 'Unknown'; });
        reject(closed, c => { c.italianThirdTier.pop(); });
        if (season >= 9) reject(closed, c => { c.italianReserveClubs[0] = c.italianLowerPool[0]; });
      }
      const { outside, top, second, waiting = [], promotedToB, prima, survival } = moves;
      const pool = moves.lowerPool ?? s.italianLowerPool ?? [];
      const active = [...top, ...second];
      const clubs = [...active, ...outside, ...pool, ...waiting];
      assert.equal(new Set(clubs).size, clubs.length);
      assert.equal(clubs.length, season === 1 ? 78 : season === 2 ? 85 : 91);
      assert.equal(outside.length, season === 2 || season === 3 ? 33 : 36);
      assert.equal(waiting.length, season < 8 ? 0 : season === 8 ? 3 : 2);
      assert.equal(pool.length, season === 1 ? 0 : season === 2 ? 10 : season === 3 ? 16 : 13);
      if (season > 1) {
        const n = season < 9 ? 22 : season === 9 ? 19 : 20;
        const count = Object.keys(s.pairResults.serieb2010).length;
        assert.equal(count, n * (n - 1));
        log.serieB += count;
        assert.equal(promotedToB.length, 4);
        assert.ok(promotedToB.every(c => s.italianThirdTier.includes(c) && second.includes(c)));
        assert.equal(survival.out.length, 4);
        assert.ok(survival.out.every(c => outside.includes(c) && s.leagueOverrides.serieb2010.includes(c)));
        assert.ok(second.includes(survival.stayed) || waiting.includes(survival.stayed));
      }
      if (season >= 2 && season <= 4) {
        assert.equal(prima.year, 2009 + season);
        assert.deepEqual(prima.promoted, promotedToB);
        assert.deepEqual(prima.groups.map(g => g.table.length), [[18, 18], [17, 16], [16, 17]][season - 2]);
        assert.deepEqual(prima.groups.flatMap(g => g.table.map(r => r.club)).sort(), [...s.italianThirdTier].sort());
        assert.ok(prima.entries.every(c => outside.includes(c)));
        for (const g of prima.groups) {
          const n = g.table.length;
          assert.equal(Object.keys(g.results).length, n * (n - 1));
          assert.ok(g.table.every(r => r.w + r.d + r.l === 2 * (n - 1) && r.pts === r.w * 3 + r.d));
          assert.equal(g.direct, g.table[0].club);
          assert.equal(g.playoff, g.ties.at(-1).winner);
          if (season < 4) {
            assert.equal(g.survival.out.length, 3);
            assert.ok(g.survival.out.every(c => pool.includes(c)));
            assert.ok(g.survival.ties.every(t => outside.includes(t.winner)));
          } else assert.equal(g.survival, undefined);
          log.matches += n * (n - 1);
          const ties = [...g.ties, ...(g.survival?.ties ?? [])];
          assert.equal(ties.flatMap(t => t.games).length, 10);
          log.legs += 10;
        }
        if (prima.intake) {
          assert.deepEqual(prima.entries, prima.intake.table.slice(0, 3).map(t => t.club));
          log.qualifiers += Object.keys(prima.intake.results).length;
        }
        console.log('GROUPS', season, promotedToB.join('/'), prima.entries.join('/'));
      } else assert.equal(prima, undefined);
      const { offers } = closed.pendingSummary;
      assert.ok(offers.every(o => active.includes(o.club) || !clubs.includes(o.club)));
      for (const club of [outside[0], pool[0], waiting[0]].filter(Boolean)) {
        assert.equal(cm.startNextSeason(closed, club), closed);
      }
      let choice;
      if (survival?.out.includes(s.clubName)) {
        assert.equal(cm.startNextSeason(closed), closed);
        choice = offers.find(o => second.includes(o.club))?.club ?? offers[0]?.club;
        assert.ok(choice && active.includes(choice));
        jobs.push([season, choice]);
      }
      const next = read(cm.startNextSeason(closed, choice));
      const slot = c => choice && s.customClub?.name === c ? s.customClub.replacedClub : c;
      assert.equal(next.season, season + 1);
      assert.equal(next.clubName, choice ?? s.clubName);
      assert.deepEqual(next.italianThirdTier, outside.map(slot));
      assert.deepEqual(next.italianLowerPool ?? [], pool);
      assert.deepEqual(next.italianReserveClubs ?? [], waiting);
      assert.deepEqual(next.leagueOverrides.serieb2010, second.map(slot));
      assert.deepEqual(next.leagueOverrides.seriea2010, top.map(slot));
      console.log('ITALIAN YEAR', season, s.clubName, outside.length, pool.length, waiting.length, choice ?? 'stay');
      s = choice && !next.noSack ? game.turnOnNoSack(next) ?? next : next;
    }
    assert.deepEqual(jobs, [[3, 'Atalanta'], [11, 'Catania'], [16, 'Cesena']]);
    assert.equal(log.serieB, 6236);
    assert.deepEqual([log.signings, log.reloads, log.rejected, log.matches, log.legs, log.qualifiers],
      [15, 49, 126, 1636, 60, 282]);
    console.log('ITALIAN GROUPS', JSON.stringify(log), hash(saves));
    return saves;
  } finally {
    Date.now = clock;
    Math.random = rng;
    cm.restoreEngineRegistrations(before);
    game.saveFence.release(cm.SAVE_KEY);
  }
}
