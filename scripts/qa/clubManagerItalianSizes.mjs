// Run clubManagerCareerContinuity.mjs --italian-sizes for the changing fields.
import assert from 'node:assert/strict';
import { checkItalianContracts } from './clubManagerItalianContracts.mjs';
import { foundClub } from './clubManagerFoundingCup.mjs';

export function checkItalianSizes({ game, storage, reopen, checkTable, hash, inspect }) {
  const { cm } = game;
  const current = cm.engineRegistrations(), random = Math.random, now = Date.now;
  const log = { peakChars: 0, reloads: 0, seasons: 0, scores: 0, signings: 0, byes: 0, changes: 0, returns: 0 };
  const slots = new Map();
  function save(s, tag, moves) {
    if (s.customClub) slots.set(s.season + tag, JSON.stringify(cm.trimCareer(s)));
    inspect?.(s, tag, moves);
  }
  function read(state) {
    const stamp = s => hash([s.clubName, s.season, s.week, s.budget, s.table, s.pairResults,
      s.customClub, s.leagueOverrides, s.italianReserveClubs, s.squad.map(p => [p.id, p.name, p.age, p.contractYears])]);
    const before = stamp(state);
    const next = reopen(state, log);
    assert.equal(stamp(next), before);
    assert.equal(next.italianLeagueSizes, 1);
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

  const A = 'seriea2010', B = 'serieb2010';
  function checkDraw(s, n) {
    const clubs = s.leagueOverrides[B], reserve = s.italianReserveClubs ?? [];
    const all = [...clubs, ...s.leagueOverrides[A], ...reserve];
    assert.equal(clubs.length, n);
    assert.equal(reserve.length, 22 - n);
    assert.equal(new Set(all).size, 42);
    assert.ok(!s.customClub || !all.includes('Cesena'));
    for (const club of reserve) assert.ok(!cm.managerJobAvailable(s, club));
    const byes = new Map(clubs.map(c => [c, []]));
    const pairs = new Set();
    for (let r = 0; r < (n === 22 ? 42 : 38); r++) {
      const played = new Set();
      for (const [home, away] of cm.careerRoundPairs(s, r, clubs, B)) {
        assert.ok(clubs.includes(home) && clubs.includes(away) && home !== away);
        assert.ok(!played.has(home) && !played.has(away));
        played.add(home);
        played.add(away);
        pairs.add(home + '|' + away);
      }
      assert.equal(played.size, n - (n % 2));
      for (const c of clubs) if (!played.has(c)) byes.get(c).push(r);
    }
    assert.equal(pairs.size, n * (n - 1));
    if (n === 19) for (const rests of byes.values()) {
      assert.equal(rests.length, 2);
      assert.equal(rests[1] - rests[0], 19);
      log.byes += 2;
    }
    return pairs;
  }

  try {
    for (const name of [null, 'Lecce', 'AC Milan']) {
      let s = start(name);
      for (let y = 1; y <= 12; y++) {
        const n = y <= 8 ? 22 : y === 9 ? 19 : 20;
        const pairs = y === 1 ? null : checkDraw(s, n);
        if (y >= 8 && y <= 10) save(s, 'open');
        let complete = false;
        for (let i = 0; i < 160; i++) {
          const turn = cm.playNextEntry(s, { skipHalftime: true });
          s = turn.state;
          if (turn.kind === 'seasonOver') { complete = true; break; }
          if (i % 14 === 4) s = read(s);
          if (i === 12 && y >= 8 && y <= 10) save(s, 'mid');
        }
        assert.ok(complete);
        const review = cm.finishSeason(read(s));
        checkTable(review);
        const closed = read(review.state);
        assert.equal(Object.keys(closed.pairResults[A]).length, 380);
        if (pairs) {
          assert.deepEqual(new Set(Object.keys(closed.pairResults[B])), pairs);
          const rows = closed.leagueClubs.includes(closed.leagueOverrides[B][0]) ? closed.table : closed.world[B].table;
          assert.ok(rows.every(r => r.w + r.d + r.l === 2 * (n - 1)));
        }
        log.scores += 380 + (pairs?.size ?? 0);
        const before = hash(closed);
        const moves = game.italianChanges(closed);
        assert.ok(moves);
        assert.deepEqual(game.italianChanges(read(closed)), moves);
        const quote = game.summerFinanceQuote(closed, closed.pendingSummary.position);
        assert.equal(hash(closed), before);
        if (y >= 8 && y <= 10) save(closed, 'review', moves);
        if (y === 8) {
          assert.equal(moves.waiting.length, 3);
          assert.ok(moves.waiting.every(c => !cm.managerJobAvailable(closed, c) ||
            !closed.pendingSummary.offers.some(o => o.club === c)));
          for (const c of moves.waiting) assert.equal(cm.startNextSeason(closed, c), closed);
          log.changes++;
        }
        if (y === 9) {
          assert.equal(moves.returning, s.italianReserveClubs[0]);
          assert.ok(moves.second.includes(moves.returning));
          log.returns++;
        }
        s = read(cm.startNextSeason(closed));
        assert.equal(s.season, y + 1);
        assert.equal(s.budget, quote.opening);
        assert.equal(cm.careerLeagueOf(s).name, quote.division);
        assert.deepEqual(s.leagueOverrides[A], moves.top);
        assert.deepEqual(s.leagueOverrides[B], moves.second);
        assert.deepEqual(s.italianReserveClubs, moves.waiting);
        assert.ok(s.leagueClubs.includes(s.clubName));
        if (y >= 8) console.log('ITALY SIZE', s.clubName, y, n, pairs.size, 'to', moves.second.length,
          moves.returning ?? '-', moves.waiting.join('/'), quote.opening);
        log.seasons++;
      }
    }
    assert.deepEqual([log.signings, log.seasons, log.scores, log.byes, log.changes, log.returns],
      [15, 36, 27828, 114, 3, 3]);
    console.log('SIZES', JSON.stringify(log));
    checkItalianContracts({ game, storage, reopen, hash, checkTable }, slots);
  } finally {
    Date.now = now;
    Math.random = random;
    cm.restoreEngineRegistrations(current);
    game.saveFence.release(cm.SAVE_KEY);
  }
}
