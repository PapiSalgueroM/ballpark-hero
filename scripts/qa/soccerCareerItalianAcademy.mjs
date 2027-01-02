// Run with TZ=UTC. Covers the 21 archived Italian senior starts at both academy ages.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reviewGermanHistory as review } from './soccerCareerGermanSeason.mjs';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';
const { advanceCareerPlayedLeague: act, readPendingPlayedLeague: view } = game;
const access = process.argv.includes('--access') ? JSON.parse(readFileSync(process.argv[process.argv.indexOf('--access') + 1], 'utf8')) : null;
// First random draws span both ends of the qualifying range, from .02 to .999.
const qualificationSeeds = [1, 12345, 987654321, 700, 1400, 1969];
const routes = { in: 0, out: 0, draw: 0, won: 0, lost: 0 };

const archive = JSON.parse(readFileSync('src/data/italianCareerCalendar.json', 'utf8'));
const totals = { offers: 0, alternatives: 0, openers: 0, promoted: 0, reloads: 0, summers: 0 };
function reload(state) {
  const loaded = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(state, 1));
  assert.ok(game.isSoccerCareerSave(loaded));
  totals.reloads++;
  return loaded;
}

function sign(club, year, age) {
  const start = year - 18 + age;
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  seed(2311597295);
  const youth = game.initCareer('Gio Ferri', 'Italy', 'ST', start < 2010 ? '2000s' : start < 2020 ? '2010s' : '2020s',
    stats, 81, start, clubs, null, 88, null, null, club, age === 13 ? 13 : undefined);
  let state = reload({ ...youth, historicalLeagueFields: 1, historicalSerieA: 1 });
  assert.deepEqual([state.academyClubName, state.italianAcademyYear], [club, year]);
  seed(12309);
  for (let a = age; a <= 17; a++) {
    if (a > age) state = reload(game.advanceYouthYear(state, clubs, true));
    const y = start + a - age;
    assert.deepEqual([state.age, state.seasons.at(-1).year, state.currentClub], [a, y, club + ' Youth']);
    if (archive[y]) assert.equal(state.currentLeague, archive[y].clubs.includes(club) ? 'Serie A' : '', club + ' ' + y);
  }
  const homes = state.pendingOffers.filter(o => o.isHomegrown);
  assert.equal(homes.length, 1);
  const home = homes[0];
  assert.equal(home.club.name, club);
  assert.ok(home.wage > 0 && home.transferFee === 0);
  assert.equal(game.nextSeasonYear(state), year);
  assert.equal(new Set(state.pendingOffers.map(o => o.club.name)).size, state.pendingOffers.length);
  for (const o of state.pendingOffers.filter(o => o.club.country === 'Italy')) {
    const known = archive[year].clubs.includes(o.club.name);
    assert.equal(game.leagueSeasonLine(o.club, year), known ? 'Serie A, ' + year + '-' + String(year + 1).slice(-2) : null);
    assert.equal(o.club.league, known ? 'Serie A' : '');
  }
  const other = state.pendingOffers.find(o => !o.isHomegrown);
  assert.ok(other);
  const away = reload(game.acceptOffer(state, other));
  assert.deepEqual([away.currentClub, away.currentLeague, away.weeklyWage, away.academyClubName],
    [other.club.name, other.club.league, other.wage, club]);
  totals.alternatives++;
  seed(12310);
  const signed = reload(game.acceptOffer(state, home));
  assert.deepEqual([signed.currentClub, signed.currentLeague, signed.weeklyWage], [club, home.club.league, home.wage]);
  if (access) {
    const status = access[year][club] ?? 'out';
    assert.equal(game.clubCupEntry(state, year, home.club).status, status, year + ' ' + club);
    const entry = game.clubCupEntry(signed, year, game.currentCupClub(signed));
    assert.deepEqual([entry.reason, entry.status], ['opening', status]);
    routes[status]++;
    // Keep the player and the previous table fixed. Only qualifying ties
    // can change the result of the entry check across seeds.
    const row = { ...signed.seasons.at(-1), year, type: 'playing', club, age: 18, clubCountry: 'Italy', clubTier: home.club.tier };
    for (const n of qualificationSeeds) {
      seed(n);
      const result = game.simulateUCL(signed, row);
      if (status === 'draw') routes[result.qualified ? 'won' : 'lost']++;
      else assert.equal(result.qualified, status === 'in', club + ' ' + year);
    }
  }
  totals.offers++;
  return signed;
}

function open(state, year, league) {
  assert.equal(game.careerPlayedDivision(state, clubs), league, state.currentClub + ' ' + year);
  seed(11422);
  let next = reload(game.advanceProSeason(state, clubs, true, false, false, true));
  if (next.phase === 'retirement_suggestion') {
    const asked = next;
    next = reload(game.declineRetirementSuggestion(asked, clubs));
    assert.equal(next.age, asked.age);
    assert.equal(next.playedLeagueAfterRetirement, undefined);
    console.log(state.currentClub, year, 'declined retirement, stayed age', next.age);
  }
  const v = view(next);
  if (league === null) {
    assert.equal(v, null);
    assert.equal(next.currentLeague, '');
    assert.equal(next.seasons.at(-1).year, year);
    return next;
  }
  assert.ok(v, state.currentClub + ' ' + year + ' ' + next.phase);
  assert.deepEqual([v.year, v.league, v.table.length, next.currentLeague], [year, league, 20, league]);
  if (archive[year]) {
    assert.equal(v.club, state.currentClub);
    assert.equal(next.pendingPlayedLeague.ledger.italianCalendar, 'serie-a-v1');
    assert.deepEqual(v.table.map(r => r.club).sort(), archive[year].clubs);
    assert.ok([v.nextOwn.home, v.nextOwn.away].includes(state.currentClub));
    assert.match(v.nextOwn.date, new RegExp('^' + year + '-'));
  } else {
    assert.equal(next.pendingPlayedLeague.ledger.italianCalendar, undefined);
    // A saved player keeps the original spelling on the table. The
    // projected league world still uses its own roster name.
    assert.equal(v.club, state.currentClub);
    assert.equal(v.table.filter(row => row.club === state.currentClub).length, 1);
    const modern = state.currentClub === 'Hellas Verona' ? 'Verona' : state.currentClub;
    assert.equal(next.leagueWorld.leagues[league].filter(name => name === modern).length, 1);
    if (modern !== state.currentClub) assert.ok(!v.table.some(row => row.club === modern));
  }
  totals.openers++;
  return next;
}

function summer(opening, year) {
  let state = opening;
  const before = state.seasons.filter(row => row.year < year);
  for (let i = 0; i < 90 && state.phase === 'played_league'; i++) {
    const v = view(state);
    const action = v.coppaMatch?.due ? { kind: 'coppa', action: { fixture: v.coppaMatch.day.fixture,
      kind: v.coppaMatch.review ? 'continue' : 'sim' } } : v.state === 'finished' ? { kind: 'finish' }
      : v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
          : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' };
    if (action.kind === 'finish') seed(44);
    state = reload(act(state, clubs, action));
  }
  const result = state.seasons.at(-1);
  if (view(opening)) {
    const played = game.readCareerPlayedLeague(result);
    assert.ok(played, opening.currentClub + ' ' + year);
    assert.equal(played.club, opening.currentClub);
    assert.equal(played.year, year);
    assert.equal(played.league, view(opening).league);
    assert.equal(played.members.length, 20);
  }
  for (let i = 0; i < 60 && state.phase !== 'playing'; i++) {
    state = reload(review(game, state));
  }
  assert.equal(state.phase, 'playing');
  assert.equal(state.currentClub, opening.currentClub);
  assert.equal(state.seasons.filter(r => r.year === year).length, 1);
  assert.deepEqual(state.seasons.slice(0, -1), before);
  assert.equal(game.nextSeasonYear(state), year + 1);
  totals.summers++;
  return state;
}

const clock = Date.now, random = Math.random;
try {
  Date.now = () => 1800000000000;
  if (process.argv.includes('--career')) {
    const through = process.argv.includes('--modern') ? 2025 : process.argv.includes('--extended') ? 2018 : 2008;
    for (const [name, age] of [['Inter Milan', 13], ['Roma', 16]]) {
      let current = sign(name, 2005, age);
      if (process.argv.includes('--cup-calendar')) current = {
        ...current, historicalCoppa: 1, historicalCoppaPlay: 1, historicalCoppaThrough: through,
      };
      for (let year = 2005; year <= 2026; year++) {
        const next = open(current, year, 'Serie A');
        if (process.argv.includes('--cup-calendar')) {
          const preview = view(next);
          assert.equal(!!preview.coppa, year <= through);
          if (year <= through) assert.ok(preview.coppa[0].every(t => t.games.length === (year >= 2008 ? 1 : 2)));
        }
        current = summer(next, year);
        const row = current.seasons.at(-1);
        if (process.argv.includes('--cup-calendar')) {
          assert.equal(game.readCupRun(row)?.coppa?.v, year > through ? undefined : 2);
          for (const previous of current.seasons.filter(s => s.cupRun?.coppa)) {
            assert.deepEqual(game.readCupRun(previous), previous.cupRun);
          }
        }
        console.log(name, age, year, row.leagueFinish, row.leagueApps, current.age, current.phase, game.serializeSoccerCareerSave(current, 1).length);
      }
    }
    assert.equal(totals.summers, 44);
  } else if (!process.argv.includes('--summers')) {
    for (let year = 2005; year <= 2025; year++) {
      for (const age of [13, 16]) {
        if (access) for (const name of Object.keys(access[year])) assert.ok(archive[year].clubs.includes(name));
        const intake = year + age - 18;
        const field = game.italianAcademyClubs(intake, age);
        assert.deepEqual(field.map(c => c.name), archive[year].clubs);
        for (const club of field) {
          const signed = sign(club.name, year, age);
          assert.equal(signed.currentLeague, 'Serie A');
          if (archive[year - 1] && !archive[year - 1].clubs.includes(club.name)) totals.promoted++;
          open(signed, year, 'Serie A');
        }
      }
      console.log(year, '40 offers and debuts, reloads', totals.reloads);
    }
    if (access) {
      assert.ok(routes.won && routes.lost);
      assert.equal(routes.won + routes.lost, routes.draw * qualificationSeeds.length);
      assert.equal(routes.in + routes.out + routes.draw, 840);
      console.log('European entry', JSON.stringify(routes));
    }
    assert.equal(totals.offers, 840);
    assert.equal(totals.alternatives, 840);
    assert.equal(totals.openers, 840);
  } else {
    for (const age of [13, 16]) {
      for (const [name, year, divisions] of [
        ['Juventus', 2005, ['Serie A', null, 'Serie A']],
        ['Carpi', 2015, ['Serie A', null]],
        ['Benevento', 2017, ['Serie A', null, null, 'Serie A']],
        ...archive[2025].clubs.map(name => [name, 2025, ['Serie A',
          ['Pisa', 'Hellas Verona', 'Cremonese'].includes(name) ? 'Serie B' : 'Serie A']]),
      ]) {
        let current = sign(name, year, age);
        for (const [i, league] of divisions.entries()) {
          const next = open(current, year + i, league);
          if (i < divisions.length - 1 || year + i === 2026) current = summer(next, year + i);
        }
        console.log(name, age, year, divisions.map(x => x || 'outside').join(' to '));
      }
    }
    assert.equal(totals.summers, 92);
  }
  console.log(JSON.stringify(totals));
} finally {
  Date.now = clock;
  Math.random = random;
}
