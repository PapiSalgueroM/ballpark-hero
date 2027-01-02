// node scripts/qa/clubManagerCareerContinuity.mjs --italian-groups --italian-lega --italian-contraction --italian-expansion --italian-lega-2017
// Separate from the recorded four-group career. Follow the club's actual results,
// including any job changes forced by relegation. Dismissal is disabled.
import assert from 'node:assert/strict';
import { additions, checkExpansion, checkPlayout } from './clubManagerLegaExpansion.mjs';
import { foundClub } from './clubManagerFoundingCup.mjs';

// Of the 27 clubs from Seconda Divisione and Serie D in the historical draw,
// Bassano, Foggia, Monza and SPAL already exist in this career.
const arrivals = ['Alessandria', 'Ancona', 'Casertana', 'Cosenza', 'Forlì', 'Giana Erminio',
  'Ischia Isolaverde', 'Lucchese', 'Lupa Roma', 'Mantova', 'Matera', 'Melfi', 'Messina',
  'Pistoiese', 'Pordenone', 'Pro Piacenza', 'Real Vicenza', 'Renate', 'Santarcangelo',
  'Savoia', 'Teramo', 'Tuttocuoio', 'Vigor Lamezia'];
// Six new registrations join qualifying in summer 2015. In particular,
// the career must keep Fidelis Andria separate from Andria BAT.
const contenders = ['Akragas', 'Fidelis Andria', 'Lupa Castelli Romani', 'Maceratese', 'Monopoli', 'Rimini'];
const arrivals2017 = ['Arzachena', 'Bisceglie', 'Fermana', 'Gavorrano', 'Mestre', 'Ravenna', 'Rende', 'Sicula Leonzio'];
const sameClubs = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());
const clubs = group => group.table.map(r => r.club);

// Independently reconcile every row to the match scores. In particular,
// sanctions from an archived table must never follow a club into a save.
export function checkScores({ table, results }, size) {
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

function checkTie({ games, winner }, legs, survival = false, onLevel) {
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
  if (!diff && onLevel) assert.equal(winner, onLevel);
  else assert.equal(winner, diff >= 0 ? home : away);
  return winner === home ? away : home;
}

function checkOriginalPromotion(promotion, groups, log) {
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
}

const entrants = ties => ties.flatMap(t => [t.games[0].home, t.games[0].away]);

// The real 2017/18 league lost Modena. A career keeps all 57 clubs,
// so every group applies the ordinary two-pair rule with no automatic last place.
function checkPlayout2017({ table, survival: { out, gaps, direct, ties } }) {
  const losses = [], down = [];
  assert.equal(gaps.length, 2);
  for (const [i, j] of [[15, 18], [16, 17]]) {
    const gap = table[i].pts - table[j].pts;
    assert.equal(gaps[i - 15], gap);
    if (gap > 8) down.push(table[j].club);
    else {
      const tie = ties[losses.length];
      assert.deepEqual(entrants([tie]), [table[j].club, table[i].club]);
      losses.push(checkTie(tie, 2, true));
    }
  }
  assert.equal(ties.length, losses.length);
  sameClubs(direct, down);
  sameClubs(out, [...down, ...losses]);
}

function checkCup2017({ groups, direct, byes, rounds, winner, runnerUp }, members) {
  assert.deepEqual([groups.length, direct.length, byes.length], [10, 27, 27]);
  sameClubs([...groups.flatMap(clubs), ...direct], members);
  let games = 0;
  for (const { table, results } of groups) {
    assert.equal(table.length, 3);
    assert.equal(Object.keys(results).length, 3);
    games += 3;
    for (const r of table) {
      const played = table.filter(t => t !== r).map(t => {
        const hosted = results[r.club + '|' + t.club];
        const visited = results[t.club + '|' + r.club];
        assert.notEqual(!!hosted, !!visited);
        return hosted ?? [visited[1], visited[0]];
      });
      const w = played.filter(([a, b]) => a > b).length, d = played.filter(([a, b]) => a === b).length;
      assert.deepEqual([r.pts, r.w, r.d, r.l, r.gf, r.ga], [3 * w + d, w, d, 2 - w - d,
        played[0][0] + played[1][0], played[0][1] + played[1][1]]);
    }
    const ranked = [...table].sort((a, b) => b.pts - a.pts || b.gf - b.ga - a.gf + a.ga || b.gf - a.gf);
    assert.deepEqual(table, ranked);
  }
  assert.deepEqual(rounds.map(r => r.ties.length), [5, 16, 8, 4, 2, 1]);
  let field = [...direct, ...groups.map(g => g.table[0].club)];
  for (const [i, { ties }] of rounds.entries()) {
    sameClubs([...entrants(ties), ...(!i ? byes : [])], field);
    if (i === 5) sameClubs(field, [winner, runnerUp]);
    for (const t of ties) {
      assert.equal(t.awarded, undefined);
      games += t.games.length;
      if (i < 4) checkTie(t, 1);
      else {
        assert.equal(t.games.length, 2);
        const [first, { home, away, goals, extra, penalties }] = t.games;
        assert.deepEqual([first.home, first.away, first.extra, first.penalties], [away, home, undefined, undefined]);
        const margin = goals[0] + first.goals[1] - goals[1] - first.goals[0];
        const awayEdge = first.goals[1] - goals[1];
        assert.equal(!!extra, !margin && !awayEdge);
        const extraEdge = extra ? extra[0] - extra[1] : 0;
        const awayExtra = !extraEdge && extra?.[1];
        assert.equal(!!t.awayGoals, !margin && !!(awayEdge || awayExtra));
        let diff = margin || awayEdge || extraEdge || (awayExtra ? -1 : 0);
        assert.equal(!!penalties, !diff);
        if (penalties) diff = penalties[0] - penalties[1];
        assert.notEqual(diff, 0);
        assert.equal(t.winner, diff > 0 ? home : away);
      }
    }
    field = ties.map(t => t.winner);
    if (!i) field.push(...byes);
  }
  assert.deepEqual(field, [winner]);
  return games;
}

function checkSerieC({ groups, promotion: p, cup, ages }, state, log) {
  assert.equal(ages, undefined);
  log.serieCCup = checkCup2017(cup, state.italianThirdTier);
  // This save has an ineligible cup winner and a direct relegation.
  // Both differ from the real season and must follow the simulated table.
  assert.deepEqual([cup.winner, cup.runnerUp, p.cupSource, p.cupBerth],
    ['Lupa Castelli Romani', 'Lecce', 'runnerUp', 'Lecce']);
  assert.equal(groups[1].table[1].club, cup.winner);
  assert.deepEqual(groups[0].survival.gaps, [10, 7]);
  assert.deepEqual(groups[0].survival.direct, ['Carrarese']);
  const rows = new Map(groups.flatMap(g => g.table.map((r, i) => [r.club, { ...r, rank: i + 1 }])));
  const rank = c => rows.get(c).rank;
  const eligible = [cup.winner, cup.runnerUp].find(c => rank(c) >= 4 && rank(c) <= 15);
  const holder = eligible ?? groups.find(g => clubs(g).includes(cup.winner)).table[3].club;
  assert.equal(p.cupBerth, holder);
  assert.equal(p.cupSource, !eligible ? 'fourth' : holder === cup.winner ? 'winner' : 'runnerUp');
  const seconds = groups.map(g => g.table[1].club), thirds = groups.map(g => g.table[2].club);
  sameClubs(p.byes, [...seconds, ...thirds, holder]);
  assert.equal(p.ties.length, 27);
  assert.equal(new Set(p.seeds).size, 28);
  const round = (start, count, stage) => {
    const ties = p.ties.slice(start, start + count);
    for (const tie of ties) {
      assert.equal(tie.stage, stage);
      assert.equal(!!tie.neutral, stage === 'Final');
      log.playoffs += tie.games.length;
    }
    return ties;
  };
  const first = round(0, 9, 'First round'), second = round(9, 6, 'Second round');
  const winners = ties => ties.map(t => t.winner);
  for (const [i, g] of groups.entries()) {
    const field = clubs(g).slice(3).filter(c => c !== holder).slice(0, 7);
    assert.deepEqual(p.firstFields[i], field);
    const opening = first.slice(i * 3, i * 3 + 3);
    assert.deepEqual(entrants(opening), [field[1], field[6], field[2], field[5], field[3], field[4]]);
    const next = [field[0], ...winners(opening)].sort((a, b) => rank(a) - rank(b));
    assert.deepEqual(entrants(second.slice(i * 2, i * 2 + 2)), [next[0], next[3], next[1], next[2]]);
  }
  sameClubs(p.seeds, [...p.byes, ...p.firstFields.flat()]);
  for (const t of [...first, ...second]) checkTie(t, 1, true);

  // All three simulated groups play 36 matches. The draw decides the
  // venue, but on a level aggregate the better league record wins.
  const edgeWinner = (field, edge) => {
    let candidates = field;
    for (const [key, label] of [['rank', 'rank'], ['pts', 'points'], ['w', 'wins'], ['gf', 'goals scored']]) {
      const value = c => rows.get(c)[key];
      const best = (key === 'rank' ? Math.min : Math.max)(...candidates.map(value));
      const leaders = candidates.filter(c => value(c) === best);
      if (leaders.length === 1) {
        assert.equal(edge.reason, label);
        assert.equal(edge.clubs[0], leaders[0]);
        assert.ok(candidates.includes(edge.clubs[1]) && edge.clubs[1] !== leaders[0]);
        assert.deepEqual(edge.values, edge.clubs.map(value));
        return leaders[0];
      }
      candidates = leaders;
    }
    assert.equal(edge.reason, 'drawing lots');
    assert.equal(edge.values, null);
    assert.ok(candidates.includes(edge.clubs[0]));
    return edge.clubs[0];
  };
  const national = [round(15, 5, 'National first round'), round(20, 4, 'National second round')];
  let survivors = winners(second);
  for (const [i, ties] of national.entries()) {
    const waiting = i ? seconds : [...thirds, holder];
    const seed = edgeWinner(survivors, p.nationalEdges[i]);
    sameClubs(p.nationalSeeds[i], [...waiting, seed]);
    sameClubs(entrants(ties), [...waiting, ...survivors]);
    sameClubs(ties.map(t => t.games[1].home), p.nationalSeeds[i]);
    for (const t of ties) checkTie(t, 2, true, edgeWinner(entrants([t]), t.edge));
    survivors = winners(ties);
  }
  assert.deepEqual(p.finalEight, entrants(national[1]));
  sameClubs(p.semifinals, [0, 1, 2, 3]);
  const semis = round(24, 2, 'Semifinal');
  assert.deepEqual(entrants(semis), p.semifinals.map(i => survivors[i]));
  for (const t of semis) checkTie(t, 2);
  const final = round(26, 1, 'Final');
  sameClubs(entrants(final), winners(semis));
  checkTie(final[0], 1);
  assert.equal(p.winner, final[0].winner);
}

function checkLega(lega, state, moves, log, contraction, expanded, serieC) {
  const { year, groups, promotion, promoted, entries, intake } = lega;
  assert.equal(year, 2009 + state.season);
  assert.equal(lega.contraction, contraction ? true : undefined);
  assert.equal(lega.expanded, expanded ? true : undefined);
  assert.equal(lega.serieC, serieC && year >= 2016 ? true : undefined);
  const revised = expanded && year === 2016;
  const national = serieC && year === 2017;
  if (!revised && !national) assert.deepEqual([lega.cup, lega.ages], [undefined, undefined]);
  const size = contraction && year === 2015 ? 18 : national ? 19 : 20;
  assert.equal(groups.length, 3);
  sameClubs(groups.flatMap(clubs), state.italianThirdTier);
  const dropped = [];
  for (const g of groups) {
    log.league += checkScores(g, size);
    const { ties, out } = g.survival;
    if (revised) checkPlayout(g, checkTie);
    else if (national) checkPlayout2017(g);
    else {
      assert.equal(ties.length, 2);
      const losses = ties.map(t => checkTie(t, 2, true));
      sameClubs(ties.map(t => t.games[1].home), clubs(g).slice(size - 5, size - 3));
      sameClubs(ties.map(t => t.games[0].home), clubs(g).slice(size - 3, size - 1));
      sameClubs(out, [g.table[size - 1].club, ...losses]);
    }
    dropped.push(...out);
    log.survival += ties.flatMap(t => t.games).length;
  }
  if (revised) checkExpansion(lega, state, log, checkTie);
  else if (national) checkSerieC(lega, state, log);
  else checkOriginalPromotion(promotion, groups, log);
  const { winner } = promotion;
  sameClubs(promoted, [...groups.map(g => g.table[0].club), winner]);
  sameClubs(promoted, moves.promotedToB);
  // Summer 2017: nine leave and only six join. The 57-club season
  // drops six, leaving nine places for a return to three groups of 20.
  assert.equal(dropped.length, national ? 6 : 9);
  const places = contraction && year === 2014 ? 3 : size === 18 ? 15 : serieC && year === 2016 ? 6 : 9;
  const newClubs = contraction && year === 2014 ? contenders : expanded && year === 2015 ? additions
    : serieC && year === 2016 ? arrivals2017 : [];
  assert.equal(intake.places, places);
  const pool = serieC && year >= 2016 ? national ? 36 : 33
    : expanded && year >= 2015 ? year === 2015 ? 31 : 25 : contraction ? size === 18 ? 24 : 18 : 12;
  log.qualifiers += checkScores(intake, pool);
  sameClubs(clubs(intake), [...state.italianLowerPool, ...newClubs]);
  sameClubs(entries, clubs(intake).slice(0, places));
  sameClubs(moves.lowerPool, [...clubs(intake).slice(places), ...dropped]);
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

// The first capture predated the discovery of circular 159/DIV. Rebuild
// its order from the same 918 results, using the earlier drawing of lots.
// Keep both the full original digest and the unmodified current one.
function checkHomeLosses(game, moves, seed) {
  const { lega } = moves;
  const groups = lega.groups.map(g => {
    const field = { clubs: clubs(g), table: g.table, results: g.results };
    const table = game.sortItalianGroup(field, 18, seed);
    assert.ok(table);
    return { ...g, table };
  });
  const b = lega.groups[1], pair = b.table.slice(2, 4);
  assert.deepEqual(pair.map(r => r.club), ['Savoia', 'Ancona']);
  assert.deepEqual(groups[1].table.slice(2, 4).map(r => r.club), ['Ancona', 'Savoia']);
  assert.deepEqual(lega.promotion.seeds, ['Taranto', 'Pro Vercelli', 'Cuneo', 'Ischia Isolaverde',
    'Savoia', 'Empoli', 'Ancona', 'Carpi']);
  assert.equal(lega.promotion.winner, 'Ischia Isolaverde');
  assert.deepEqual(b.results['Savoia|Ancona'], [2, 0]);
  assert.deepEqual(b.results['Ancona|Savoia'], [3, 1]);
  for (const [i, r] of pair.entries()) {
    assert.deepEqual([r.pts, r.gf, r.ga, r.w, r.d, r.l], [59, 51, 35, 17, 8, 9]);
    const awayWin = (home, away) => {
      const [h, a] = b.results[home + '|' + away];
      return a > h;
    };
    const awayWins = b.table.filter(t => t !== r && awayWin(t.club, r.club));
    const homeLosses = b.table.filter(t => t !== r && awayWin(r.club, t.club));
    assert.deepEqual([awayWins.length, homeLosses.length], [7, 3 + i]);
  }
  const before = game.legaExchange({ ...lega, groups }, moves.survival.out);
  assert.deepEqual(before.lowerPool, moves.lowerPool);
  assert.deepEqual(moves.outside.slice(15, 17), ['Savoia', 'Ancona']);
  assert.deepEqual(before.outside, [...moves.outside.slice(0, 15), 'Ancona', 'Savoia', ...moves.outside.slice(17)]);
  return { original: before.outside, official: moves.outside };
}

export function checkItalianLega({ game, storage, checkTable, hash, reopen, contraction = false, expanded = false, serieC = false }) {
  const { cm, italianChanges } = game;
  const before = cm.engineRegistrations(), clock = Date.now, rng = Math.random;
  const log = { signings: 0, reloads: 0, peakChars: 0, rejected: 0, serieB: 0,
    league: 0, playoffs: 0, survival: 0, qualifiers: 0 };
  const saves = [], jobs = [];
  const current = [], differences = [];
  const beforeExpansion = [];
  const beforeSerieC = [];
  let fields;
  const edition = contraction ? 1 : undefined;
  log.forecasts = 0;
  if (contraction) Object.assign(log, { cupTies: 0, newcomerPlayers: 0 });
  function read(s) {
    const snapshot = x => hash([x.italianThirdTier, x.italianLowerPool, x.italianReserveClubs,
      x.leagueOverrides, x.table, x.pairResults, x.cupBracket, x.pendingSummary?.offers, x.worldSeed]);
    const expected = snapshot(s);
    assert.equal(s.italianLega2015, edition);
    const next = reopen(s, log);
    assert.equal(snapshot(next), expected);
    assert.equal(next.italianLega2014, 1);
    assert.equal(next.italianLega2015, edition);
    assert.equal(next.italianLega2016, expanded ? 1 : undefined);
    assert.equal(next.italianLega2017, serieC ? 1 : undefined);
    assert.equal(next.italianPrima2012, 1);
    const digest = hash(next);
    current.push(digest);
    if (expanded && next.season <= 6) {
      const previous = { ...next };
      delete previous.italianLega2017;
      delete previous.italianLega2016;
      beforeExpansion.push(hash(previous));
    }
    if (serieC && next.season <= 7) {
      const previous = { ...next };
      delete previous.italianLega2017;
      beforeSerieC.push(hash(previous));
    }
    if (contraction && !expanded && next.season === 7) {
      assert.deepEqual(next.italianThirdTier, fields.official);
      const prior = hash({ ...next, italianThirdTier: fields.original });
      assert.notEqual(digest, prior);
      differences.push(log.reloads);
      saves.push(prior);
    } else saves.push(digest);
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
    if (contraction) {
      reject(c => { c.italianLega2015 = 2; });
      if (state.season < 5) reject(c => { delete c.italianLega2014; });
      // Before the first qualifying draw, a 2014 save has the same
      // memberships. The later fields require the explicit 2015 marker.
      if (state.season >= 6) reject(c => { delete c.italianLega2015; });
      if (state.season === 5) reject(c => { c.italianLowerPool[0] = contenders[0]; });
      if (state.season === 6) {
        // Preserve every identity and the field sizes while putting a
        // brand new contender directly in Serie B, skipping qualification.
        reject(c => {
          const i = c.italianLowerPool.findIndex(club => contenders.includes(club));
          assert.ok(i >= 0);
          const b = c.leagueOverrides.serieb2010;
          const j = b.findIndex(club => club !== c.clubName);
          [b[j], c.italianLowerPool[i]] = [c.italianLowerPool[i], b[j]];
        });
      }
    }
    if (expanded) {
      reject(c => { c.italianLega2016 = 2; });
      if (state.season >= 7) reject(c => { delete c.italianLega2016; });
      if (state.season === 6) reject(c => { c.italianLowerPool[0] = additions[0]; });
      if (state.season === 7) {
        reject(c => {
          const pool = c.italianThirdTier.some(name => additions.includes(name)) ? c.italianThirdTier : c.italianLowerPool;
          const i = pool.findIndex(name => additions.includes(name));
          const b = c.leagueOverrides.serieb2010;
          const j = b.findIndex(name => name !== c.clubName);
          [pool[i], b[j]] = [b[j], pool[i]];
        });
      }
    }
    if (serieC) {
      reject(c => { c.italianLega2017 = 2; });
      if (state.season < 7) reject(c => { delete c.italianLega2016; });
      if (state.season === 7) reject(c => { c.italianLowerPool[0] = arrivals2017[0]; });
      if (state.season >= 8) reject(c => { delete c.italianLega2017; });
      // Keep every club and every list size. New entrants cannot skip
      // their first qualifying draw, Serie C or Serie B.
      if (state.season === 8 || state.season === 9) {
        for (const where of state.season === 8 ? ['serieb2010'] : ['seriea2010', 'reserve']) {
          reject(c => {
            const pool = c.italianLowerPool;
            const i = pool.findIndex(name => arrivals2017.includes(name));
            const field = where === 'reserve' ? c.italianReserveClubs : c.leagueOverrides[where];
            const j = field.findIndex(name => name !== c.clubName);
            assert.ok(i >= 0 && j >= 0);
            [pool[i], field[j]] = [field[j], pool[i]];
          });
        }
      }
    }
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
    assert.equal(game.CAREER_RULES.italianLega2015, edition);
    assert.equal(game.CAREER_RULES.italianLega2016, expanded ? 1 : undefined);
    assert.equal(game.CAREER_RULES.italianLega2017, serieC ? 1 : undefined);
    let time = Date.UTC(2026, 7, 1);
    Date.now = () => time++;
    Math.random = game.keyedRng('italian-first|null');
    game.saveFence.release(cm.SAVE_KEY);
    storage.clear();
    cm.registerCustomClub(null);
    cm.registerLeagueOverrides(null);
    const { fresh } = foundClub(game, storage, game.CAREER_RULES, log, 'era2010', 83, 'seriea');
    // The independent 2015 capture wrote the opener, the review and any
    // third-tier results separately. Closing each file read the founding
    // draft's test clock once. Reproduce those ticks without filesystem I/O.
    const capture = () => { if (contraction) Date.now(); };
    const start = game.turnOnNoSack(fresh);
    let s = read(game.openTrainingYear(cm.beginLeagueCoachSeason({ ...start, worldRatingSeason: 1 })));
    for (let season = 1; season <= 16; season++) {
      assert.equal(s.season, season);
      // The 2017 reference also exported openers 8-10 and the review
      // and league report for seasons 7-9. Playwright's file close
      // reads the test clock once per export, including each opener.
      if (serieC && season >= 8 && season <= 10) capture();
      capture();
      const inactive = [...(s.italianThirdTier ?? []), ...(s.italianLowerPool ?? []), ...(s.italianReserveClubs ?? [])];
      if (season >= 5) {
        const newcomers = contraction && season === 5 ? contenders : expanded && season === 6 ? additions
          : serieC && season === 7 ? arrivals2017 : [];
        const participants = [...s.italianThirdTier, ...s.italianLowerPool, ...newcomers];
        const ratings = game.legaStrengths(s, participants);
        assert.equal(participants.length, serieC && season >= 7 ? 93 : expanded && season >= 6 ? 85 : contraction ? 78 : 72);
        assert.equal(new Set(participants).size, participants.length);
        assert.ok(participants.every(club => Number.isFinite(ratings[club])));
        assert.ok(new Set(participants.map(club => ratings[club])).size > 1);
        if (contraction && season === 6 || expanded && season === 7 || serieC && season === 8) {
          const names = new Set(), keys = new Set();
          for (const club of season === 6 ? contenders : season === 7 ? additions : arrivals2017) {
            assert.ok(participants.includes(club), club);
            let squad = cm.worldRosterFor(s, club);
            if (club === 'Ravenna') {
              // The 2010 loan to Triestina is documented. His return
              // and all subsequent seasons follow this career's ledger.
              const [player] = squad.filter(p => p.n === 'Robson Toledo');
              assert.equal(squad.length, 25);
              assert.deepEqual([player.p, player.a, !!player.g], ['CM', 35, false]);
              assert.equal(game.worldRosterOwner(s, player.worldRosterKey), 'Ravenna');
              assert.ok(!cm.worldRosterFor(s, 'Triestina').some(p => p.n === player.n || p.worldRosterKey === player.worldRosterKey));
              assert.ok(!s.squad.some(p => p.name === player.n || p.worldRosterKey === player.worldRosterKey));
              squad = squad.filter(p => p.n !== player.n);
            }
            assert.equal(squad.length, 24, club);
            assert.equal(squad.filter(p => p.p === 'GK').length, 3, club);
            for (const player of squad) {
              assert.ok(player.n && Number.isFinite(player.r) && !names.has(player.n), club + ' ' + player.n);
              if (season === 8) {
                assert.ok(player.g && player.worldRosterKey && !keys.has(player.worldRosterKey));
                keys.add(player.worldRosterKey);
              }
              names.add(player.n);
            }
          }
          assert.equal(names.size, season === 6 ? 144 : season === 7 ? 168 : 192);
          log.newcomerPlayers += names.size;
        }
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
      if (serieC && season >= 7 && season <= 9) {
        capture(); // review
        capture(); // league report
      }
      assert.deepEqual(italianChanges(closed), moves);
      if (contraction) {
        const ties = closed.cupBracket;
        assert.equal(ties.length, 15);
        assert.ok(ties.some(t => t.round === 'F' && t.winner));
        assert.ok(ties.every(t => !inactive.includes(t.home) && !inactive.includes(t.away)));
        log.cupTies += ties.length;
      }
      rejectDamage(closed);
      const { top, second, outside, lowerPool = [], waiting = [], survival, promotedToB, prima, lega } = moves;
      assert.equal(top.length, 20);
      assert.equal(top.length + second.length + waiting.length, 42);
      assert.equal(waiting.length, season < 8 ? 0 : season === 8 ? 3 : 2);
      if (serieC && season >= 7) {
        assert.equal(outside.length, season === 7 ? 57 : 60);
        assert.equal(lowerPool.length, season === 7 ? 36 : 33);
      } else if (contraction && season >= 5) {
        assert.equal(outside.length, season === 5 ? 54 : 60);
        assert.equal(lowerPool.length, season === 5 ? 24 : expanded ? 25 : 18);
      } else {
        assert.equal(outside.length, season === 1 ? 36 : season < 4 ? 33 : 60);
        assert.equal(lowerPool.length, season === 1 ? 0 : season === 2 ? 10 : season === 3 ? 16 : 12);
      }
      const field = [...top, ...second, ...waiting, ...outside, ...lowerPool];
      assert.equal(new Set(field).size, field.length);
      if (contraction) {
        assert.equal(field.filter(c => contenders.includes(c)).length, season < 5 ? 0 : 6);
        if (season === 5) assert.ok(contenders.every(c => outside.includes(c) || lowerPool.includes(c)));
      }
      if (expanded) {
        assert.equal(field.filter(c => additions.includes(c)).length, season < 6 ? 0 : 7);
        if (season === 6) assert.ok(additions.every(c => outside.includes(c) || lowerPool.includes(c)));
      }
      if (serieC) {
        assert.equal(field.filter(c => arrivals2017.includes(c)).length, season < 7 ? 0 : 8);
        if (season === 7) assert.ok(arrivals2017.every(c => outside.includes(c) || lowerPool.includes(c)));
        if (season === 8) assert.ok(arrivals2017.every(c => !top.includes(c) && !waiting.includes(c)));
      }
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
        checkLega(lega, s, moves, log, contraction, expanded, serieC);
        if (expanded && season === 7) {
          // Batch 419's 2016/17 report. None of these results can change
          // when the new candidates join summer qualifying.
          const { groups, ages, cup, promotion, promoted } = lega;
          assert.equal(hash([groups, ages, cup, promotion, promoted]),
            '77c7edbc8716e40031bebc2ee428e896734a09069e27e323db2d3f69f489f70c');
          if (serieC) assert.deepEqual(lega.entries,
            ['Fermana', 'Benevento', 'Sicula Leonzio', 'Bisceglie', 'Teramo', 'SPAL']);
        }
        if (contraction && !expanded && season === 6) fields = checkHomeLosses(game, moves, s.worldSeed);
      }
      if (prima || lega) capture();
      capture();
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
        assert.ok(cm.managerJobAvailable(closed, choice), choice);
        jobs.push([season, choice]);
      }
      let quote;
      if (!choice) {
        const held = hash([closed, cm.engineRegistrations()]);
        quote = game.summerFinanceQuote(closed, closed.pendingSummary.position);
        assert.equal(hash([closed, cm.engineRegistrations()]), held, 'Forecast changed the current career');
        assert.equal(quote.divisionBasis, 'settled');
      }
      const next = read(cm.startNextSeason(closed, choice));
      const slot = c => choice && s.customClub?.name === c ? s.customClub.replacedClub : c;
      assert.equal(next.season, season + 1);
      assert.equal(next.clubName, choice ?? s.clubName);
      if (contraction) {
        assert.ok(next.leagueClubs.includes(next.clubName));
        assert.equal(new Set(next.squad.map(p => p.id)).size, next.squad.length);
        assert.ok(Number.isFinite(next.budget));
      }
      if (!choice) {
        assert.equal(next.budget, quote.opening, 'Opening budget in season ' + next.season);
        assert.equal(cm.careerLeagueOf(next).name, quote.division);
        log.forecasts++;
      }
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
    assert.equal(log.forecasts + jobs.length, 16);
    if (serieC) {
      assert.deepEqual([log.legaCup, log.serieCCup], [73, 69]);
      assert.deepEqual([log.signings, log.reloads, log.rejected, log.serieB], [15, 49, 274, 6236]);
      assert.deepEqual([log.league, log.playoffs, log.qualifiers], [13344, 177, 12000]);
      assert.deepEqual([log.cupTies, log.newcomerPlayers], [240, 504]);
      assert.deepEqual([log.survival, log.forecasts], [140, 11]);
      assert.deepEqual(jobs, [[3, 'Atalanta'], [6, 'Triestina'], [10, 'Cesena'], [13, 'Forlì'], [14, 'Livorno']]);
      // Through the season seven review the entire 2016 career must
      // replay unchanged except for the marker, including the job moves.
      assert.equal(beforeSerieC.length, 21);
      assert.equal(hash(beforeSerieC), 'df3db8ff226f4f5d1216231ef86a762986b80a92cc88916b616bc566e9408efe');
      // The 2017 qualifier draw changes the two lists for the next
      // opener. Pin the new 49-reload career independently of 2016.
      assert.equal(hash(current), '40c7fe2b4360fad99c013aeb9a00187c388858b5ec0b02ff2e0f40c74a78082e');
    } else if (expanded) {
      assert.equal(log.legaCup, 73);
      assert.deepEqual([log.signings, log.reloads, log.rejected, log.serieB], [15, 49, 239, 6236]);
      assert.deepEqual([log.league, log.playoffs, log.qualifiers], [13458, 149, 7236]);
      assert.deepEqual([log.cupTies, log.newcomerPlayers], [240, 312]);
      // Group A's nine-point gap takes out one tie. The new qualifiers
      // reach Serie B on merit, changing the job offers from season ten.
      assert.deepEqual([log.survival, log.forecasts], [142, 11]);
      assert.deepEqual(jobs, [[3, 'Atalanta'], [6, 'Triestina'], [10, 'Cesena'], [13, 'AlbinoLeffe'], [16, 'Chievo Verona']]);
      // Separate capture with the 2016 marker, including all 49 reloads.
      assert.equal(hash(current), '7eaf8c7233e365c2a747dbbbc3f9651b4bcc788887d3e6becb08ba6ac4061b2f');
      // The first six seasons must reproduce the pre-expansion career
      // exactly, except for the new format marker. Summer 2016 is the
      // first change to membership, after the season six review.
      assert.equal(beforeExpansion.length, 18);
      assert.equal(hash(beforeExpansion), '3c3b1cc62f8f4932a09d346b21e05303be35ad4648be733c0cb070088c7c3881');
    } else if (contraction) {
      assert.deepEqual([log.forecasts, log.cupTies, log.newcomerPlayers], [11, 240, 144]);
      assert.deepEqual([log.signings, log.reloads, log.rejected, log.serieB], [15, 49, 211, 6236]);
      assert.deepEqual([log.league, log.playoffs, log.survival, log.qualifiers], [13458, 120, 144, 3918]);
      assert.deepEqual(jobs, [[3, 'Atalanta'], [6, 'Triestina'], [9, 'Grosseto'], [13, 'Forlì'], [15, 'Torino']]);
      // Independent fixed-clock capture before adding forecast reads.
      assert.equal(hash(saves), '3dc7e7c27554bc0e4db545b97ff7e675fc0e2faedd84d82d522df393e22f2a7d');
      assert.deepEqual(differences, [19, 20, 21]);
      assert.equal(hash(current), 'a03dc378c6a47e50e6613d48ea2df929925d8f5ae45ed14813866224bf8701f6');
      console.log('ITALIAN PRE-159/DIV', hash(saves), 'changed reloads', differences.join(', '));
    } else {
      assert.equal(log.forecasts, 11);
      assert.deepEqual([log.signings, log.reloads, log.rejected, log.serieB], [15, 49, 178, 6236]);
      assert.deepEqual([log.league, log.playoffs, log.survival, log.qualifiers], [13680, 120, 144, 1584]);
      assert.deepEqual(jobs, [[3, 'Atalanta'], [6, 'Triestina'], [7, 'Bologna'], [12, 'Sassuolo'], [14, 'Bari']]);
      assert.equal(hash(saves), '642a9b97582eed2ed3b758c4bf0a3cebbea8e19773c649d2d4d0345747f92db0');
    }
    console.log(serieC ? 'ITALIAN SERIE C' : expanded ? 'ITALIAN EXPANSION' : contraction ? 'ITALIAN CONTRACTION' : 'ITALIAN LEGA',
      JSON.stringify({ ...log, jobs }), hash(current));
    return current;
  } finally {
    Date.now = clock;
    Math.random = rng;
    cm.restoreEngineRegistrations(before);
    game.saveFence.release(cm.SAVE_KEY);
  }
}
