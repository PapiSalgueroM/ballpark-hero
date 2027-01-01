// node scripts/qa/clubManagerCareerContinuity.mjs --italian-groups --italian-lega
// Separate from the recorded four-group career. Follow the club's actual results,
// including any job changes forced by relegation. Dismissal is disabled.
import assert from 'node:assert/strict';
import { foundClub } from './clubManagerFoundingCup.mjs';

// Of the 27 clubs from Seconda Divisione and Serie D in the historical draw,
// Bassano, Foggia, Monza and SPAL already exist in this career.
const arrivals = ['Alessandria', 'Ancona', 'Casertana', 'Cosenza', 'Forlì', 'Giana Erminio',
  'Ischia Isolaverde', 'Lucchese', 'Lupa Roma', 'Mantova', 'Matera', 'Melfi', 'Messina',
  'Pistoiese', 'Pordenone', 'Pro Piacenza', 'Real Vicenza', 'Renate', 'Santarcangelo',
  'Savoia', 'Teramo', 'Tuttocuoio', 'Vigor Lamezia'];
const sameClubs = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());
const clubs = group => group.table.map(r => r.club);

// Independently reconcile every row to the match scores. In particular,
// sanctions from an archived table must never follow a club into a save.
function checkScores({ table, results }, size) {
  assert.equal(table.length, size);
  assert.equal(new Set(table.map(r => r.club)).size, size);
  assert.equal(Object.keys(results).length, size * (size - 1));
  for (const [i, row] of table.entries()) {
    let w = 0, d = 0, l = 0, gf = 0, ga = 0;
    for (const other of table) {
      if (other === row) continue;
      for (const [home, away] of [[row, other], [other, row]]) {
        const score = results[home.club + '|' + away.club];
        assert.ok(score?.length === 2 && score.every(v => Number.isSafeInteger(v) && v >= 0));
        const a = score[home === row ? 0 : 1], b = score[home === row ? 1 : 0];
        gf += a;
        ga += b;
        if (a > b) w++;
        else if (a === b) d++;
        else l++;
      }
    }
    assert.deepEqual([row.w, row.d, row.l, row.gf, row.ga, row.pts], [w, d, l, gf, ga, 3 * w + d], row.club);
    if (i) assert.ok(table[i - 1].pts >= row.pts);
  }
  return Object.keys(results).length;
}

function checkTie({ games, winner }, legs, survival = false) {
  assert.equal(games.length, legs);
  const last = games.at(-1);
  const { home, away, goals, extra, penalties } = last;
  let diff = goals[0] - goals[1];
  if (legs === 2) {
    const first = games[0];
    assert.deepEqual([first.home, first.away, first.extra, first.penalties], [away, home, undefined, undefined]);
    diff += first.goals[1] - first.goals[0];
  }
  assert.equal(!!extra, !survival && !diff);
  if (extra) diff += extra[0] - extra[1];
  assert.equal(!!penalties, !survival && !diff);
  if (penalties) {
    diff = penalties[0] - penalties[1];
    assert.notEqual(diff, 0);
  }
  assert.equal(winner, diff >= 0 ? home : away);
  return winner === home ? away : home;
}

function checkLega(lega, state, moves, log) {
  const { year, groups, promotion, promoted, entries, intake } = lega;
  assert.equal(year, 2009 + state.season);
  assert.equal(groups.length, 3);
  sameClubs(groups.flatMap(clubs), state.italianThirdTier);
  const dropped = [];
  for (const g of groups) {
    log.league += checkScores(g, 20);
    const { ties, out } = g.survival;
    assert.equal(ties.length, 2);
    const losses = ties.map(t => checkTie(t, 2, true));
    sameClubs(ties.map(t => t.games[1].home), clubs(g).slice(15, 17));
    sameClubs(ties.map(t => t.games[0].home), clubs(g).slice(17, 19));
    sameClubs(out, [g.table[19].club, ...losses]);
    dropped.push(...out);
    log.survival += ties.flatMap(t => t.games).length;
  }
  const { seeds, ties, winner } = promotion;
  assert.equal(seeds.length, 8);
  sameClubs(seeds.slice(0, 3), groups.map(g => g.table[1].club));
  sameClubs(seeds.slice(3, 6), groups.map(g => g.table[2].club));
  const fourth = groups.map(g => g.table[3]);
  const omitted = fourth.filter(r => !seeds.includes(r.club));
  assert.equal(omitted.length, 1);
  assert.equal(omitted[0].pts, Math.min(...fourth.map(r => r.pts)));
  assert.equal(ties.length, 7);
  const sides = t => [t.games[0].home, t.games[0].away];
  let field = seeds;
  for (const round of [ties.slice(0, 4), ties.slice(4, 6), ties.slice(6)]) {
    sameClubs(round.flatMap(sides), field);
    for (const tie of round) {
      checkTie(tie, round.length === 4 ? 1 : 2);
      log.playoffs += tie.games.length;
    }
    field = round.map(t => t.winner);
  }
  assert.deepEqual(field, [winner]);
  sameClubs(promoted, [...groups.map(g => g.table[0].club), winner]);
  sameClubs(promoted, moves.promotedToB);
  assert.equal(intake.places, 9);
  log.qualifiers += checkScores(intake, 12);
  sameClubs(clubs(intake), state.italianLowerPool);
  sameClubs(entries, clubs(intake).slice(0, 9));
  sameClubs(moves.lowerPool, [...clubs(intake).slice(9), ...dropped]);
  const staying = state.italianThirdTier.filter(c => !promoted.includes(c) && !dropped.includes(c));
  sameClubs(moves.outside, [...staying, ...entries, ...moves.survival.out]);
}

function checkTransition(prima, state, moves) {
  assert.equal(prima.legaNext, true);
  assert.equal(prima.year, 2013);
  assert.deepEqual(prima.groups.map(g => g.table.length), [16, 17]);
  assert.ok(prima.groups.every(g => !g.survival));
  sameClubs(prima.groups.flatMap(clubs), state.italianThirdTier);
  sameClubs(prima.promoted, moves.promotedToB);
  const { intake } = prima;
  assert.equal(intake.places, 4);
  assert.equal(checkScores(intake, 16), 240);
  sameClubs(clubs(intake), state.italianLowerPool);
  sameClubs(prima.entries, [...arrivals, ...clubs(intake).slice(0, 4)]);
  sameClubs(moves.lowerPool, clubs(intake).slice(4));
  const staying = state.italianThirdTier.filter(c => !prima.promoted.includes(c));
  sameClubs(moves.outside, [...staying, ...prima.entries, ...moves.survival.out]);
}

export function checkItalianLega({ game, storage, checkTable, hash, reopen }) {
  const { cm, italianChanges } = game;
  const before = cm.engineRegistrations(), clock = Date.now, rng = Math.random;
  const log = { signings: 0, reloads: 0, peakChars: 0, rejected: 0, serieB: 0,
    league: 0, playoffs: 0, survival: 0, qualifiers: 0 };
  const saves = [], jobs = [];
  function read(s) {
    const snapshot = x => hash([x.italianThirdTier, x.italianLowerPool, x.italianReserveClubs,
      x.leagueOverrides, x.table, x.pairResults, x.cupBracket, x.pendingSummary?.offers, x.worldSeed]);
    const expected = snapshot(s);
    const next = reopen(s, log);
    assert.equal(snapshot(next), expected);
    assert.equal(next.italianLega2014, 1);
    assert.equal(next.italianPrima2012, 1);
    saves.push(hash(next));
    return next;
  }
  function rejectDamage(state) {
    const saved = JSON.stringify(cm.trimCareer(state));
    const reject = damage => {
      const copy = JSON.parse(saved);
      damage(copy);
      assert.equal(cm.loadCareer(JSON.stringify(copy)), null, String(damage));
      log.rejected++;
    };
    reject(c => { c.italianLega2014 = 2; });
    reject(c => { delete c.italianPrima2012; });
    if (state.season < 3) reject(c => { c.italianLowerPool = []; });
    else {
      reject(c => { c.italianThirdTier.pop(); });
      reject(c => { c.italianLowerPool[0] = c.italianThirdTier[0]; });
      reject(c => { c.italianLowerPool[0] = c.leagueOverrides.serieb2010[0]; });
      reject(c => { c.italianLowerPool[0] = 'Unknown'; });
      reject(c => { c.italianLowerPool[0] = c.italianLowerPool[1]; });
      reject(c => { c.clubName = c.italianLowerPool[0]; });
      for (const club of [state.italianThirdTier[0], state.italianLowerPool[0]]) {
        reject(c => { c.jobHunt = { ...c.jobHunt, summerMove: { club, blurb: 'An inactive club' } }; });
      }
    }
    if (state.season >= 5) {
      reject(c => { delete c.italianLega2014; });
      reject(c => { delete c.italianLowerPool; });
    }
    if (state.season >= 9) reject(c => { c.italianReserveClubs[0] = c.italianLowerPool[0]; });
  }
  try {
    assert.equal(game.CAREER_RULES.italianLega2014, 1);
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
      const inactive = [...(s.italianThirdTier ?? []), ...(s.italianLowerPool ?? []), ...(s.italianReserveClubs ?? [])];
      if (season >= 5) {
        const participants = [...s.italianThirdTier, ...s.italianLowerPool];
        const ratings = game.legaStrengths(s, participants);
        assert.equal(participants.length, 72);
        assert.ok(participants.every(club => Number.isFinite(ratings[club])));
        assert.ok(new Set(participants.map(club => ratings[club])).size > 1);
      }
      assert.ok(!s.cupBracket?.some(t => inactive.includes(t.home) || inactive.includes(t.away)));
      for (const club of inactive) assert.equal(cm.managerJobAvailable(s, club), false, club);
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
      assert.deepEqual(italianChanges(closed), moves);
      rejectDamage(closed);
      const { top, second, outside, lowerPool = [], waiting = [], survival, promotedToB, prima, lega } = moves;
      assert.equal(top.length, 20);
      assert.equal(top.length + second.length + waiting.length, 42);
      assert.equal(waiting.length, season < 8 ? 0 : season === 8 ? 3 : 2);
      assert.equal(outside.length, season === 1 ? 36 : season < 4 ? 33 : 60);
      assert.equal(lowerPool.length, season === 1 ? 0 : season === 2 ? 10 : season === 3 ? 16 : 12);
      const field = [...top, ...second, ...waiting, ...outside, ...lowerPool];
      assert.equal(new Set(field).size, field.length);
      if (season > 1) {
        const n = season < 9 ? 22 : season === 9 ? 19 : 20;
        const count = Object.keys(s.pairResults.serieb2010).length;
        assert.equal(count, n * (n - 1));
        log.serieB += count;
        assert.equal(promotedToB.length, 4);
        assert.ok(promotedToB.every(c => s.italianThirdTier.includes(c) && second.includes(c)));
        assert.equal(survival.out.length, 4);
        assert.ok(survival.out.every(c => s.leagueOverrides.serieb2010.includes(c) && outside.includes(c)));
      }
      if (season === 4) checkTransition(prima, s, moves);
      if (season < 5) assert.equal(lega, undefined);
      else {
        assert.equal(prima, undefined);
        checkLega(lega, s, moves, log);
      }
      const { offers } = closed.pendingSummary;
      const active = [...top, ...second];
      assert.ok(offers.every(o => !field.includes(o.club) || active.includes(o.club)));
      for (const club of [outside[0], lowerPool[0], waiting[0]].filter(Boolean)) {
        assert.equal(cm.startNextSeason(closed, club), closed);
      }
      let choice;
      if (survival?.out.includes(s.clubName)) {
        assert.equal(cm.startNextSeason(closed), closed);
        choice = offers.find(o => second.includes(o.club))?.club ?? offers.find(o => top.includes(o.club))?.club;
        assert.ok(choice, 'A relegated manager needs a playable offer');
        jobs.push([season, choice]);
      }
      const next = read(cm.startNextSeason(closed, choice));
      const slot = c => choice && s.customClub?.name === c ? s.customClub.replacedClub : c;
      assert.equal(next.season, season + 1);
      assert.equal(next.clubName, choice ?? s.clubName);
      assert.deepEqual(next.italianThirdTier, outside.map(slot));
      assert.deepEqual(next.italianLowerPool ?? [], lowerPool);
      assert.deepEqual(next.italianReserveClubs ?? [], waiting);
      assert.deepEqual(next.leagueOverrides.seriea2010, top.map(slot));
      assert.deepEqual(next.leagueOverrides.serieb2010, second.map(slot));
      for (const club of promotedToB ?? []) assert.equal(cm.managerJobAvailable(next, club), true, club);
      console.log('LEGA YEAR', season, s.clubName, promotedToB?.join('/') ?? 'opening', choice ?? 'stay');
      s = choice && !next.noSack ? game.turnOnNoSack(next) ?? next : next;
    }
    assert.deepEqual(jobs[0], [3, 'Atalanta']);
    assert.deepEqual([log.signings, log.reloads, log.rejected, log.serieB], [15, 49, 178, 6236]);
    assert.deepEqual([log.league, log.playoffs, log.survival, log.qualifiers], [13680, 120, 144, 1584]);
    console.log('ITALIAN LEGA', JSON.stringify({ ...log, jobs }), hash(saves));
    return saves;
  } finally {
    Date.now = clock;
    Math.random = rng;
    cm.restoreEngineRegistrations(before);
    game.saveFence.release(cm.SAVE_KEY);
  }
}
