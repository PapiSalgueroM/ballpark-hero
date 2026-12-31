// Validate both league phase calendars with the recorded field and alternate qualifiers.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkLeague } from './soccerCareerGermanLater.mjs';
import { verifyPokalHistory } from './soccerCareerPokal2018.mjs';
import { compareDraws, verifyDraw } from './soccerCareerEuropeanDraw.mjs';
import { choose } from './soccerCareerEurope2022.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
export function edition(year) {
  const data = read('src/data/germanDraw' + year + '.json');
  const source = read('scripts/data/germanLeaguePhaseDates.json')[year];
  const cutoffs = read('scripts/data/germanCupLeaguePhaseWindows.json')[year].europe;
  const entrants = read('src/data/germanChampionsLeagueEntries.json')[year];
  const slotFor = c => entrants.includes(c) ? c : year === 2024 ? 'Stuttgart' : 'Dortmund';
  return { year, data, league: data.league, source, cutoffs, entrants, slotFor };
}

function checkPostponements(view, league, club, qualified) {
  const field = structuredClone(league);
  const affected = ['Werder Bremen', 'Hoffenheim', 'St. Pauli', 'Leipzig'].includes(club);
  const move = affected && qualified;
  if (move) {
    const mine = field.clubs.indexOf(club);
    const fixture = field.rounds[15].find(([, h, a]) => h === mine || a === mine);
    assert.equal(fixture[0], '2026-01-27');
    fixture[0] = '2026-03-04';
  }
  checkLeague(view, field, club);
  const all = view.rounds.flatMap(r => r.matches);
  const own = all.filter(g => g.home === club || g.away === club);
  assert.equal(all.length, 306);
  assert.equal(all.filter(g => g.date === '2026-01-27').length, move ? 1 : 2);
  assert.equal(all.filter(g => g.date === '2026-03-04').length, move ? 2 : 1);
  assert.equal(all.filter(g => g.movedForGroups).length, Number(move));
  assert.equal(all.filter(g => g.rescheduled).length, move ? 2 : 3);
  if (affected || ['Leverkusen', 'Hamburg'].includes(club)) {
    const delayed = own[affected && !move ? 18 : 23];
    assert.equal(delayed.sourceRound, affected ? 16 : 17);
    assert.equal(delayed.date, affected && !move ? '2026-01-27' : '2026-03-04');
    assert.equal(!!delayed.movedForGroups, move);
    assert.equal(!!delayed.rescheduled, !move);
  }
}

// Recompute all nine ranking criteria from the results exposed at the
// current cutoff. The game uses a different implementation in uclLeaguePhase.
export function standings({ data, slotFor }, club, progress, through) {
  const { group, games } = progress;
  const names = data.clubs.map(c => c === slotFor(club) ? club : c);
  const rows = new Map(names.map(c => [c, { club: c, w: 0, d: 0, l: 0, pts: 0, gf: 0, ga: 0 }]));
  const visited = new Map(names.map(c => [c, []]));
  assert.equal(group.results.length, through * 17);
  assert.equal(group.through, through);
  for (const [index, pairs] of data.rounds.entries()) {
    const own = games[index];
    const actual = pairs.map(([h, a]) => [names[h], names[a]]);
    assert.equal(new Set(actual.flat()).size, 36);
    assert.deepEqual(actual.find(p => p.includes(club)), own.home ? [club, own.opponent] : [own.opponent, club]);
    assert.equal(Boolean(own.score), index < through);
    if (index >= through) continue;
    const results = group.results.slice(index * 17, index * 17 + 17);
    assert.deepEqual(results.map(g => [g.home, g.away]), actual.filter(p => !p.includes(club)));
    const [f, a] = own.score.split('-').map(Number);
    results.push(own.home ? { home: club, away: own.opponent, homeGoals: f, awayGoals: a }
      : { home: own.opponent, away: club, homeGoals: a, awayGoals: f });
    for (const { home, away, homeGoals: hg, awayGoals: ag } of results) {
      for (const [team, opponent, gf, ga] of [[home, away, hg, ag], [away, home, ag, hg]]) {
        const row = rows.get(team);
        row[gf > ga ? 'w' : gf === ga ? 'd' : 'l']++;
        row.pts = row.w * 3 + row.d;
        row.gf += gf;
        row.ga += ga;
        visited.get(team).push({ opponent, away: team === away, gf, ga });
      }
    }
  }
  const sum = xs => xs.reduce((a, b) => a + b, 0);
  const key = r => {
    const met = visited.get(r.club);
    const opponents = met.map(m => rows.get(m.opponent));
    const away = met.filter(g => g.away);
    return [r.pts, r.gf - r.ga, r.gf, sum(away.map(m => m.gf)), r.w, away.filter(m => m.gf > m.ga).length,
      sum(opponents.map(o => o.pts)), sum(opponents.map(o => o.gf - o.ga)), sum(opponents.map(o => o.gf))];
  };
  const order = [...rows.values()].sort((a, b) => {
    const left = key(a), right = key(b);
    for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return right[i] - left[i];
    return a.club < b.club ? -1 : Number(a.club > b.club);
  });
  assert.deepEqual(group.table, order);
  assert.equal(progress.points, rows.get(club).pts);
  assert.equal(progress.place, through === 8 ? order.indexOf(rows.get(club)) + 1 : undefined);
}

function checkBracket(run, counts) {
  const { stages: [stage], through, playoff } = run.firstStage;
  const { table, position } = stage;
  assert.equal(through, position <= 8);
  assert.equal(playoff, position > 8 && position <= 24);
  assert.deepEqual(stage.cutoffs, { direct: table[7].pts, playoff: table[23].pts });
  assert.equal(stage.games.filter(m => m.home).length, 4);
  assert.equal(new Set(stage.games.map(g => g.opponent)).size, 8);
  assert.equal(stage.leagueScores.length, 288);
  if (position > 24) {
    counts.out++;
    assert.equal(run.matches.length, 0);
    return;
  }
  counts[playoff ? 'playoff' : 'direct']++;
  const rank = team => table.findIndex(r => r.club === team) + 1;
  let i = 0;
  for (const round of ['PO', 'R16', 'QF', 'SF', 'Final']) {
    if (!playoff && round === 'PO') continue;
    const first = run.matches[i++];
    assert.equal(first.round, round);
    assert.equal(first.leg, 1);
    const other = rank(first.opponent);
    assert.ok(other > 0 && other <= 24 && other !== position);
    if (round === 'Final') {
      assert.equal(first.home, false);
      counts.finals++;
      break;
    }
    const second = run.matches[i++];
    assert.equal(first.opponent, second.opponent);
    assert.equal(second.leg, 2);
    assert.equal(first.home, !second.home);
    assert.equal(second.aggFor, first.goalsFor + second.goalsFor);
    assert.equal(second.aggAgainst, first.goalsAgainst + second.goalsAgainst);
    assert.notEqual(second.decidedBy, 'awayGoals');
    if (round === 'PO') {
      assert.equal(first.home, position >= 17);
      assert.equal(Math.floor((position - 1) / 2) + Math.floor((other - 1) / 2), 15);
    }
    if (round === 'R16') {
      assert.equal(first.home, playoff);
      const [high, low] = [position, other].sort((a, b) => a - b);
      assert.ok(high <= 8 && low >= 9);
      assert.equal(Math.ceil(high / 2), Math.ceil((low <= 16 ? 17 - low : low - 16) / 2));
    }
    if (!second.won) break;
  }
  assert.equal(i, run.matches.length);
}

export function checkSeason(game, state, snapshots, progress, counts, { year, league, slotFor, source }, cutoffs) {
  const row = state.seasons.at(-1);
  const { club } = row;
  assert.equal(row.year, year);
  const ledger = game.E.readCareerPlayedLeague(row);
  assert.ok(ledger, club);
  const view = game.league.playedLeagueView(ledger);
  if (year === 2025) checkPostponements(view, league, club, !!progress);
  else checkLeague(view, league, club);
  const own = view.rounds.flatMap(r => r.matches).filter(g => g.home === club || g.away === club);
  const entries = game.savedSeasonCompetitions(state, row);
  const all = game.cupCalendar(entries, 34);
  const cups = all.filter(m => m.competition === 'domestic');
  const europe = all.filter(m => m.competition === 'club');
  const day = game => game.match.germanWindowDay ?? game.match.pokalOpening?.date;
  const timeline = all.filter(m => ['domestic', 'club'].includes(m.competition));
  for (const [i, game] of timeline.entries()) {
    const d = day(game);
    assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(game.afterLeague, own.filter(m => m.date < d).length);
    assert.ok(own.every(m => Math.abs(Date.parse(m.date) - Date.parse(d)) >= 2 * 86400000));
    if (i) assert.ok(Date.parse(d) - Date.parse(day(timeline[i-1])) >= 2 * 86400000);
  }
  assert.deepEqual(cups.map(m => [m.afterLeague, m.match.opponent, m.dateLabel]), snapshots);
  assert.equal(game.readPokalBracket(row).flat().length, 63);
  const cup = entries.find(e => e.id === 'domestic').pokalTotals;
  const player = europe.filter(g => g.match.playerGoals !== undefined);
  // The June/July event also belongs to the 2024/25 season. Rebuild its
  // contribution from the individual match records, including unused subs.
  const world = row.clubWorldCup;
  assert.equal(!!world, year === 2024 && ['Bayern Munich', 'Dortmund'].includes(club));
  const summer = entries.find(e => e.id === 'club-world-cup');
  assert.equal(!!summer, !!world);
  const lines = world?.matches.flatMap(m => m.player ? [m.player] : []) ?? [];
  const goals = lines.reduce((n, p) => n + p.goals, 0);
  const assists = lines.reduce((n, p) => n + p.assists, 0);
  if (world) {
    assert.equal(summer.matches.length, world.matches.length);
    assert.deepEqual(summer.matches.map(m => m.playerGoals), world.matches.map(m => m.player?.goals));
    assert.deepEqual([world.apps, world.goals, world.assists], [lines.length, goals, assists]);
  }
  assert.equal(row.apps, view.stats.apps + cup.apps + player.length + lines.length);
  assert.equal(row.goals, view.stats.goals + cup.goals + player.reduce((n, g) => n + g.match.playerGoals, 0) + goals);
  assert.equal(row.assists, view.stats.assists + cup.assists + (row.clubCupRun?.playerAssists ?? 0) + assists);
  if (!progress) {
    assert.equal(europe.length, 0);
    assert.equal(row.clubCupRun, undefined);
    return;
  }
  const run = row.clubCupRun;
  checkBracket(run, counts);
  const board = entries.find(c => c.id === 'club').europeanDraw;
  verifyDraw(board, progress.group.table, 9, club, run.matches);
  compareDraws(progress.bracket, board);
  assert.equal(board.at(-1).ties[0].winner === club, run.result === 'Winner');
  const stage = run.firstStage.stages[0];
  assert.deepEqual(stage.table, progress.group.table);
  assert.equal(europe.length, progress.games.length);
  for (const [i, g] of progress.games.entries()) {
    const m = europe[i];
    const { match } = m;
    assert.deepEqual([g.opponent, g.date, g.home, g.after], [match.opponent, m.dateLabel, match.home, m.afterLeague]);
    const sourceIndex = i < 8 || run.firstStage.playoff ? i : i + 2;
    assert.ok(source.europe[sourceIndex].dates.includes(day(m)));
    if (i < 8) assert.equal(day(m), source.europe[i].actual[slotFor(club)]);
    assert.equal(g.after, cutoffs[sourceIndex]);
    if (match.round === 'Final') assert.equal(g.score, undefined);
    else assert.equal(g.score, match.goalsFor + '-' + match.goalsAgainst);
  }
  for (const alter of [
    s => { s.table[0].pts++; }, s => { s.leagueScores[0]++; }, s => { s.games[1].home = !s.games[1].home; },
    s => { s.position++; }, s => { s.cutoffs.playoff++; }, s => { s.leagueScores.pop(); },
  ]) {
    const edited = structuredClone(row);
    alter(edited.clubCupRun.firstStage.stages[0]);
    assert.equal(game.E.readCareerPlayedLeague(edited), null);
    assert.ok(!game.savedSeasonCompetitions(state, edited).some(g => g.id === 'club'));
    counts.rejected++;
  }
  if (run.matches.length) {
    const edited = structuredClone(row);
    edited.clubCupRun.matches[0].opponent = club;
    assert.equal(game.E.readCareerPlayedLeague(edited), null);
    counts.rejected++;
    const decider = run.matches.findIndex(m => !!m.decidedBy);
    assert.equal(decider, 1);
    for (const change of [
      m => { m.aggFor++; }, m => { m.aggAgainst++; }, m => { m.won = !m.won; },
      m => { m.decidedBy = 'awayGoals'; }, m => { m.etFor = m.goalsFor + 1; },
      m => { m.pensFor = 3; m.pensAgainst = 3; }, m => { m.goalsAgainst = -1; },
    ]) {
      const copy = structuredClone(row);
      change(copy.clubCupRun.matches[decider]);
      assert.equal(game.E.readCareerPlayedLeague(copy) === null, true, 'invalid deciding leg: ' + change);
      assert.ok(!game.savedSeasonCompetitions(state, copy).some(c => c.id === 'club' && c.matches.length));
      counts.rejected++;
    }
    for (const change of [
      r => { r.matches[0].won = true; }, r => { r.matches[0].aggFor = 1; },
      r => { r.matches[0].playerGoals = r.matches[0].goalsFor + 1; },
      r => { r.matches.pop(); }, r => { r.result = r.result === 'Winner' ? 'Final' : 'Winner'; },
    ]) {
      const copy = structuredClone(row);
      change(copy.clubCupRun);
      assert.equal(game.E.readCareerPlayedLeague(copy) === null, true, 'invalid knockout: ' + change);
      counts.rejected++;
    }
  }
  counts.matches += europe.length;
}

// Two qualifiers finish 16th in these saves. Fork each at the final
// whistle to compare both player-controlled legs with the ordinary finish.
function checkSurvival(game, { seed, reload }, closed, control) {
  const { E } = game;
  const view = E.readPendingPlayedLeague(closed);
  assert.equal(view.ownPlace, 16);
  assert.equal(view.survivalOffer.opponent, 'Paderborn');
  let state = closed, reads = 0, confirmation;
  const act = action => {
    const step = { kind: 'german-playoff', action };
    seed(15);
    const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, step);
    assert.ok(next !== state, action.kind);
    if (!next.pendingPlayedLeague) confirmation = state;
    state = reload(next);
    reads++;
    assert.equal(E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, step), state);
    if (state.pendingPlayedLeague) {
      assert.equal(E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, { kind: 'finish' }), state);
      assert.deepEqual(E.readPendingPlayedLeague(state).europeanProgress, view.europeanProgress);
    }
  };
  act({ kind: 'cup-start', fixture: view.survivalOffer.fixture });
  while (state.pendingPlayedLeague && reads < 14) {
    const { match, extraNeeded, duel } = E.survivalMatchView(state);
    const { fixture, stop } = match;
    act(stop ? { kind: 'cup-call', id: stop.id, choice: 'fast' }
      : extraNeeded ? { kind: 'cup-extra', fixture }
        : duel && !duel.result ? { kind: 'cup-kick', fixture, aim: 'centre' } : { kind: 'cup-confirm', fixture });
  }
  assert.ok(!state.pendingPlayedLeague);
  const row = state.seasons.at(-1);
  const ledger = E.readCareerPlayedLeague(row);
  assert.ok(ledger);
  const played = game.league.playedLeagueView(ledger);
  const { tie, totals } = played.survival;
  assert.equal(row.leagueFinish, 16);
  assert.equal(tie.second, 'Paderborn');
  assert.equal(tie.awayGoals, false);
  assert.deepEqual(tie.aggregate, [tie.leg1[0] + tie.leg2[1], tie.leg1[1] + tie.leg2[0]]);
  assert.deepEqual(played.table, view.table);
  assert.deepEqual(played.rounds, view.rounds);
  assert.deepEqual(row.clubCupRun, control.clubCupRun);
  assert.deepEqual(row.cupRun, control.cupRun);
  assert.deepEqual(row.pokalPlayer, control.pokalPlayer);
  assert.deepEqual(game.cupCalendar(game.savedSeasonCompetitions(state, row), 34),
    game.cupCalendar(game.savedSeasonCompetitions(state, control), 34));
  assert.equal(totals.apps, 2);
  for (const stat of ['apps', 'goals', 'assists', 'cleanSheets']) {
    assert.equal(row[stat], control[stat] + totals[stat], stat);
  }
  console.log('Survival tie', row.club, tie.second, tie.aggregate, 'reloads', reads);
  return { confirmation, row };
}

export const verifyEurope2024 = (...args) => verifyPhase(2024, ...args);
export const verifyEurope2025 = (...args) => verifyPhase(2025, ...args);

async function verifyPhase(year, game, { sign, begin, seed, reload }, browser) {
  const draw = edition(year);
  const { league, entrants, source } = draw;
  const extra = year === 2025 ? { germanCalendar2025: 1 } : {};
  const { E } = game;
  const graduate = sign('Werder Bremen', 2000, 13);
  const counts = { seasons: 0, direct: 0, playoff: 0, out: 0, finals: 0, matches: 0, rejected: 0, reloads: 0, tables: 0 };
  const cases = {};
  const playoffs = new Map();
  const results = {};
  function play(club, runnerUp, n, tier = 1) {
    const seasons = graduate.seasons.map(s => ({ ...s, year: s.year + (year - 2005) }));
    const prior = { ...seasons.at(-1), type: 'playing', year: year - 1, club, clubCountry: 'Germany',
      leagueSize: 18, leagueFinish: 2, leagueTitle: false };
    const input = { ...graduate, currentClub: club, seasons, germanCalendar2022: 1, germanCalendar2024: 1, ...extra,
      ...(runnerUp && { seasons: [prior], age: 23, currentClubTier: 1, overall: 92 }),
      ...(n !== undefined && { playerName: 'Pro ' + n, currentClubTier: tier }) };
    const expected = runnerUp || entrants.includes(club);
    const cutoffs = draw.cutoffs.map((n, i) => source.europe[i].exceptions?.[club] ?? n);
    function finish(step) {
      let state = begin(input);
      const ledger = state.pendingPlayedLeague.ledger;
      assert.equal(ledger.germanGroupStatus, expected ? 'groups' : 'out');
      assert.equal(E.readPendingPlayedLeague({ ...state, ['germanCalendar' + year]: undefined }), null);
      assert.equal(E.readPendingPlayedLeague({ ...state, germanLeaguePhaseCalendar: undefined }), null);
      const edited = structuredClone(state);
      edited.pendingPlayedLeague.ledger.germanGroupStatus = expected ? 'out' : 'groups';
      assert.equal(E.readPendingPlayedLeague(edited), null);
      const initial = state.pendingPlayedLeague.pokal.opening;
      assert.equal(initial.date, league.cup[league.clubs.indexOf(club)]);
      const late = game.playedPokalOpening(ledger, true, 2022, 1);
      assert.equal(late.opponent, initial.opponent);
      assert.equal(late.afterLeague, 1);
      assert.equal(!!late.movedForSupercup, initial.afterLeague === 0);
      if (late.movedForSupercup) assert.equal(late.date, year === 2024 ? '2024-08-28' : '2025-08-27');
      const moved = year === 2025 && expected && ['Werder Bremen', 'Hoffenheim', 'St. Pauli', 'Leipzig'].includes(club);
      const short = year === 2025 && (moved || ['Hamburg', 'Leverkusen'].includes(club));
      if (year === 2025) {
        assert.equal(game.pokalWindow(3, initial, 'Other draw').after, short ? 19 : 20);
        for (const opponent of ['Bayern Munich', 'Union Berlin', 'Leipzig']) {
          if (opponent === club) continue;
          const early = [club, opponent].some(c => ['Union Berlin', 'Leipzig'].includes(c));
          assert.equal(game.pokalWindow(4, initial, opponent).label, early ? '22 Apr 2026' : '22-23 Apr 2026');
        }
      }
      for (const window of source.cup.filter(w => w.pair?.includes(club))) {
        const opponent = window.pair.find(c => c !== club);
        const delayed = game.pokalWindow(3, initial, opponent);
        assert.equal(delayed.day, window.dates[0]);
        assert.equal(delayed.after, year === 2024 ? 23 : short ? 20 : 21);
        assert.equal(game.pokalWindow(3, initial, 'Other draw').after, short ? 19 : 20);
      }
      let progress;
      const ties = [], checked = new Set();
      for (let i = 0; i < 108; i++) {
        const view = E.readPendingPlayedLeague(state);
        assert.ok(view, club + ' ' + i);
        const cup = E.pokalMatchView(state);
        if (cup?.step === 'ready') ties.push([view.roundsPlayed, cup.opponent, cup.window ?? game.pokalDateText(cup.opening)]);
        const p = view.europeanProgress;
        if (expected) {
          assert.equal(view.groupWindows.length, 8);
          const through = cutoffs.slice(0, 8).filter(k => k <= view.roundsPlayed).length;
          if (!checked.has(through)) {
            standings(draw, club, p, through);
            checked.add(through);
            counts.tables++;
          } else assert.deepEqual(p.group, progress.group);
          if (through < 8) assert.equal(p.bracket, undefined);
          else {
            const played = cutoffs.slice(8, -1).filter(k => k <= view.roundsPlayed).length;
            verifyDraw(p.bracket, p.group.table, played, club);
            if (!cup && !view.pending && step === 'round') {
              if (played === 1 && p.place <= 8) cases.drawFirstLeg ??= state;
              if (played === 5 && p.out) cases.drawQuarter ??= state;
              if (played === 8 && p.place === 25) cases.drawAfterExit = state;
            }
            if (progress?.bracket) compareDraws(progress.bracket, p.bracket);
            if (played < 2 && p.place <= 8) {
              const tie = p.bracket[0].ties.find(m => m.nextSeed === club);
              assert.equal(p.games.at(-1).opponent, 'Winner of ' + tie.home + ' v ' + tie.away);
            }
          }
          const visible = progress?.games.filter(g => g.score) ?? [];
          assert.deepEqual(p.games.slice(0, visible.length), visible);
          assert.equal(p.games.filter(g => g.score).length,
            p.games.filter(g => g.after <= view.roundsPlayed && g.after < 34).length);
          assert.ok(p.games.every(g => g.score || !g.decision));
          if (through < 8) assert.equal(p.games.length, 8);
          else assert.equal(p.games.filter(g => !g.score).length, Number(!p.out));
          if (!cup && !view.pending && step === 'round' && view.roundsPlayed === 19 && n !== undefined) {
            if (p.place === 8) cases.phaseDirect = state;
            if (p.place === 24) cases.phasePlayoff = state;
            if (p.place === 25) cases.phaseOut = state;
          }
          if (!cup && !view.pending && step === 'round' && view.roundsPlayed === 18 && club === 'Mainz' && runnerUp) {
            cases.phaseJanuary = state;
          }
          progress = p;
        } else assert.equal(p, undefined);
        if (year === 2025 && !cup && !view.pending && step === 'round' && n === undefined) {
          const fixture = view.nextOwn;
          if (fixture?.date === '2026-01-27') cases['january26' + club] = state;
          if (fixture?.date === '2026-03-04' && (moved || !runnerUp)) cases['march26' + club] = state;
        }
        const action = choose(seed, view, cup, step);
        if (year === 2025 && action.kind === 'finish' && step === 'round' && view.survivalOffer) {
          playoffs.set(club, state);
        }
        const next = E.advanceCareerPlayedLeague(state, E.FALLBACK_CLUBS, action);
        assert.notEqual(next, state);
        state = reload(next);
        counts.reloads++;
        if (action.kind === 'finish') break;
      }
      if (expected && step === 'round') assert.equal(checked.size, 9);
      checkSeason(game, state, ties, progress, counts, draw, cutoffs);
      if (progress?.place === 25) cases.drawFiledExit = state;
      if (state.seasons.at(-1).clubCupRun?.matches.at(-1)?.round === 'Final') cases.drawFiledFinal = state;
      counts.seasons++;
      return state.seasons.at(-1);
    }
    const row = finish('round');
    assert.deepEqual(finish('next-decision'), row, club);
    const closed = playoffs.get(club);
    if (closed && closed.pendingPlayedLeague.ledger.edition === row.playedLeague.edition) {
      const match = checkSurvival(game, { seed, reload }, closed, row);
      cases['confirm' + club] = match.confirmation;
      results['confirm' + club] = match.row;
    }
    return row;
  }
  for (const club of league.clubs) {
    play(club, false);
    play(club, true);
    console.log('League phase', club, JSON.stringify(counts));
  }
  if (year === 2025) assert.deepEqual([...playoffs.keys()], ['Heidenheim', 'St. Pauli']);
  const boundaries = year === 2025
    ? [[10,1,8], [0,1,9], [26,1,16], [123,1,17], [259,2,24], [104,2,25], [21,1,4]]
    : [[14,1,8], [56,1,9], [22,1,16], [139,1,17], [79,2,24], [47,2,25], [36,2,2]];
  for (const [n, tier, position] of boundaries) {
    const row = play(year === 2024 ? 'Stuttgart' : 'Dortmund', false, n, tier);
    assert.equal(row.clubCupRun.firstStage.stages[0].position, position);
  }
  assert.ok(counts.finals && counts.out && counts.playoff && counts.direct);
  assert.equal(counts.seasons, 86);
  const expectedCases = ['phaseDirect', 'phaseJanuary', 'phaseOut', 'phasePlayoff',
    'drawFirstLeg', 'drawQuarter', 'drawAfterExit', 'drawFiledExit', 'drawFiledFinal'];
  if (year === 2025) {
    for (const c of ['Werder Bremen', 'Hoffenheim', 'St. Pauli', 'Leipzig']) {
      expectedCases.push('january26' + c, 'march26' + c);
    }
    expectedCases.push('march26Hamburg', 'march26Leverkusen', 'confirmHeidenheim', 'confirmSt. Pauli');
  }
  assert.deepEqual(Object.keys(cases).sort(), expectedCases.sort());
  console.log('League phase total', JSON.stringify(counts));
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases, results);
  }
  verifyPokalHistory(game, {
    seed, reload,
    sign: (club, year, age, flags) => sign(club, year, age, { ...flags, germanEuropeThrough: 2019,
      germanEurope2020: 1, germanCalendar2022: 1, germanCalendar2024: 1, ...extra }),
  }, true, true, year === 2025);
}
