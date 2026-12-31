import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { advancePlayedLeague, openPlayedLeague, playedLeagueFinalOrder, playedLeagueView, readPlayedLeague,
  replayFrenchTable, settlePlayedLeagueTiebreak, type PlayedLeague, type PlayedLeagueInput } from '@/lib/soccerCareerPlayedLeague';
import { usesFrenchCalendar } from '@/lib/soccerCareerFrenchCalendar';
import frozen from '@/data/frenchCareerCalendar2005.json';
import toulouse from '@/data/frenchCareerCalendar2006.json';
import lens from '@/data/frenchCareerCalendar2007.json';
import girondins from '@/data/frenchCareerCalendar2008.json';
import om from '@/data/frenchCareerCalendar2009.json';
import lille from '@/data/frenchCareerCalendar2010.json';
import montpellier from '@/data/frenchCareerCalendar2011.json';
import ajaccio from '@/data/frenchCareerCalendar2012.json';
import earliest from '@/data/frenchCareerCalendar2013.json';
import prior from '@/data/frenchCareerCalendar2014.json';
import calendar from '@/data/frenchCareerCalendar2015.json';
import next from '@/data/frenchCareerCalendar2016.json';

afterEach(cleanup);

function opening(seed = 609, year = 2015): PlayedLeagueInput {
  const members = (year === 2013 ? earliest[2013] : year === 2014 ? prior[2014] : year === 2015 ? calendar[2015] : next[2016]).clubs.map(club => ({ club, strength: 61 }));
  return { league: 'Ligue 1', year, seed, club: 'Nantes', members, frenchCalendar: 'ligue-1-v1', frenchDiscipline: 1,
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } };
}

function play(input: PlayedLeagueInput) {
  let league = openPlayedLeague(input)!;
  for (let round = 0; round < 38; round++) league = advancePlayedLeague(league);
  return league;
}

function scoreless(ledger: PlayedLeague) {
  const rounds = playedLeagueView(ledger)!.rounds.map(({ matches }) => ({
    scores: matches.map((): [number, number] => [0, 0]), appearance: null, goals: [],
  }));
  return { ...ledger, rounds };
}

it('settles Angers vs Saint-Étienne for third without changing the previous career or a single score', () => {
  const old = play({ ...opening(), frenchDiscipline: undefined });
  const ledger = play(opening());
  expect(ledger.rounds).toEqual(old.rounds);
  expect(ledger.edition).toBe(old.edition);
  const oldView = playedLeagueView(old)!;
  expect(oldView.tiebreak).toMatchObject({ firstPlace: 3, lastPlace: 4, clubs: ['Angers', 'Saint-Étienne'] });
  const prior = settlePlayedLeagueTiebreak(old, oldView.tiebreak!.id);
  expect(readPlayedLeague(JSON.parse(JSON.stringify(prior)))).toEqual(prior);
  expect(oldView.table.every(t => !t.discipline)).toBe(true);
  expect(readPlayedLeague({ ...ledger, tiebreaks: prior.tiebreaks })).toBeNull();
  const view = playedLeagueView(JSON.parse(JSON.stringify(ledger)))!;
  expect(view.tiebreak).toBeNull();
  expect(playedLeagueFinalOrder(ledger)!.slice(2, 4)).toEqual(['Angers', 'Saint-Étienne']);
  expect(view.table.slice(2, 4).map(t => t.discipline)).toEqual([
    { yellow: 76, red: 4, points: 88, tiedGroup: 0 }, { yellow: 82, red: 5, points: 97, tiedGroup: 0 },
  ]);
  const page = render(<PlayedLeagueSeason view={view} disabled={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  const tied = page.container.querySelector('[data-french-tie]');
  expect(tied).toHaveTextContent('Fair play · Places 3 to 4');
  expect(tied).toHaveTextContent('76Y + 4R × 3 = 88 pts');
  expect(tied).toHaveTextContent('82Y + 5R × 3 = 97 pts');
  fireEvent.click(screen.getByText(/League cards · Nantes/));
  const records = screen.getByRole('list', { name: 'League card points' });
  expect(within(records).getAllByRole('listitem')).toHaveLength(20);
  fireEvent.click(screen.getByText('How do ties work?'));
  expect(screen.getByText(/Fewer league card points wins/)).toBeVisible();
  expect(screen.queryByText('Simulate the playoff')).toBeNull();
});

it('keeps the 2006 award out of careers and applies it only to the historical score replay', () => {
  const members = toulouse[2006].clubs.map(club => ({ club, strength: 61 }));
  const start: PlayedLeagueInput = { ...opening(), year: 2006, club: 'Toulouse', members };
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2007: 1 }, 2006)).toBe(false);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2006: 1 }, 2006)).toBe(true);
  const fresh = openPlayedLeague(start)!;
  const matrix: [number, number][][] = playedLeagueView(fresh)!.rounds.map(r => r.matches.map(() => [0, 0]));
  expect(replayFrenchTable(fresh, matrix.slice(0, 36), 'Nantes-Toulouse')).toBeNull();
  const ruled = replayFrenchTable(fresh, matrix, 'Nantes-Toulouse')!;
  expect(ruled[0]).toMatchObject({ club: 'Toulouse', points: 40 });
  expect(ruled[19]).toMatchObject({ club: 'Nantes', points: 37 });
  expect(fresh.rounds).toEqual([]);
  let state = fresh;
  for (let played = 0; played < 38; played++) {
    const restored = readPlayedLeague(JSON.parse(JSON.stringify(state)))!;
    const next = playedLeagueView(restored)!.nextOwn!;
    if (played === 19) expect(next).toMatchObject({ rescheduled: true, date: '2007-01-17', sourceRound: 16 });
    if (played === 36) expect(next).toMatchObject({ home: 'Nantes', away: 'Toulouse', date: '2007-05-19', homeGoals: null });
    state = advancePlayedLeague(restored);
  }
  const view = playedLeagueView(scoreless(state))!;
  expect(view.table.every(t => t.points === 38)).toBe(true);
  const cards = view.table.map(t => t.discipline!.points);
  expect(cards).toEqual([...cards].sort((a, b) => a - b));
  expect(readPlayedLeague({ ...state, frenchDisciplineSeal: undefined })).toBeNull();
});

it('starts in July, ignores the abandoned draw and counts each Saint-Étienne replay once', () => {
  const members = frozen[2005].clubs.map(club => ({ club, strength: 61 }));
  const start: PlayedLeagueInput = { ...opening(), year: 2005, club: 'Saint-Étienne', members };
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2006: 1 }, 2005)).toBe(false);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2005: 1 }, 2005)).toBe(true);
  const old = openPlayedLeague({ ...start, frenchCalendar: undefined, frenchDiscipline: undefined })!;
  expect(playedLeagueView(old)!.nextOwn!.date).toBeUndefined();
  let state = openPlayedLeague(start)!;
  const all = playedLeagueView(state)!.rounds.flatMap(r => r.matches);
  expect(all).toHaveLength(380);
  expect(all[0]).toMatchObject({ date: '2005-07-29', home: 'PSG', away: 'Metz' });
  expect(all.at(-1)!.date).toBe('2006-05-13');
  expect(all.filter(g => g.home === 'Saint-Étienne' && g.away === 'Toulouse').map(g => g.date)).toEqual(['2006-02-01']);
  const delayed = [];
  for (let n = 0; n < 38; n++) {
    const restored = readPlayedLeague(JSON.parse(JSON.stringify(state)))!;
    const next = playedLeagueView(restored)!.nextOwn!;
    if (next.rescheduled) delayed.push([n + 1, next.sourceRound, next.date]);
    state = advancePlayedLeague(restored);
  }
  expect(delayed).toEqual([[23, 22, '2006-02-01'], [26, 24, '2006-02-14']]);
  const table = playedLeagueView(scoreless(state))!.table;
  expect(table.every(t => t.points === 38)).toBe(true);
  const cards = table.map(t => t.discipline!.points);
  expect(cards).toEqual([...cards].sort((a, b) => a - b));
  expect(readPlayedLeague({ ...state, frenchDisciplineSeal: undefined })).toBeNull();
});

it('reopens four Lens catch-up games in date order and uses card points only on dated saves', () => {
  const members = lens[2007].clubs.map(club => ({ club, strength: 61 }));
  const start: PlayedLeagueInput = { ...opening(), year: 2007, club: 'Lens', members };
  expect(usesFrenchCalendar({ frenchCalendar2007: 1 }, 2007)).toBe(false);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2008: 1 }, 2007)).toBe(false);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2007: 1 }, 2007)).toBe(true);
  const old = openPlayedLeague({ ...start, frenchCalendar: undefined, frenchDiscipline: undefined })!;
  expect(playedLeagueView(JSON.parse(JSON.stringify(old)))!.nextOwn!.date).toBeUndefined();
  let state = openPlayedLeague(start)!;
  const dates: [number, number, string][] = [];
  for (let played = 0; played < 38; played++) {
    const restored = readPlayedLeague(JSON.parse(JSON.stringify(state)))!;
    const next = playedLeagueView(restored)!.nextOwn!;
    if (next.rescheduled) {
      dates.push([played + 1, next.sourceRound!, next.date!]);
      expect(next.cards).toBeUndefined();
      expect(next.homeGoals).toBeNull();
    }
    state = advancePlayedLeague(restored);
  }
  expect(dates).toEqual([[8, 3, '2007-09-29'], [15, 6, '2007-11-28'], [28, 19, '2008-03-11'], [32, 31, '2008-04-09']]);
  const final = playedLeagueView(state)!;
  expect(final.table.every(t => t.played === 38 && t.discipline && t.discipline.points === t.discipline.yellow + 3 * t.discipline.red)).toBe(true);
  expect(final.relegationPlaces).toBe(3);
  expect(final.hasFrenchPlayoff).toBeFalsy();
  expect(readPlayedLeague({ ...state, frenchDisciplineSeal: undefined })).toBeNull();
  const tie = playedLeagueView(scoreless(state))!;
  const cards = tie.table.map(t => t.discipline!.points);
  expect(cards).toEqual([...cards].sort((a, b) => a - b));
});

it('keeps the two Nice postponements in the correct week and the 2008 card ranking across saves', () => {
  const members = girondins[2008].clubs.map(club => ({ club, strength: 61 }));
  const start: PlayedLeagueInput = { ...opening(), year: 2008, club: 'Nice', members };
  expect(usesFrenchCalendar({ frenchCalendar2008: 1 }, 2008)).toBe(false);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2009: 1 }, 2008)).toBe(false);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2008: 1 }, 2008)).toBe(true);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2008: 1 }, 2009)).toBe(false);
  const plain = openPlayedLeague({ ...start, frenchCalendar: undefined, frenchDiscipline: undefined })!;
  expect(playedLeagueView(JSON.parse(JSON.stringify(plain)))!.nextOwn!.date).toBeUndefined();
  let state = openPlayedLeague(start)!;
  const fixtures = playedLeagueView(state)!.rounds.flatMap(r => r.matches);
  expect(fixtures).toHaveLength(380);
  expect(fixtures.filter(m => m.rescheduled).map(m => m.sourceRound)).toEqual([16, 20, 20, 20, 33]);
  for (let played = 0; played < 38; played++) {
    if (played === 16 || played === 23) {
      state = readPlayedLeague(JSON.parse(JSON.stringify(state)))!;
      const next = playedLeagueView(state)!.nextOwn!;
      expect(next).toMatchObject(played === 16
        ? { home: 'Nice', away: 'Grenoble', date: '2008-12-10', sourceRound: 16 }
        : { home: 'Nancy', away: 'Nice', date: '2009-02-17', sourceRound: 20 });
      expect(next.cards).toBeUndefined();
      expect(next.homeGoals).toBeNull();
    }
    state = advancePlayedLeague(state);
  }
  const final = playedLeagueView(state)!;
  expect(final.table.every(t => t.played === 38 && t.discipline && t.discipline.points === t.discipline.yellow + 3 * t.discipline.red)).toBe(true);
  expect(final.relegationPlaces).toBe(3);
  expect(final.hasFrenchPlayoff).toBeFalsy();
  expect(readPlayedLeague({ ...state, frenchDiscipline: undefined })).toBeNull();
  expect(readPlayedLeague({ ...state, frenchDisciplineSeal: undefined })).toBeNull();
});

it('plays round 11 in December 2009 and saves the actual order of the last five games', () => {
  const members = om[2009].clubs.map(club => ({ club, strength: 61 }));
  const start: PlayedLeagueInput = { ...opening(), year: 2009, club: 'Monaco', members };
  expect(usesFrenchCalendar({ frenchCalendar2009: 1 }, 2009)).toBe(false);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2010: 1 }, 2009)).toBe(false);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2009: 1 }, 2009)).toBe(true);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2009: 1 }, 2010)).toBe(false);
  const plain = openPlayedLeague({ ...start, frenchCalendar: undefined, frenchDiscipline: undefined })!;
  expect(playedLeagueView(JSON.parse(JSON.stringify(plain)))!.nextOwn!.date).toBeUndefined();
  let state = openPlayedLeague(start)!;
  const fixtures = playedLeagueView(state)!.rounds.flatMap(r => r.matches);
  expect(fixtures).toHaveLength(380);
  expect(fixtures.filter(m => m.rescheduled)).toHaveLength(22);
  expect(fixtures.filter(m => m.sourceRound === 11).map(m => m.date)).toEqual([
    '2009-12-10', '2009-12-10', '2009-12-15', ...Array(7).fill('2009-12-16'),
  ]);
  expect(fixtures.find(m => m.home === 'Lyon' && m.away === 'Grenoble')!.date).toBe('2010-03-27');
  for (let i = 0; i < 33; i++) state = advancePlayedLeague(state);
  const expected = [
    ['2010-04-27', 35], ['2010-05-05', 36], ['2010-05-08', 37], ['2010-05-12', 34], ['2010-05-15', 38],
  ];
  for (const [date, sourceRound] of expected) {
    const saved = JSON.stringify(state);
    const view = playedLeagueView(JSON.parse(saved))!;
    expect(view.nextOwn).toMatchObject({ date, sourceRound, homeGoals: null, awayGoals: null });
    expect(view.nextOwn!.cards).toBeUndefined();
    if (sourceRound === 34) {
      expect(view.table.find(t => t.club === 'Monaco')!.played).toBe(36);
      expect(view.table.find(t => t.club === 'Lyon')!.played).toBe(36);
      expect(view.table.filter(t => t.played === 37)).toHaveLength(18);
    }
    state = advancePlayedLeague(JSON.parse(saved));
  }
  const final = playedLeagueView(state)!;
  expect(final.table.every(t => t.played === 38 && t.discipline && t.discipline.points === t.discipline.yellow + 3 * t.discipline.red)).toBe(true);
  expect(final.relegationPlaces).toBe(3);
  expect(final.hasFrenchPlayoff).toBeFalsy();
  expect(final.coppa).toBeUndefined();
});

it('preserves the 2010 fixture dates and round numbers through reload, without opting older careers in', () => {
  const members = lille[2010].clubs.map(club => ({ club, strength: 61 }));
  const start: PlayedLeagueInput = { ...opening(), year: 2010, club: 'Lille', members };
  const plain = openPlayedLeague({ ...start, frenchCalendar: undefined, frenchDiscipline: undefined })!;
  expect(playedLeagueView(JSON.parse(JSON.stringify(plain)))!.nextOwn!.date).toBeUndefined();
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2011: 1 }, 2010)).toBe(false);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2010: 1 }, 2010)).toBe(true);
  expect(usesFrenchCalendar({ historicalLigue1: 1, frenchCalendar2010: 1 }, 2011)).toBe(false);
  const startLedger = openPlayedLeague(start)!;
  const games = playedLeagueView(startLedger)!.rounds.flatMap(r => r.matches);
  expect(games).toHaveLength(380);
  expect(games.filter(g => g.rescheduled)).toHaveLength(11);
  for (const [home, away, date] of [
    ['Bordeaux', 'Toulouse', '2010-08-15'], ['Caen', 'Lyon', '2010-08-15'], ['Lille', 'Lorient', '2010-12-05'],
  ]) expect(games.find(m => m.home === home && m.away === away)?.date).toBe(date);
  let league = startLedger;
  for (let played = 0; played < 19; played++) league = advancePlayedLeague(league);
  const held = JSON.stringify(league);
  const read = playedLeagueView(JSON.parse(held))!;
  expect(read.nextOwn).toMatchObject({ home: 'Lille', away: 'Nancy', sourceRound: 18, date: '2011-01-19', rescheduled: true });
  expect(read.nextOwn!.homeGoals).toBeNull();
  expect(read.table.find(t => t.club === 'Lille')!.played).toBe(19);
  const nextRound = playedLeagueView(advancePlayedLeague(JSON.parse(held)))!;
  expect(nextRound.nextOwn!.sourceRound).toBe(21);
  expect(JSON.stringify(league)).toBe(held);
  const table = playedLeagueView(JSON.parse(JSON.stringify(scoreless(startLedger))))!;
  expect(table.table.every(t => t.points === 38 && !!t.discipline && !t.pointDeductionDate)).toBe(true);
  expect(table.relegationPlaces).toBe(3);
  expect(table.hasFrenchPlayoff).toBeFalsy();
});

it('keeps 2011/12 independent of Ajaccio’s later penalty and of seasons without dates', () => {
  const start: PlayedLeagueInput = { ...opening(), year: 2011, club: 'Evian',
    members: montpellier[2011].clubs.map(club => ({ club, strength: 61 })) };
  const plain = openPlayedLeague({ ...start, frenchCalendar: undefined, frenchDiscipline: undefined })!;
  expect(playedLeagueView(JSON.parse(JSON.stringify(plain)))!.nextOwn!.date).toBeUndefined();
  const dated = openPlayedLeague(start)!;
  const view = playedLeagueView(dated)!;
  expect(view.table.every(t => t.points === 0 && !t.pointDeductionDate)).toBe(true);
  expect(view.rounds.flatMap(r => r.matches).filter(m => m.rescheduled)).toHaveLength(8);
  expect(view.rounds[25].matches.find(m => m.home === 'Evian' || m.away === 'Evian'))
    .toMatchObject({ sourceRound: 23, date: '2012-03-06', rescheduled: true });
  const drawn = scoreless(dated);
  expect(replayFrenchTable(dated, drawn.rounds.map(r => r.scores))!.every(t => t.points === 38)).toBe(true);
  const saved = JSON.stringify(drawn);
  const read = playedLeagueView(JSON.parse(saved))!;
  expect(read.table.every(t => t.points === 38 && !!t.discipline)).toBe(true);
  expect(read.relegationPlaces).toBe(3);
  expect(read.hasFrenchPlayoff).toBeFalsy();
});

it('counts only the two effective Ajaccio points from opening day and leaves undated 2012 saves alone', () => {
  const start: PlayedLeagueInput = { ...opening(), year: 2012, club: 'AC Ajaccio',
    members: ajaccio[2012].clubs.map(club => ({ club, strength: 61 })) };
  const undated = openPlayedLeague({ ...start, frenchCalendar: undefined, frenchDiscipline: undefined })!;
  expect(playedLeagueView(undated)!.table.every(t => t.points === 0 && !t.pointDeductionDate)).toBe(true);
  const dated = openPlayedLeague(start)!;
  const view = playedLeagueView(dated)!;
  expect(view.table.at(-1)).toMatchObject({ club: 'AC Ajaccio', played: 0, points: -2, openingDeduction: 2, pointDeductionDate: '2012-06-21' });
  render(<PlayedLeagueSeason view={view} disabled={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Table' }));
  expect(screen.getByText(/AC Ajaccio started the season on -2 points/)).toBeTruthy();
  const scorelessDraw = scoreless(dated);
  const archive = replayFrenchTable(dated, scorelessDraw.rounds.map(r => r.scores))!;
  expect(archive.at(-1)).toMatchObject({ club: 'AC Ajaccio', place: 20, draws: 38, points: 36 });
  expect(archive.slice(0, -1).every(t => t.points === 38)).toBe(true);
  const saved = JSON.stringify(advancePlayedLeague(dated));
  expect(saved).not.toContain('openingDeduction');
  const row = playedLeagueView(JSON.parse(saved))!.table.find(t => t.club === start.club)!;
  expect(row.played).toBe(1);
  expect(row.points).toBe(row.wins * 3 + row.draws - 2);
  expect(playedLeagueView(JSON.parse(saved))!.table.find(t => t.club === start.club)).toEqual(row);
});

it('keeps the 2013 Nantes ruling out of scoreless careers and other replays', () => {
  const start = openPlayedLeague(opening(70, 2013))!;
  const simulation = scoreless(start);
  const results = simulation.rounds.map(round => round.scores);
  const awarded = replayFrenchTable(start, results, 'Nantes-Bastia')!;
  expect(awarded.find(t => t.club === 'Bastia')).toMatchObject({ wins: 1, draws: 37, points: 40, goalsFor: 0 });
  expect(awarded.find(t => t.club === 'Nantes')).toMatchObject({ losses: 1, draws: 37, points: 37, goalsAgainst: 0 });
  expect(replayFrenchTable(start, [], 'Nantes-Bastia')).toBeNull();
  expect(replayFrenchTable(start, results, 'Bastia-Lyon')).toBeNull();
  expect(replayFrenchTable(start, results)!.every(t => t.points === 38)).toBe(true);
  expect(playedLeagueView(simulation)!.table.every(t => t.points === 38 && t.draws === 38)).toBe(true);
  expect(start.rounds).toEqual([]);
  const later = openPlayedLeague(opening(70, 2014))!;
  expect(replayFrenchTable(later, scoreless(later).rounds.map(r => r.scores), 'Nantes-Bastia')).toBeNull();
});

it.each([2013, 2014, 2015, 2016])('reports only completed %i matches and recomputes the same totals after a reload', year => {
  const empty = openPlayedLeague(opening(70, year))!;
  const first = playedLeagueView(empty)!;
  expect(first.table.every(row => row.discipline?.points === 0)).toBe(true);
  expect(first.rounds.flatMap(r => r.matches).every(m => !m.cards)).toBe(true);
  const league = advancePlayedLeague(empty);
  const view = playedLeagueView(league)!;
  const played = view.rounds[0].matches;
  expect(played.every(m => m.cards)).toBe(true);
  expect(view.rounds.slice(1).flatMap(r => r.matches).every(m => !m.cards)).toBe(true);
  for (const t of view.table) {
    const matches = played.filter(m => m.home === t.club || m.away === t.club);
    const points = matches.reduce((sum, m) => {
      const { yellow, red } = m.cards![m.home === t.club ? 'home' : 'away'];
      return sum + yellow + 3 * red;
    }, 0);
    expect(t.discipline?.points).toBe(points);
    expect(t.discipline?.tiedGroup).toBeUndefined();
  }
  const saved = JSON.stringify(league);
  expect(saved).not.toContain('"cards"');
  expect(playedLeagueView(JSON.parse(saved))).toEqual(view);
  played[0].cards!.home.yellow += 100;
  expect(playedLeagueView(league)!.rounds[0].matches[0].cards).not.toEqual(played[0].cards);
  const external = replayFrenchTable(empty, scoreless(empty).rounds.map(r => r.scores))!;
  expect(external.every(r => !r.discipline && r.place === 1)).toBe(true);
});

it('compares all tied clubs and keeps a game decider for equal card points on a boundary', () => {
  const league = scoreless(openPlayedLeague(opening(1))!);
  const view = playedLeagueView(league)!;
  expect(view.table.map(t => t.discipline!.points)).toEqual(view.table.map(t => t.discipline!.points).sort((a, b) => a - b));
  expect(view.table.slice(0, 3).map(t => t.discipline!.points)).toEqual([65, 65, 80]);
  expect(view.tiebreak?.clubs).toEqual(['Reims', 'Rennes']);
  expect(playedLeagueFinalOrder(league)).toBeNull();
  const resolved = settlePlayedLeagueTiebreak(league, view.tiebreak!.id);
  const read = playedLeagueView(JSON.parse(JSON.stringify(resolved)))!;
  expect(read.table[0].club).toBe(read.tiebreakResults[0].winner);
  expect(read.table[1].place).toBe(2);
});

it('rejects altered disciplinary rules, unsupported seasons and switches on existing editions', () => {
  const ledger = openPlayedLeague(opening())!;
  for (const edit of [{ frenchDisciplineSeal: 'broken' }, { frenchDiscipline: 0 }, { frenchDiscipline: 2 },
    { frenchDiscipline: undefined }, { frenchDisciplineSeal: undefined }, { frenchCalendar: undefined }]) {
    expect(readPlayedLeague({ ...ledger, ...edit })).toBeNull();
  }
  expect(openPlayedLeague({ ...opening(), frenchCalendar: undefined })).toBeNull();
  expect(openPlayedLeague({ ...opening(), year: 2017 })).toBeNull();
  const prior = openPlayedLeague({ ...opening(), frenchDiscipline: undefined })!;
  expect(readPlayedLeague({ ...prior, frenchDiscipline: 1 })).toBeNull();
});
