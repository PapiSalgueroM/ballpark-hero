// Run with clubManagerCareerContinuity.mjs --italian-lega-2018. The entire
// 2017 control runs first in a separate instance with its original checks.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';
import { checkScores } from './clubManagerLegaPro.mjs';
import { checkReserve2019 } from './clubManagerReserve2019.mjs';

const reserve = 'Juventus U23';
const entrants = ['Albissola', 'Arezzo', 'Cavese', 'Gozzano', 'Imolese', 'Potenza', 'Rieti', 'Virtus Verona', 'Vis Pesaro'];

function compareRegistration(before, after, keys) {
  const keep = source => Object.fromEntries(Object.entries(source).filter(([k]) => !keys.includes(k)));
  assert.deepEqual(keep(after), keep(before));
}

function checkChampionship(lega, log) {
  assert.deepEqual(lega.groups.map(g => g.table.length), [20, 20, 19]);
  assert.deepEqual(lega.promoted, [...lega.groups.map(g => g.table[0].club), ...lega.promotion.winners]);
  assert.equal(new Set(lega.promoted).size, 5);
  assert.equal(lega.promotion.ties.length, 26);
  assert.equal(lega.promotion.ties.filter(t => t.stage === 'Final').length, 2);
  assert.equal(lega.promotion.ties.flatMap(t => t.games).length, 37);
  assert.equal(lega.cross.games.length, 2);
  const out = lega.groups.flatMap(g => g.survival.out);
  assert.equal(new Set(out).size, 7);
  assert.ok(out.every(c => !lega.promoted.includes(c)));
  const { home, away } = lega.cross.games[0];
  assert.ok(out.includes(home === lega.cross.winner ? away : home));
  assert.ok(!out.includes(lega.cross.winner));
  const cup = lega.cup;
  const matches = cup.groups.reduce((n, g) => n + Object.keys(g.results).length, 0);
  assert.equal(matches, 29);
  assert.equal(cup.direct.length, 30);
  const games = matches + cup.rounds.flatMap(r => r.ties.flatMap(t => t.games)).length;
  assert.equal(games, 72);
  assert.ok(!cup.direct.includes(reserve));
  log.cup = games;
  log.playoffGames = 37;
  log.finals = lega.promotion.winners;
}

export function checkSerieC2018({ game, storage, checkTable, hash, previous, previousReport, previousOpening, reopen }) {
  const { cm, italianChanges } = game;
  const before = cm.engineRegistrations(), clock = Date.now, rng = Math.random;
  const log = { signings: 0, reloads: 0, peakChars: 0, rejected: 0, league: 0, intake: 0, forecasts: 0, jobs: [] };
  const replays = [];
  let review2018;
  const read = state => {
    const next = reopen(state, log);
    assert.equal(next.italianLega2018, 1);
    assert.equal(next.italianReserveExit, state.italianReserveExit);
    assert.equal(next.italianLega2017, 1);
    for (const k of ['italianThirdTier', 'italianLowerPool', 'italianReserveClubs', 'leagueOverrides', 'cupBracket'])
      assert.deepEqual(next[k], state[k], k);
    const index = replays.length;
    if (index < 24) {
      const earlier = { ...next };
      delete earlier.italianLega2018;
      assert.equal(hash(earlier), previous[index], '2017 career diverged at reload ' + (index + 1));
    }
    if (index === 24) compareRegistration(previousOpening, next,
      ['italianLega2018', 'italianReserveExit', 'italianThirdTier', 'italianLowerPool']);
    replays.push(hash(next));
    return next;
  };
  function reject(state, damage) {
    const copy = JSON.parse(JSON.stringify(cm.trimCareer(state)));
    damage(copy);
    assert.equal(cm.loadCareer(JSON.stringify(copy)), null, String(damage));
    log.rejected++;
  }
  try {
    assert.equal(game.CAREER_RULES.italianLega2018, 1);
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
      // Replay the same capture clock as the 2017 control.
      if (season >= 8 && season <= 10) Date.now();
      Date.now();
      const active = season >= 9 && !s.italianReserveExit;
      if (season >= 9) {
        const a = s.leagueOverrides.seriea2010, b = s.leagueOverrides.serieb2010;
        const field = [...a, ...b, ...s.italianThirdTier, ...s.italianLowerPool, ...s.italianReserveClubs];
        assert.equal(field.length, 144 + Number(active));
        assert.equal(new Set(field).size, field.length);
        assert.ok(entrants.every(c => field.includes(c)));
        assert.equal(b.length, season === 9 ? 19 : 20);
        assert.equal(s.italianThirdTier.length, season === 9 ? 59 : 60);
        assert.equal(s.italianLowerPool.length, (season === 9 ? 43 : 42) + Number(active));
        assert.equal(field.includes(reserve), active);
        assert.ok(!active || a.includes('Juventus') && (s.italianThirdTier.includes(reserve) || b.includes(reserve)));
        assert.ok(!cm.managerJobAvailable(s, reserve));
        if (active) {
          const youth = cm.worldRosterFor(s, reserve);
          assert.equal(youth.length, 23);
          assert.ok(youth.every(p => p.g && p.a <= 22));
          const first = new Set(cm.worldRosterFor(s, 'Juventus').map(p => p.worldRosterKey));
          assert.ok(youth.every(p => !first.has(p.worldRosterKey)));
        }
        reject(s, c => { delete c.italianLega2018; });
        reject(s, c => { c.italianReserveClubs[0] = reserve; });
        reject(s, c => { c.italianLowerPool[0] = reserve; });
        reject(s, c => { c.italianThirdTier.pop(); });
      }
      while (s.week < s.calendar.length) {
        const tick = cm.playNextEntry(s, { skipHalftime: true, untilWeek: s.week + 1 });
        assert.equal(tick.state.week, s.week + 1);
        s = tick.state;
      }
      const moves = italianChanges(s);
      assert.ok(moves, 'Missing Italian summer ' + season);
      const review = cm.finishSeason(read(s));
      checkTable(review);
      const closed = read(review.state);
      if (season === 9) review2018 = storage.get(cm.SAVE_KEY);
      if (season >= 7 && season <= 9) { Date.now(); Date.now(); }
      assert.deepEqual(italianChanges(closed), moves);
      assert.equal(closed.cupBracket.length, 15);
      assert.ok(!closed.cupBracket.some(t => t.home === reserve || t.away === reserve));
      reject(closed, c => { c.italianLega2018 = 2; });
      reject(closed, c => { delete c.italianLega2017; });
      reject(closed, c => { c.italianReserveExit = 2009 + season + 1; });
      const { top, second, outside, lowerPool = [], waiting = [], survival, prima, lega } = moves;
      if (season === 8) {
        compareRegistration(previousReport, lega, ['intake', 'entries', 'admission', 'series2018']);
        assert.equal(lega.intake.table.length, 45);
        assert.equal(lega.intake.places, top.includes('Juventus') ? 7 : 8);
      }
      if (season === 9) {
        checkChampionship(lega, log);
        assert.equal(moves.returning, undefined);
        assert.equal(lega.admission.waiting, s.italianReserveClubs[0]);
        assert.ok(lowerPool.includes(lega.admission.waiting));
      }
      if (lega) {
        for (const g of lega.groups) {
          checkScores(g, g.table.length);
          log.league += Object.keys(g.results).length;
        }
        checkScores(lega.intake, lega.intake.table.length);
        log.intake += Object.keys(lega.intake.results).length;
        assert.deepEqual(lega.entries, lega.intake.table.slice(0, lega.intake.places).map(t => t.club));
      }
      if (prima || lega) Date.now();
      Date.now();
      const { offers } = closed.pendingSummary;
      const blocked = [reserve, ...outside, ...lowerPool, ...waiting];
      assert.ok(offers.every(o => !blocked.includes(o.club)));
      assert.equal(cm.startNextSeason(closed, reserve), closed);
      let choice, quote;
      if (survival?.out.includes(s.clubName)) {
        assert.equal(cm.startNextSeason(closed), closed);
        choice = offers.find(o => second.includes(o.club))?.club ?? offers.find(o => top.includes(o.club))?.club;
        assert.ok(choice && cm.managerJobAvailable(closed, choice));
        log.jobs.push([season, choice]);
      } else {
        const held = hash([closed, cm.engineRegistrations()]);
        quote = game.summerFinanceQuote(closed, closed.pendingSummary.position);
        assert.equal(hash([closed, cm.engineRegistrations()]), held);
        assert.equal(quote.divisionBasis, 'settled');
        log.forecasts++;
      }
      const next = read(cm.startNextSeason(closed, choice));
      const slot = c => choice && s.customClub?.name === c ? s.customClub.replacedClub : c;
      assert.equal(next.season, season + 1);
      assert.equal(next.clubName, choice ?? s.clubName);
      assert.equal(new Set(next.squad.map(p => p.id)).size, next.squad.length);
      if (!choice) {
        assert.equal(next.budget, quote.opening);
        assert.equal(cm.careerLeagueOf(next).name, quote.division);
      }
      assert.deepEqual(next.italianThirdTier, outside.map(slot));
      assert.deepEqual(next.italianLowerPool ?? [], lowerPool);
      assert.deepEqual(next.italianReserveClubs ?? [], waiting);
      assert.deepEqual(next.leagueOverrides.seriea2010, top.map(slot));
      assert.deepEqual(next.leagueOverrides.serieb2010, second.map(slot));
      console.log('2018 RULES', season, next.clubName, lega?.admission?.status, moves.promotedToB?.join('/'));
      s = choice && !next.noSack ? game.turnOnNoSack(next) ?? next : next;
    }
    assert.equal(log.forecasts + log.jobs.length, 16);
    assert.deepEqual([log.signings, log.reloads, log.rejected], [15, 49, 80]);
    assert.equal(log.league, 13306);
    assert.equal(log.intake, 18218);
    assert.equal(hash(replays), '179fde7eeb4e167f60775b715aeacfc3b2c34556d325c37277243d5a127edc46');
    console.log('SERIE C 2018', JSON.stringify(log), hash(replays));

    // Exercise the rare promotion separately, after the complete unaltered
    // replay. Only change the reserve rating for the third-tier simulation.
    const original = cm.loadCareer(review2018);
    assert.ok(original?.italianThirdTier.includes(reserve));
    time = Date.UTC(2026, 7, 1);
    Math.random = game.keyedRng('reserve promotion test');
    const alternate = { ...original, clubStrengths: { ...original.clubStrengths, [reserve]: 99 } };
    const promoted = italianChanges(alternate);
    assert.ok(promoted.promotedToB.includes(reserve));
    assert.ok(promoted.top.includes('Juventus'));
    assert.equal(promoted.second.length, 20);
    const opening = reopen(cm.startNextSeason(alternate), { reloads: 0, peakChars: 0 });
    assert.deepEqual(opening.leagueOverrides.serieb2010, promoted.second);
    checkReserve2019({ game, storage, hash, raw: storage.get(cm.SAVE_KEY) });
  } finally {
    Date.now = clock;
    Math.random = rng;
    cm.restoreEngineRegistrations(before);
    game.saveFence.release(cm.SAVE_KEY);
  }
}
