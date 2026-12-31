import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
export const leagues = read('src/data/bundesligaFixtures.json');
const drawFields = read('src/data/germanEuropeanDraw.json');
export const earlierQualifierCalls = [
  [2008, 'Alex Reyes', 'attack', 'balance', 'attack'],
  [2009, 'Jo Fields', 'contain', 'attack', 'attack'],
  [2010, 'Alex Reyes', 'attack', 'contain', 'balance'],
  [2011, 'Alex Reyes', 'attack', 'balance', 'attack'],
  [2012, 'Jo Fields', 'attack', 'balance', 'attack'],
  [2013, 'Alex Reyes', 'attack', 'contain', 'attack'],
  [2014, 'Paul White', 'attack', 'contain', 'attack'],
];

export function checkStandings(club, progress, through) {
  const { table, results } = progress.group;
  assert.equal(progress.group.through, through);
  assert.equal(results.length, through);
  if (!through) {
    assert.equal(table, undefined);
    return;
  }
  const teams = new Set([club, ...progress.games.slice(0, 6).map(g => g.opponent)]);
  assert.equal(teams.size, 4);
  const rows = new Map([...teams].map(team => [team, { club: team, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  const fixtures = new Set();
  function record(team, goals, against) {
    const r = rows.get(team);
    r.gf += goals;
    r.ga += against;
    r[goals > against ? 'w' : goals === against ? 'd' : 'l']++;
    r.pts = 3 * r.w + r.d;
  }
  for (const [i, other] of results.entries()) {
    const own = progress.games[i];
    const [gf, ga] = own.score.split('-').map(Number);
    assert.deepEqual(new Set([club, own.opponent, other.home, other.away]), teams);
    fixtures.add(own.home ? [club, own.opponent].join('/') : [own.opponent, club].join('/'));
    fixtures.add([other.home, other.away].join('/'));
    record(club, gf, ga);
    record(own.opponent, ga, gf);
    record(other.home, other.homeGoals, other.awayGoals);
    record(other.away, other.awayGoals, other.homeGoals);
  }
  assert.equal(fixtures.size, 2 * through);
  assert.deepEqual(new Set(table.map(r => r.club)), teams);
  assert.equal(table.length, 4);
  for (const [i, r] of table.entries()) {
    assert.deepEqual(r, rows.get(r.club));
    if (i) assert.ok(table[i - 1].pts >= r.pts);
  }
  assert.equal(rows.get(club).pts, progress.points);
  if (through === 6) assert.equal(table[progress.place - 1].club, club);
}

function verifyDrawFields(game) {
  let count = 0;
  for (const year of [2015, 2016, 2017]) {
    const pots = drawFields[year];
    const info = new Map(pots.flat());
    assert.equal(info.size, 32);
    for (const club of leagues[year].clubs) for (const playoff of [true, false]) {
      const draw = game.germanEuropeanDraw(year, club, playoff);
      assert.ok(!draw.opponents.includes(club));
      if (playoff && year === 2017) assert.ok(!draw.opponents.includes('Liverpool'));
      const walk = (teams, seeds, countries) => {
        if (teams.length === 3) {
          count++;
          return;
        }
        const options = draw.candidates(teams.length, teams);
        assert.ok(options.length > 0);
        assert.equal(options.length, new Set(options).size);
        for (const team of options) {
          const seed = pots.findIndex(p => p.some(([c]) => c === team));
          const country = info.get(team);
          assert.ok(draw.opponents.includes(team) && country && seed >= 0);
          assert.ok(!seeds.includes(seed) && !countries.includes(country));
          assert.ok(!(country === 'Russia' && countries.includes('Ukraine')));
          assert.ok(!(country === 'Ukraine' && countries.includes('Russia')));
          walk([...teams, team], [...seeds, seed], [...countries, country]);
        }
      };
      walk([], [], ['Germany']);
    }
  }
  console.log('German group choices across 108 entry paths', count);
}

function references(year) {
  const autumn = read('scripts/data/germanGroupWindows' + year + '.json');
  const spring = read('scripts/data/germanKnockoutWindows' + year + '.json');
  return {
    year, archive: leagues[year], spring, groups: autumn.filter(r => r.round.startsWith('Group')),
    cup: [autumn.find(r => r.round === 'Cup 2'), ...spring.filter(r => r.round.startsWith('Pokal'))],
  };
}
export const sources = { 2005: references(2005), 2006: references(2006), 2007: references(2007) };

export function laterSources(year, club, inGroups) {
  const file = kind => read('scripts/data/german' + kind + 'Windows' + (year - year % 2) + '.json')[year];
  const europe = file('European');
  const groups = europe.slice(0, 6).map(g => ({
    ...g, days: g.dates, exceptions: year === 2008 && inGroups ? {} : g.exceptions,
  }));
  const spring = europe.slice(6).filter(r => {
    if (!r.round.startsWith('Last 16') || year === 2008) return true;
    const options = europe.filter(o => o.round === r.round);
    const selected = year === 2010 && ['Hamburg', 'St. Pauli'].includes(club)
      ? options[1] : options.find(o => o.actual[club]) ?? options[0];
    return r === selected;
  });
  const rounds = file('Cup');
  const cup = [2, 3, 4, 5, 6].map(n => {
    const r = rounds.find(r => r.round === n);
    const afterLeague = year === 2008 && inGroups ? r.afterLeague : r.exceptions[club] ?? r.afterLeague;
    return { ...r, afterLeague };
  });
  return { year, groups, spring, cup, delayed: rounds.find(r => ['2011-01-19', '2017-03-14'].includes(r.dates[0])), archive: leagues[year] };
}

function label({ days, dates = days }) {
  const [first, last] = dates.map(date => new Date(date));
  const month = d => d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }).slice(0, 3);
  const start = first.getUTCDate() + (last && month(first) !== month(last) ? ' ' + month(first) : '');
  return start + (last ? '-' + last.getUTCDate() : '') + ' ' + month(last ?? first) + ' ' + first.getUTCFullYear();
}

export function checkDates(club, windows, groups) {
  assert.equal(windows.length, 6);
  for (const [i, game] of windows.entries()) {
    const source = groups[i];
    assert.equal(game.game, i + 1);
    assert.equal(game.afterLeague, source.exceptions[club] ?? source.afterLeague);
    assert.equal(game.simulated, !source.actual[club]);
    if (source.actual[club]) assert.equal(game.day, source.actual[club]);
    else assert.ok(source.days.includes(game.day));
  }
}

export function expectedMoves(draw) {
  const involved = (i, teams) => draw[i].some(m => m.teams.some(team => teams.includes(team)));
  const march = involved(4, ['Frankfurt', 'Energie Cottbus']);
  const april = involved(5, ['Nurnberg', 'Wolfsburg']);
  return { march, april };
}

export function checkLeague(club, view, groups, { year, archive }, moves) {
  const fixtures = view.rounds.flatMap(r => r.matches);
  assert.equal(view.roundsPlayed, 34);
  assert.equal(fixtures.length, 306);
  assert.equal(new Set(fixtures.map(m => m.home + '/' + m.away)).size, 306);
  const shifted = year === 2005 && groups && ['MSV Duisburg', 'Koln'].includes(club);
  const early = year === 2008 && groups && ['Frankfurt', 'Karlsruhe'].includes(club);
  assert.equal(fixtures.filter(m => m.movedForGroups).length, Number(shifted || early || !!moves.europe));
  for (const [i, round] of archive.rounds.entries()) {
    for (const [day, h, a] of round) {
      const home = archive.clubs[h], away = archive.clubs[a];
      const m = fixtures.find(m => m.home === home && m.away === away);
      const move = shifted && home === 'MSV Duisburg' && away === 'Koln';
      assert.equal(m.sourceRound, i + 1);
      const march = moves.march && home === 'Frankfurt' && away === 'Energie Cottbus';
      const april = moves.april && home === 'Nurnberg' && away === 'Wolfsburg';
      const semi = !!moves.semi && (year === 2013 ? home === 'Frankfurt' && away === 'Hannover 96'
        : home === 'Mainz' && away === 'Freiburg');
      const europe = !!moves.europe && (year === 2015 ? home === 'Werder Bremen' && away === 'Stuttgart'
        : home === 'Leipzig' && away === 'Leverkusen');
      const september = early && home === 'Frankfurt' && away === 'Karlsruhe';
      if (september) assert.equal(m.date, '2008-09-13');
      else if (semi) assert.equal(m.date, year === 2013 ? '2014-04-19' : '2018-04-14');
      else if (europe) assert.equal(m.date, year === 2015 ? '2016-04-30' : '2018-04-07');
      else if (march || april) {
        assert.equal(m.date, march ? '2008-03-22' : '2008-04-12');
      } else assert.equal(m.date, move ? '2005-12-14' : day);
      assert.equal(!!m.movedForPokal, march || april || semi);
      assert.equal(!!m.movedForGroups, move || september || europe);
    }
  }
  for (const team of view.table) {
    const matches = fixtures.filter(m => m.home === team.club || m.away === team.club);
    assert.equal(team.played, 34);
    assert.equal(new Set(matches.map(m => m.date)).size, 34);
    const goals = matches.map(m => m.home === team.club ? [m.homeGoals, m.awayGoals] : [m.awayGoals, m.homeGoals]);
    assert.deepEqual([team.goalsFor, team.goalsAgainst, team.points], goals.reduce(([gf, ga, pts], [f, a]) =>
      [gf + f, ga + a, pts + (f === a ? 1 : f > a ? 3 : 0)], [0, 0, 0]));
  }
}

export function checkCompetitionDates(games, view, domestic, club, { year, spring }) {
  const ties = games.filter(g => g.competition === 'domestic');
  assert.deepEqual(ties.map(g => [g.afterLeague, g.match.opponent, g.match.germanDateLabel]), domestic);
  const europe = games.filter(g => g.competition === 'club');
  const windows = view.groupWindows ?? [];
  const leagueDays = view.rounds.flatMap(r => r.matches.filter(m => m.home === club || m.away === club).map(m => m.date));
  assert.equal(leagueDays.length, 34);
  assert.equal(europe.filter(g => g.match.round.startsWith('Group')).length, windows.length);
  for (const [i, g] of europe.entries()) {
    let dates;
    if (i < 6) {
      dates = [windows[i].day];
      const w = windows[i];
      assert.equal(g.afterLeague, w.afterLeague);
      assert.equal(g.dateLabel, label({ days: [w.day] }) + (w.simulated ? ' · Simulated date' : ''));
    } else {
      const moved = year === 2005 && ['Kaiserslautern', 'Stuttgart'].includes(club) && i === 7;
      const round = moved ? 'Later second leg' : g.match.round.replace('Round of 16', 'Last 16').replace(',', '');
      const reference = spring.find(r => r.round === round);
      assert.ok(reference, round);
      dates = reference.dates ?? reference.days;
      if (year === 2007 && club in reference.exceptions) assert.equal(g.afterLeague, reference.exceptions[club]);
      else assert.equal(g.afterLeague, reference.afterLeague);
      assert.equal(g.dateLabel, label(reference) + (moved ? ' · Moved for the league' : ''));
    }
    if (year >= 2008) {
      assert.equal(g.match.germanWindowDay, dates[0]);
      for (const day of dates) {
        assert.equal(leagueDays.filter(d => d < day).length, g.afterLeague);
        assert.ok(leagueDays.every(d => Math.abs(Date.parse(d) - Date.parse(day)) >= 2 * 86400000),
          club + ' has a league game within one day of ' + day);
      }
    }
    assert.ok(g.match.note.includes(g.dateLabel));
  }
  assert.deepEqual(games.map(g => g.afterLeague), games.map(g => g.afterLeague).sort((a, b) => a - b));
}

function checkReplay(games, view, domestic, club, source) {
  checkCompetitionDates(games, view, domestic, club, source);
  const { year } = source;
  const ties = games.filter(g => g.competition === 'domestic');
  const europe = games.filter(g => g.competition === 'club');
  if (year === 2006 && ['Nurnberg', 'Frankfurt'].includes(club)) {
    assert.deepEqual(games.filter(g => g.afterLeague === 34).map(g => g.dateLabel), ['23 May 2007', '26 May 2007']);
  }
  if (year === 2005 && club === 'Wolfsburg') {
    assert.deepEqual(games.filter(g => g.afterLeague === 31).map(g => g.dateLabel), ['25-26 Apr 2006', '29 Apr 2006']);
    assert.equal(games.at(-1).dateLabel, '17 May 2006');
    assert.equal(games.at(-1).match.result, 'Winners');
    assert.ok(!games.at(-1).match.note.includes('on aggregate'));
  }
  if (year === 2007) {
    if (ties.length === 6 && europe.length >= 11) {
      assert.deepEqual(games.filter(g => g.afterLeague === 29).map(g => g.dateLabel), ['19 Apr 2008', '22-23 Apr 2008']);
    }
    if (['Energie Cottbus', 'Stuttgart'].includes(club) && europe.length >= 8) {
      const before = games.filter(g => g.afterLeague === 21).map(g => g.dateLabel);
      assert.deepEqual(before, ties.length >= 4 ? ['26-27 Feb 2008', '4-5 Mar 2008'] : ['4-5 Mar 2008']);
    }
  }
  if (year >= 2008) {
    const days = games.filter(g => g.match.germanWindowDay).map(g => g.match.germanWindowDay);
    assert.equal(days.length, europe.length + ties.length - 1);
    assert.deepEqual(days, [...days].sort(), club + ' ' + year);
    assert.equal(new Set(days).size, days.length);
    if (ties.length === 6 && europe.length === 13) {
      const order = year === 2008 || year === 2012 ? ['club', 'domestic'] : ['domestic', 'club'];
      assert.deepEqual(games.filter(g => g.afterLeague === 34).map(g => g.competition), order);
    }
  }
  return europe.length;
}

export async function verifyGermanSeason(game, signed, { begin, seed, reload, sign, compareOlderSaves, compareAnnualSaves }, browser) {
  const { E, league, bundesligaCalendar } = game;
  const clubs = E.FALLBACK_CLUBS;
  verifyDrawFields(game);
  const cases = {};
  const bremen = { ...signed, germanCupCalendar: 1 };
  const counts = { seasons: 0, groups: 0, winter: 0, domestic: 0, european: 0 };
  const changes = { march: 0, april: 0, both: 0, unchanged: 0 };
  const live = new Set();
  const readTimes = [];
  const campaigns = { groups: 0, results: 0, shifted: [], original: [], mainz: 0, lotte: 0 };
  const later = { finals: [], delayed: 0, semi: 0, original: 0, restored: 0 };
  function play(input, expected, firstCall = 'attack', secondCall = 'contain', finishSeed = 15) {
    const club = input.currentClub;
    let state = begin(input);
    const initial = state.pendingPlayedLeague.ledger;
    const source = sources[initial.year] ?? laterSources(initial.year, club, expected);
    const { year, groups, cup } = source;
    const corrupt = structuredClone(state);
    corrupt.pendingPlayedLeague.ledger.germanGroupStatus = initial.germanGroupStatus === 'groups' ? 'out' : 'groups';
    assert.equal(E.readPendingPlayedLeague(corrupt), null);
    const domestic = [];
    const tracked = ['MSV Duisburg', 'Koln'].includes(club)
      || (year === 2007 && ['Frankfurt', 'Energie Cottbus', 'Nurnberg', 'Wolfsburg'].includes(club))
      || (year === 2008 && ['Frankfurt', 'Karlsruhe'].includes(club))
      || (year === 2013 && ['Frankfurt', 'Hannover 96'].includes(club))
      || (year >= 2015 && ['Stuttgart', 'Werder Bremen', 'Leipzig', 'Leverkusen', 'Freiburg', 'Mainz', 'Gladbach'].includes(club));
    let previous = [];
    const confirmedDates = [];
    const snapshots = [];
    let winter = false;
    for (let i = 0; i < 100; i++) {
      const start = performance.now();
      const v = E.readPendingPlayedLeague(state);
      if (year >= 2015 && v?.europeanProgress) readTimes.push(performance.now() - start);
      assert.ok(v, club + ' lost checkpoint ' + i);
      const ledger = state.pendingPlayedLeague.ledger;
      assert.equal(ledger.edition, initial.edition);
      const c = E.pokalMatchView(state);
      const q = v.qualifier;
      if (year === 2007) {
        const played = v.roundsPlayed;
        snapshots.push({ played, inCup: !!c, moves: ledger.germanCupMoves });
        if (ledger.germanCupMoves) {
          const altered = structuredClone(state);
          delete altered.pendingPlayedLeague.ledger.germanCupMoves;
          assert.equal(E.readPendingPlayedLeague(altered), null);
        }
        if (c?.step === 'ready' && c.round === 'Final' && club === 'Wolfsburg') cases.berlin = state;
        if (!q && state.pendingPlayedLeague.qualifier?.path.calls.length === 2 && !c && expected) cases.zagreb ??= state;
      }
      if (year >= 2008) {
        if (year === 2013 || year === 2017) snapshots.push({ played: v.roundsPlayed, inCup: !!c, moves: ledger.germanCupMoves });
        if (q?.due && q.leg === 2 && !q.review) {
          const stale = structuredClone(state);
          stale.germanCupCalendarThrough = 2007;
          assert.equal(E.readPendingPlayedLeague(stale), null);
        }
        if (!q && !c && !v.pending && v.groupWindows && state.pendingPlayedLeague.qualifier?.path.calls.length === 2) {
          if (year === 2008 && club === 'Schalke 04') cases.schalke ??= state;
          if (year === 2009 && club === 'Stuttgart') cases.stuttgart ??= state;
        }
      }
      if (year >= 2015) {
        const progress = v.europeanProgress;
        const random = Math.random;
        try {
          Math.random = () => assert.fail('Reading a campaign changed the random stream');
          assert.deepEqual(E.readPendingPlayedLeague(state).europeanProgress, progress);
        } finally {
          Math.random = random;
        }
        confirmedDates.push({ played: v.roundsPlayed, moved: ledger.germanEuropeanMove });
        if (!v.groupWindows) assert.equal(progress, undefined);
        else {
          assert.ok(progress, year + ' ' + club);
          const completed = progress.games.filter(g => g.score);
          assert.deepEqual(completed.slice(0, previous.length), previous);
          previous = completed;
          assert.equal(completed.filter(g => g.round.startsWith('Group')).length,
            v.groupWindows.filter(g => g.afterLeague <= v.roundsPlayed).length);
          const points = completed.slice(0, 6).reduce((pts, g) => {
            const [gf, ga] = g.score.split('-').map(Number);
            return pts + (gf > ga ? 3 : Number(gf === ga));
          }, 0);
          assert.equal(progress.points, points);
          checkStandings(club, progress, Math.min(6, completed.length));
          if (completed.length < 6) {
            assert.equal(progress.place, undefined);
            assert.equal(progress.out, false);
            assert.equal(progress.games.length, 6);
          } else {
            assert.ok(progress.place >= 1 && progress.place <= 4);
            assert.equal(progress.games.length, completed.length + Number(!progress.out));
          }
          for (const g of progress.games) {
            assert.equal(!!g.score, g.round !== 'Final' && g.after <= v.roundsPlayed);
            if (!g.score) assert.equal(g.decision, undefined);
          }
          if (!c && !v.live && !v.pending && !q?.due && v.nextOwn) {
            if (year === 2015 && club === 'Leverkusen' && completed.length === 1) cases.autumn ??= state;
            if (year === 2016 && club === 'Gladbach' && completed.length === 1) cases.rain ??= state;
            if (year === 2017 && club === 'Leipzig' && completed.length === 8 && progress.out) cases.exit ??= state;
          }
        }
      } else assert.equal(v.europeanProgress, undefined);
      if (winter) {
        assert.equal(c.step, 'ready');
        assert.equal(c.round, 'Quarter-final');
        assert.equal(v.roundsPlayed, 17);
        winter = false;
        counts.winter++;
      }
      if (q && q.path.calls.length < 2) assert.equal(v.groupWindows, undefined);
      else if (expected) {
        checkDates(club, v.groupWindows, groups);
        if (club === 'Hamburg' && !q?.due && !c && !v.pending && input.playerName === 'Alex Reyes') cases.hamburg ??= state;
        if (club === 'Werder Bremen' && !q?.due && !c && !v.pending && !cases.groups) cases.groups = state;
      } else assert.equal(v.groupWindows, undefined);
      let action;
      if (q?.due) {
        action = q.review ? { kind: 'qualifier-continue', fixture: q.fixture }
          : { kind: 'qualifier', fixture: q.fixture, call: q.leg === 1 ? firstCall : secondCall };
      } else if (c) {
        const index = domestic.length;
        if (c.step === 'ready') {
          if (index) {
            const delayed = year === 2010 && index === 2 && (
              (club === 'Nurnberg' && c.opponent === 'Kickers Offenbach') ||
              (club === 'Kaiserslautern' && c.opponent === 'TuS Koblenz'));
            const march = year === 2016 && index === 3 && club === 'Dortmund' && c.opponent === 'Sportfreunde Lotte';
            const slot = delayed || march ? source.delayed : cup[index - 1];
            if (march) {
              cases.lotte = state;
              campaigns.lotte++;
            }
            if (delayed) {
              later.delayed++;
              cases.january ??= state;
            }
            assert.equal(v.roundsPlayed, slot.afterLeague, [year, club, c.round].join(' '));
            assert.equal(c.window, label(slot));
          }
          domestic.push([v.roundsPlayed, c.opponent, c.window]);
        } else {
          assert.equal(c.step, 'result');
          winter = year === 2005 && c.round === 'Round of 16' && c.result.won;
          assert.equal(!!c.result.nextCup, winter);
          if (winter && club === 'Bayern Munich') {
            cases.winter = state;
            const stale = structuredClone(state);
            stale.pendingPlayedLeague.pokal.calls[2].afterLeague = 14;
            assert.equal(E.pokalMatchView(stale), null);
          }
        }
        assert.ok(E.advanceCareerPlayedLeague(state, clubs, { kind: 'round' }) === state);
        action = { kind: 'pokal', fixture: c.fixture, step: c.step === 'ready' ? 'sim' : 'confirm' };
      } else if (v.live) {
        if (year === 2008 || v.nextOwn.movedForGroups) assert.equal(v.nextOwn.movedForGroups, true);
        else assert.equal(v.nextOwn.movedForPokal, true);
        assert.equal(v.live.fixture, v.nextOwn.id);
        const stop = v.live.stop;
        action = stop ? { kind: 'match-call', id: stop.id, choice: 'fast' } : { kind: 'whistle', fixture: v.live.fixture };
        if (!stop) live.add(club);
      } else if (v.pending) action = { kind: 'goal', id: v.pending.id, choice: 'fast' };
      else if (v.tiebreak) action = { kind: 'tiebreak', id: v.tiebreak.id };
      else if (v.state === 'finished') {
        seed(finishSeed);
        action = { kind: 'finish' };
      } else {
        if (v.nextOwn?.movedForPokal) {
          const key = year === 2017 ? 'mainz' : year === 2013 ? 'hannover' : v.nextOwn.date === '2008-03-22' ? 'march' : 'april';
          cases[key] ??= state;
        }
        if (v.nextOwn?.movedForGroups) {
          if (year === 2008) {
            assert.equal(v.nextOwn.date, '2008-09-13');
            cases.september ??= state;
          } else if (year >= 2015) {
            const key = year === 2015 ? 'bremen' : 'leipzig';
            assert.equal(v.nextOwn.date, year === 2015 ? '2016-04-30' : '2018-04-07');
            cases[key] ??= state;
          } else assert.equal(v.nextOwn.date, '2005-12-14');
          if (club === 'Koln') cases.moved = state;
        }
        action = v.nextOwn?.movedForPokal || (year >= 2008 && v.nextOwn?.movedForGroups) ? { kind: 'kickoff', fixture: v.nextOwn.id }
          : { kind: tracked ? 'round' : 'next-decision' };
      }
      const advanced = E.advanceCareerPlayedLeague(state, clubs, action);
      assert.ok(advanced !== state, JSON.stringify(action));
      state = reload(advanced);
      if (action.kind === 'finish') break;
      if (action.kind === 'whistle') {
        assert.deepEqual(state.pendingPlayedLeague.ledger.rounds.slice(0, -1), ledger.rounds);
        assert.ok(E.advanceCareerPlayedLeague(state, clubs, action) === state);
      }
      if (action.kind === 'pokal') assert.ok(E.advanceCareerPlayedLeague(state, clubs, action) === state);
    }
    const row = state.seasons.at(-1);
    const saved = E.readCareerPlayedLeague(row);
    assert.ok(saved, club);
    assert.equal(saved.germanGroupStatus, expected ? 'groups' : 'out');
    assert.equal(!!row.clubCupRun?.qualified, expected);
    if (expected) {
      const broken = structuredClone(row);
      broken.clubCupRun.qualified = false;
      assert.equal(E.readCareerPlayedLeague(broken), null);
      counts.groups++;
    }
    const view = league.playedLeagueView(saved);
    assert.equal(view.stats.apps, row.leagueApps);
    const moves = year === 2007 ? expectedMoves(game.readPokalBracket(row)) : { march: false, april: false };
    if (year === 2007) {
      if (initial.germanGroupStatus === 'qualifying') {
        assert.ok(JSON.stringify(game.leaguePathView(row.clubCupRun.qualifying)).includes('Dinamo Zagreb'));
      }
      const short = (march, april) => march && april ? 'both' : march ? 'march' : april ? 'april' : undefined;
      assert.equal(saved.germanCupMoves, short(moves.march, moves.april));
      changes[saved.germanCupMoves ?? 'unchanged']++;
      for (const s of snapshots) {
        const ready = n => s.played > n || (s.played === n && !s.inCup);
        assert.equal(s.moves, short(ready(21) && moves.march, ready(24) && moves.april), club + ' ' + JSON.stringify(s));
      }
      const changed = structuredClone(row);
      changed.playedLeague.germanCupMoves = saved.germanCupMoves ? undefined : 'both';
      assert.equal(E.readCareerPlayedLeague(changed), null);
      const missing = structuredClone(row);
      delete missing.cupRun;
      assert.equal(E.readCareerPlayedLeague(missing), null);
    }
    if (year === 2013 || year === 2017) {
      const draw = game.readPokalBracket(row);
      const pair = year === 2013 ? ['Frankfurt', 'Hannover 96'] : ['Mainz', 'Freiburg'];
      moves.semi = draw[4].some(m => m.teams.some(t => pair.includes(t)));
      assert.equal(saved.germanCupMoves, moves.semi ? 'april' : undefined);
      const altered = structuredClone(row);
      altered.playedLeague.germanCupMoves = moves.semi ? undefined : 'april';
      assert.equal(E.readCareerPlayedLeague(altered), null);
      if (moves.semi && year === 2013) later.semi++;
      if (moves.semi && year === 2017) campaigns.mainz++;
      for (const s of snapshots) {
        const cutoff = year === 2013 ? 20 : 21;
        const confirmed = s.played > cutoff || (s.played === cutoff && !s.inCup);
        assert.equal(s.moves, confirmed && moves.semi ? 'april' : undefined);
      }
    }
    if (year === 2010 && domestic[2] && ['Kaiserslautern', 'Nurnberg'].includes(club)) {
      const altered = structuredClone(row);
      const call = altered.cupRun.pokal.calls[2];
      assert.equal(call.afterLeague, domestic[2][0]);
      call.afterLeague = call.afterLeague === 17 ? 18 : 17;
      assert.equal(E.readCareerPlayedLeague(altered), null);
    }
    if (year === 2008 && ['Frankfurt', 'Karlsruhe'].includes(club)) {
      const record = row.cupRun.pokal.opening;
      assert.equal(record.secondRoundAfter, expected ? undefined : 4);
      const broken = structuredClone(row);
      broken.cupRun.pokal.opening.secondRoundAfter = expected ? 4 : undefined;
      assert.equal(E.readCareerPlayedLeague(broken), null);
      if (expected) later.restored++;
      else later.original++;
    }
    if (year >= 2015) {
      const involved = year === 2015 ? ['Werder Bremen', 'Stuttgart'].includes(club)
        : year === 2017 && ['Leipzig', 'Leverkusen'].includes(club);
      const stage = year === 2015 ? 'SF' : 'QF';
      const after = year === 2015 ? 29 : 25;
      moves.europe = !!(involved && row.clubCupRun?.matches.some(m => m.round === stage));
      assert.equal(!!saved.germanEuropeanMove, moves.europe);
      for (const { played, moved } of confirmedDates) {
        assert.equal(!!moved, moves.europe && played >= after, [year, club, played].join(' '));
      }
      if (involved) {
        (moves.europe ? campaigns.shifted : campaigns.original).push(club);
        const altered = structuredClone(row);
        altered.playedLeague.germanEuropeanMove = moves.europe ? undefined : true;
        assert.equal(E.readCareerPlayedLeague(altered), null);
      }
      if (year === 2016 && club === 'Dortmund' && domestic[3]) {
        const altered = structuredClone(row);
        const call = altered.cupRun.pokal.calls[3];
        assert.equal(call.afterLeague, domestic[3][0]);
        call.afterLeague = call.afterLeague === 22 ? 24 : 22;
        assert.equal(E.readCareerPlayedLeague(altered), null);
      }
    }
    checkLeague(club, view, expected, source, moves);
    const calendar = bundesligaCalendar(saved);
    for (const g of view.groupWindows ?? []) assert.ok(!calendar.dates.includes(g.day));
    const competitions = game.savedSeasonCompetitions(state, row);
    const totals = competitions.find(c => c.id === 'domestic').pokalTotals;
    const selected = (competitions.find(c => c.id === 'club')?.matches ?? []).filter(m => m.playerGoals !== undefined);
    // Qualifying and fixture moves cannot grant another appearance.
    assert.equal(row.germanSupercup, undefined);
    assert.equal(row.apps, view.stats.apps + totals.apps + selected.length);
    assert.equal(row.goals, view.stats.goals + totals.goals + selected.reduce((n, m) => n + m.playerGoals, 0));
    assert.equal(row.assists, view.stats.assists + totals.assists + (row.clubCupRun?.playerAssists ?? 0));
    const games = game.cupCalendar(competitions, 34);
    const europe = checkReplay(games, view, domestic, club, source);
    if (year >= 2015 && expected) {
      const replay = games.filter(g => g.competition === 'club' && g.match.round !== 'Final');
      assert.equal(previous.length, replay.length);
      const pots = drawFields[year];
      const qualifiers = initial.germanCalendar === 'bundesliga-qualifying-v1';
      const slot = qualifiers ? { 2015: 'Leverkusen', 2016: 'Gladbach', 2017: 'Liverpool' }[year]
        : pots.flat().some(([t]) => t === club) ? club : { 2015: 'Wolfsburg', 2016: 'Gladbach', 2017: 'Leipzig' }[year];
      const teams = [...new Set(previous.slice(0, 6).map(m => m.opponent))];
      const info = new Map(pots.flat());
      const countries = new Set(teams.map(t => info.get(t)));
      assert.equal(teams.length, 3);
      assert.equal(countries.size, 3, [year, club, ...teams].join(', '));
      assert.ok(!countries.has('Germany') && !(countries.has('Russia') && countries.has('Ukraine')));
      const seeds = [slot, ...teams].map(t => pots.findIndex(pot => pot.some(([name]) => name === t)));
      assert.deepEqual(seeds.sort(), [0, 1, 2, 3]);
      for (const g of games.filter(g => g.competition === 'club')) {
        assert.ok(info.has(g.match.opponent), g.match.opponent);
        assert.notEqual(g.match.opponent, slot);
        assert.notEqual(g.match.opponent, club);
        if (g.match.round.startsWith('Round of 16')) {
          assert.notEqual(info.get(g.match.opponent), 'Germany');
          assert.ok(!teams.includes(g.match.opponent));
        }
      }
      campaigns.groups++;
      campaigns.results += previous.length;
      for (const [i, g] of previous.entries()) {
        const { match, afterLeague, dateLabel } = replay[i];
        assert.equal(g.date, dateLabel);
        assert.equal(g.after, afterLeague);
        assert.equal(g.opponent, match.opponent);
        assert.equal(g.score, match.goalsFor + '-' + match.goalsAgainst);
        assert.equal(g.home, match.home);
        if (i < 8) assert.ok(!leagues[year].clubs.includes(g.opponent));
      }
    }
    if (year >= 2008 && domestic.length === 6 && europe === 13) {
      later.finals.push(year);
      if (year === 2008) cases.may09 ??= state;
      if (year === 2009) cases.may10 ??= state;
    }
    counts.european += europe;
    counts.domestic += domestic.length;
    counts.seasons++;
    if (year === 2005 && club === 'Wolfsburg') cases.replay = state;
    return { played: saved, domestic: row.cupRun, result: row.clubCupRun?.result, europe };
  }

  play(bremen, true);
  play(bremen, false, 'contain');
  for (const club of ['Bayern Munich', 'Schalke 04', 'Koln', 'MSV Duisburg']) {
    play({ ...bremen, currentClub: club }, club === 'Bayern Munich' || club === 'Schalke 04');
  }
  // Hypothetical 2004 histories without a complete table exercise every
  // club as an entrant, including two postponed league fixtures.
  for (const club of sources[2005].archive.clubs) {
    const prior = { ...bremen.seasons.at(-1), type: 'playing', year: 2004, club, clubCountry: 'Germany',
      leagueSize: 18, leagueFinish: 6, leagueTitle: false };
    play({ ...bremen, currentClub: club, currentClubTier: 1, age: 23, overall: 92, seasons: [prior] }, true);
  }
  assert.deepEqual(Object.keys(cases).sort(), ['groups', 'moved', 'replay', 'winter']);
  assert.equal(counts.seasons, 24);
  assert.equal(counts.groups, 21);
  console.log('2005-06 dates, saved decisions, tables and replays', JSON.stringify(counts));
  // The shifted academy history ends in 2005. Only the first tactical
  // call differs between these two Hamburg seasons.
  const hamburg = { ...bremen, playerName: 'Alex Reyes', currentClub: 'Hamburg',
    seasons: bremen.seasons.map(s => ({ ...s, year: s.year + 1 })) };
  play(hamburg, true);
  play(hamburg, false, 'contain');
  for (const club of sources[2006].archive.clubs) {
    const prior = { ...bremen.seasons.at(-1), type: 'playing', year: 2005, club, clubCountry: 'Germany',
      leagueSize: 18, leagueFinish: 2, leagueTitle: false };
    play({ ...bremen, currentClub: club, currentClubTier: 1, age: 23, overall: 92, seasons: [prior] }, true);
  }
  assert.ok(cases.hamburg);
  assert.equal(counts.seasons, 44);
  assert.equal(counts.groups, 40);
  console.log('2005-07 totals for both schedules', JSON.stringify(counts));
  const season = { ...sign('Werder Bremen', 2005, 16), germanCupCalendar: 1 };
  // A pre-existing career with 2005 and 2006 windows keeps the old
  // fixture order when it reaches 2007, even in the middle of qualifying.
  const legacy = begin(season);
  assert.equal(legacy.pendingPlayedLeague.ledger.germanGroupStatus, undefined);
  assert.equal(legacy.pendingPlayedLeague.pokal.opening.cupWindows, undefined);
  assert.ok(E.readPendingPlayedLeague(reload(legacy)));
  const current = { ...season, germanCupCalendarThrough: 2007 };
  const zagreb = { ...current, playerName: 'Maya Green' };
  play(zagreb, true, 'balance');
  play(zagreb, false);
  const entrants = sources[2007].archive.clubs.map(club => [club, current.playerName]);
  // Cover both ends of each affected fixture with a deep cup run.
  entrants.push(['Frankfurt', 'Paul White'], ['Energie Cottbus', 'Alex Green'],
    ['Nurnberg', 'Kim Hong'], ['Wolfsburg', 'Alex Reyes']);
  for (const [club, playerName] of entrants) {
    const prior = { ...current.seasons.at(-1), type: 'playing', year: 2006, club, clubCountry: 'Germany',
      leagueSize: 18, leagueFinish: 2, leagueTitle: false };
    play({ ...current, playerName, currentClub: club, currentClubTier: 1, age: 23, overall: 92, seasons: [prior] }, true);
  }
  assert.ok(Object.values(changes).every(n => n > 0));
  for (const name of ['march', 'april', 'berlin', 'zagreb']) assert.ok(cases[name], name);
  assert.deepEqual([...live].sort(), ['Energie Cottbus', 'Frankfurt', 'Nurnberg', 'Wolfsburg']);
  assert.equal(counts.seasons, 68);
  assert.equal(counts.groups, 63);
  console.log('2007-08 fixture moves', JSON.stringify(changes), '2005-08 totals', JSON.stringify(counts));
  const latest = { ...bremen, germanCupCalendarThrough: 2014 };
  const historical = read('scripts/data/germanQualifyingCalendar.json');
  function alternate(year, club, playerName = latest.playerName, leagueFinish = 2) {
    const prior = { ...latest.seasons.at(-1), type: 'playing', year: year - 1, club, clubCountry: 'Germany',
      leagueSize: 18, leagueFinish, leagueTitle: false };
    return { ...latest, playerName, currentClub: club, currentClubTier: 1, age: 23, overall: 92, seasons: [prior] };
  }
  // Only the first call changes within each qualifying pair. Use
  // the same opponent and the same decision in the return leg.
  const paths = earlierQualifierCalls;
  const springPaths = [
    [2015, 'Alex Reyes', 'attack', 'contain', 'attack'],
    [2016, 'Alex Reyes', 'attack', 'balance', 'attack'],
    [2017, 'Jordan Reyes', 'contain', 'attack', 'attack'],
  ];
  compareOlderSaves([...paths, ...springPaths]);
  for (const [year, playerName, win, loss, second] of paths) {
    const { club } = historical.find(r => r.year === year);
    const entrant = { ...latest, currentClub: club, playerName,
      seasons: latest.seasons.map(s => ({ ...s, year: s.year + year - 2005 })) };
    play(entrant, true, win, second);
    play(entrant, false, loss, second);
    for (const team of leagues[year].clubs) {
      // These promoted teams have no 2008 top-flight finish to carry over.
      // Exercise both outcomes of their tier draw, using stable player seeds.
      if (year === 2009 && ['Freiburg', 'Mainz', 'Nurnberg'].includes(team)) {
        play(alternate(year, team), false);
        play(alternate(year, team, 'Player 1'), true);
      } else play(alternate(year, team), true);
    }
    console.log(year, 'completed both qualifying paths and 18 alternate group entrants');
  }
  for (const [club, id] of [['Frankfurt', 7], ['Karlsruhe', 1]]) {
    const third = alternate(2008, club, 'Player ' + id, 3);
    play(third, true, 'attack', 'attack');
    play(third, false, 'balance', 'attack');
    play(alternate(2008, club, 'Jo Fields', 7), false);
  }
  // These draws reproduce the two delayed ties, the April clash and
  // a double final in the 2011-12 season without changing any outcome.
  play(alternate(2010, 'Nurnberg', 'Player 253'), true);
  play(alternate(2010, 'Kaiserslautern', 'Player 4230'), true);
  play(alternate(2013, 'Hannover 96', 'Player 17'), true);
  play(alternate(2011, 'Bayern Munich', 'Player 16'), true);
  assert.equal(counts.seasons, 221);
  assert.equal(counts.groups, 202);
  assert.deepEqual([...new Set(later.finals)].sort(), [2008, 2009, 2010, 2011, 2012, 2013, 2014]);
  for (const key of ['schalke', 'stuttgart', 'may09', 'may10', 'september', 'january', 'hannover']) {
    assert.ok(cases[key], key);
  }
  assert.equal(later.delayed, 2);
  assert.ok(later.semi > 0);
  assert.equal(later.original, 4);
  assert.equal(later.restored, 4);
  // Change the European run at settlement. A short campaign must not
  // earn later games or change the already completed league and cup.
  let prior;
  for (const [seed, stage, matches] of [
    [7, 'Group Stage', 6], [1, 'R16', 8], [8, 'Quarter-final', 10],
    [3, 'Semi-final', 12], [54, 'Final', 13], [15, 'Winner', 13],
  ]) {
    const result = play(alternate(2012, 'Dortmund'), true, 'attack', 'contain', seed);
    assert.equal(result.result, stage);
    assert.equal(result.europe, matches);
    if (prior) {
      assert.deepEqual(result.played, prior.played);
      assert.deepEqual(result.domestic, prior.domestic);
    }
    prior = result;
  }
  assert.equal(counts.seasons, 227);
  console.log('Additional windows', JSON.stringify(later), '2005-15 totals', JSON.stringify(counts));
  compareAnnualSaves?.();
  const dated = { ...latest, germanCupCalendarThrough: 2017 };
  const playSeason = (year, club, playerName) => play({
    ...alternate(year, club, playerName), germanCupCalendarThrough: 2017,
  }, true);
  for (const [year, playerName, win, loss, second] of springPaths) {
    const { club } = historical.find(r => r.year === year);
    const entrant = { ...dated, currentClub: club, playerName,
      seasons: dated.seasons.map(s => ({ ...s, year: s.year + year - 2005 })) };
    play(entrant, true, win, second);
    play(entrant, false, loss, second);
    for (const team of leagues[year].clubs) playSeason(year, team);
    console.log(year, 'checked qualifying outcomes and 18 campaigns against the final record');
  }
  for (const [year, club, seed] of [
    [2015, 'Werder Bremen', 8], [2015, 'Stuttgart', 15], [2017, 'Leipzig', 2], [2017, 'Leverkusen', 2],
    [2017, 'Mainz', 8], [2017, 'Freiburg', 1], [2016, 'Bayern Munich', 1], [2017, 'Bayern Munich', 90],
  ]) playSeason(year, club, 'Pro ' + seed);
  playSeason(2016, 'Dortmund', 'Player 4280');
  const teams = ['Leipzig', 'Leverkusen', 'Stuttgart', 'Werder Bremen'];
  assert.deepEqual([...new Set(campaigns.shifted)].sort(), teams);
  assert.deepEqual([...new Set(campaigns.original)].sort(), teams);
  assert.equal(counts.seasons, 296);
  assert.equal(counts.groups, 274);
  assert.equal(campaigns.groups, 66);
  assert.equal(campaigns.results, 606);
  for (const year of [2015, 2016, 2017]) assert.ok(later.finals.includes(year), 'Both finals ' + year);
  assert.equal(campaigns.lotte, 1);
  assert.ok(campaigns.mainz > 0);
  for (const name of ['autumn', 'bremen', 'rain', 'lotte', 'leipzig', 'mainz', 'exit']) assert.ok(cases[name], name);
  console.log('In-season European results', JSON.stringify(campaigns));
  readTimes.sort((a, b) => a - b);
  console.log('Pending league with Europe, Node', readTimes.length, 'reads, median and p95 ms',
    ...[0.5, 0.95].map(q => readTimes[Math.floor(readTimes.length * q)].toFixed(2)));
  console.log('2005-18 totals', JSON.stringify(counts));
  if (browser) {
    const { verifyGermanWindows } = await import('./soccerCareerGermanEntryBrowser.mjs');
    await verifyGermanWindows(game, cases);
  }
}

export function reviewGermanHistory(E, c) {
  const clubs = E.FALLBACK_CLUBS;
  switch (c.phase) {
    case 'newspaper': return E.dismissNewspaper(c);
    case 'season_summary': return E.dismissSummary(c, clubs);
    case 'ballon_dor': return E.dismissBallonDor(c, clubs);
    case 'international_debut': return E.dismissDebut(c, clubs);
    case 'world_cup': return E.dismissWorldCup(c, clubs);
    case 'rivalry_event': return E.dismissRivalryEvent(c, clubs);
    case 'transfer_window': return c.transferSituation?.type === 'contract_expiry' ? E.signExtension(c) : E.stayAtClub(c);
    case 'social_media_action': return E.dismissSocialMediaPhase(c, clubs);
    case 'random_events': return E.applyEventChoice(c, 0, clubs);
    case 'moral_dilemma': return c.pendingMoralDilemma
      ? E.applyMoralDilemmaChoice(c, c.pendingMoralDilemma.choices.length - 1) : E.dismissMoralDilemma(c, clubs);
    default: assert.fail('Unexpected ' + c.phase);
  }
}

// Keep an actual academy graduate with the same club across the two
// calendar boundaries and preserve earlier seasons after every summer.
export function verifyGermanHistory(game, { sign, seed, reload }, through) {
  const { E } = game;
  const clubs = E.FALLBACK_CLUBS;
  for (const club of ['Werder Bremen', 'Bayern Munich']) {
    let state = { ...sign(club, 2000, 13), germanCupCalendar: 1, germanCupCalendarThrough: through };
    const archive = [];
    for (let year = 2005; year <= Math.max(2016, through); year++) {
      const key = club + ' ' + year;
      assert.equal(state.seasons.at(-1).year, year - 1);
      assert.equal(state.currentClub, club);
      const entry = game.clubCupEntry(state, year, game.currentCupClub(state));
      seed(1388345438 + year);
      if (year === 2017) {
        // Both graduates suffer a serious injury on this branch. A rehab
        // decision ends their season without a league or European replay.
        const injured = reload(E.advanceProSeason(structuredClone(state), clubs, true, false, false, true));
        assert.equal(injured.phase, 'rehab_choice', key);
        assert.equal(injured.pendingRehab.year, year);
        assert.equal(E.readPendingPlayedLeague(injured), null);
        const rehab = reload(E.applyRehabChoice(injured, 1, clubs));
        assert.equal(rehab.seasons.filter(row => row.year === year).length, 1);
        const row = rehab.seasons.at(-1);
        assert.equal(row.injurySevere, true);
        assert.equal(row.clubCupRun, undefined);
        assert.equal(E.readCareerPlayedLeague(row), null);
        assert.equal(rehab.seriousInjuries.at(-1).path, 'plan');
        assert.equal(E.nextSeasonYear(rehab), year + 1);
        assert.deepEqual(rehab.seasons.slice(0, -1), state.seasons);
        console.log(key, 'rehab preserved the previous record');
        // Fork the last summer again for a full matchday campaign.
        seed(1388345438);
      }
      state = reload(E.advanceProSeason(state, clubs, true, false, false, true));
      for (let i = 0; i < 60; i++) {
        const v = E.readPendingPlayedLeague(state);
        assert.ok(v, key);
        const q = v.qualifier;
        const cup = E.pokalMatchView(state);
        let action;
        if (q?.due) action = q.review ? { kind: 'qualifier-continue', fixture: q.fixture }
          : { kind: 'qualifier', fixture: q.fixture, call: q.leg === 1 ? 'attack' : 'contain' };
        else if (cup) action = { kind: 'pokal', fixture: cup.fixture, step: cup.step === 'ready' ? 'sim' : 'confirm' };
        else if (v.pending) action = { kind: 'goal', id: v.pending.id, choice: 'fast' };
        else if (v.tiebreak) action = { kind: 'tiebreak', id: v.tiebreak.id };
        else if (v.state === 'finished') {
          seed(15);
          action = { kind: 'finish' };
        } else action = { kind: 'next-decision' };
        const next = E.advanceCareerPlayedLeague(state, clubs, action);
        assert.ok(next !== state, key + ' ' + action.kind);
        state = reload(next);
        if (action.kind === 'finish') break;
      }
      const row = state.seasons.at(-1);
      assert.equal(row.year, year);
      const ledger = E.readCareerPlayedLeague(row);
      assert.ok(ledger, key);
      assert.equal(ledger.club, club);
      assert.equal(ledger.rounds.length, 34);
      const groups = row.clubCupRun?.qualified === true;
      if (entry.status !== 'draw') assert.equal(groups, entry.status === 'in', key);
      assert.equal(ledger.germanGroupStatus, year > through ? undefined : groups ? 'groups' : 'out');
      assert.equal(row.cupRun.pokal.opening.cupWindows, year > through ? undefined : 1);
      const games = game.cupCalendar(game.savedSeasonCompetitions(state, row), 34);
      const dates = games.filter(g => g.competition === 'club' && g.dateLabel);
      if (year <= through && groups) assert.ok(dates.length >= 6);
      else assert.equal(dates.length, 0);
      archive.push({ year, ledger, cup: row.cupRun, europe: row.clubCupRun, games });
      for (let i = 0; i < 25 && state.phase !== 'playing'; i++) {
        seed(233 + i);
        state = reload(reviewGermanHistory(E, state));
      }
      assert.equal(state.phase, 'playing', key);
      for (const saved of archive) {
        const previous = state.seasons.find(s => s.year === saved.year);
        assert.deepEqual(E.readCareerPlayedLeague(previous), saved.ledger, key);
        assert.deepEqual(previous.cupRun, saved.cup, key);
        assert.deepEqual(previous.clubCupRun, saved.europe, key);
        assert.deepEqual(game.cupCalendar(game.savedSeasonCompetitions(state, previous), 34), saved.games, key);
      }
      console.log(key, 'reopened', archive.length, 'seasons', ledger.germanGroupStatus ?? 'earlier save rules');
      if (year === 2017) {
        const raw = game.saves.serializeSoccerCareerSave(state, 1);
        console.log(key, 'thirteen seasons, slot bytes UTF-8', Buffer.byteLength(raw), 'UTF-16', raw.length * 2);
      }
    }
  }
}
