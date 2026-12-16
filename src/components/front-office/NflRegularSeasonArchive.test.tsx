import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import FrontOfficeBoard from '@/components/front-office/FrontOfficeBoard';
import { loadNflCareerKit } from '@/components/front-office/nflCareerKitLoad';
import { FO_DEPTH } from '@/data/frontOfficeDepth';
import { FO_HISTORY_CAP } from '@/lib/foSeasonClose';
import { initLeague, REGULAR_WEEKS, type GmGame, type LeagueState, type PlayoffRound } from '@/lib/frontOffice';
import { archiveNflRegularSeason, readNflRegularSeasonArchive } from '@/lib/nflRegularSeasonArchive';
import { keyedRng } from '@/lib/keyedRng';
import { createFoRegularCalendar, foRegularRoundWindow } from '@/lib/foRegularCalendar';
import { daysBetween, isoDate } from '@/lib/calDate';
import type { GmBracketSave } from '@/lib/gmBracket';
import legacyRecap from '../../../scripts/data/nflLegacyRecapFixture.json?raw';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn() }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'front-office-save-v1';
const calendar = { v: 1, sport: 'nfl', opening: '2026-09-09', finalDay: '2027-01-10' } as const;
const nextCalendar = { ...calendar, opening: '2027-09-09', finalDay: '2028-01-10' };
const dates = (group: HTMLElement) => [...group.querySelectorAll('time')].map(time => time.dateTime);
const weekWindow = () => screen.getByRole('group', { name: 'Modeled week window' });
const upcomingWindow = () => screen.getByRole('group', { name: 'Upcoming modeled week window' });
const raw = () => localStorage.getItem(key)!;
const read = () => JSON.parse(raw()) as { league: LeagueState; phase: string; postseason?: { rounds: PlayoffRound[]; champion: string }; playoffs?: GmBracketSave };
const storedRecap = JSON.parse(legacyRecap).league as LeagueState;
const cells = (name: RegExp) => {
  const region = screen.getByRole('region', { name });
  return [...region.querySelectorAll('div.grid.max-h-56 > div')].map(row =>
    [row.firstElementChild?.textContent, row.lastElementChild?.textContent]);
};
const scores = (games: GmGame[]) => games.map(game => [`${game.home} ${game.homeScore}`, `${game.awayScore} ${game.away}`]);
const scoreTuples = (league: LeagueState) => league.schedule.map(week => week.map(game => [game.home, game.away, game.homeScore, game.awayScore]));
const playedWeek = (week: number) => fireEvent.change(screen.getByRole('combobox', { name: 'Played week' }), { target: { value: String(week) } });
const recordedInjuries = () => screen.queryByRole('list', { name: 'Recorded injuries' });
const injuryLines = () => within(screen.getByRole('list', { name: 'Recorded injuries' })).getAllByRole('listitem').map(row => row.textContent);
const archiveInjuries = (league: LeagueState) => ({ team: 'SEA', weeks: league.schedule.flat().flatMap(game => game.injuryReport ? [game.injuryReport] : []) });

function expectPlayoffBook(book: GmBracketSave | undefined, recap: ReturnType<typeof read>) {
  expect(book).toMatchObject({ v: 1, format: 'nfl-14', season: recap.league.season, seeds: expect.any(Array) });
  expect(book!.played).toHaveLength(13);
  expect(book!.played.flatMap(tie => tie.games.map(game => ({ home: tie.home, away: tie.away, ...game })))).toEqual(
    recap.postseason!.rounds.flatMap(round => round.games.map(({ home, away, homeScore, awayScore, winner }) => ({ home, away, homeScore, awayScore, winner }))));
}

function expectPlayedRounds(rounds: PlayoffRound[]) {
  fireEvent.click(screen.getByText('Playoff results', { exact: true }));
  for (const round of rounds) {
    const panel = screen.getByRole('region', { name: round.name });
    expect(within(panel).getAllByRole('listitem').map(row =>
      [row.firstElementChild?.textContent, row.lastElementChild?.textContent])).toEqual(scores(round.games));
  }
}

function playToRecap(firstWeek: number, bracket = false) {
  for (let week = firstWeek; week < REGULAR_WEEKS; week++) {
    fireEvent.click(screen.getByRole('button', { name: `Play Week ${week}` }));
    expect(read().league.week).toBe(week + 1);
  }
  if (bracket) {
    fireEvent.click(screen.getByRole('button', { name: 'Play Week 17' }));
    expect(read().playoffs?.played).toEqual([]);
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-press="round"]')!);
    expect(read().playoffs?.played).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: 'Sim the rest of the playoffs' }));
  } else fireEvent.click(screen.getByRole('button', { name: 'Play the final week + playoffs' }));
  const recap = read();
  expect(recap.phase).toBe('recap');
  expect(recap.postseason).toBeDefined();
  return recap;
}

function draftNextPick() {
  fireEvent.click(screen.getAllByText(/· age \d+/u)[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm draft' }));
}

beforeAll(async () => { await loadNflCareerKit(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('maps all 17 complete NFL league slates to continuous modeled week windows', () => {
  const league = initLeague(keyedRng('NFL complete calendar schedule'));
  const book = createFoRegularCalendar('nfl', league.season)!;
  const windows = league.schedule.map((games, index) => {
    const range = foRegularRoundWindow(book, index + 1)!;
    expect(range.index).toBe(index + 1);
    expect(games.every(game => game.week === range.index)).toBe(true);
    expect(games).toHaveLength(16);
    expect(new Set(games.flatMap(game => [game.home, game.away])).size).toBe(32);
    return range;
  });
  expect(windows).toHaveLength(17);
  expect(isoDate(windows[0].start)).toBe(calendar.opening);
  expect(isoDate(windows[16].end)).toBe(calendar.finalDay);
  expect(windows.slice(1).map((range, i) => daysBetween(windows[i].end, range.start))).toEqual(Array(16).fill(1));
  expect(foRegularRoundWindow(book, 18)).toBeUndefined();
});

it('pins the NFL model on franchise admission and advances one accepted week window', async () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('NFL modeled opening week'));
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: /Seattle Seahawks/ }));
  await waitFor(() => expect(raw()).not.toBeNull());
  expect(read().league.regularCalendar).toEqual(calendar);
  expect(dates(upcomingWindow())).toEqual(['2026-09-09', '2026-09-16']);
  const press = document.querySelector<HTMLElement>('[data-gm-press] button');
  if (press) fireEvent.click(press);
  fireEvent.click(screen.getByText('This week'));
  fireEvent.click(screen.getByRole('button', { name: 'Play Week 1' }));
  expect(read().league.week).toBe(2);
  expect(cells(/^Week 1 league scores$/)).toHaveLength(16);
  expect(dates(weekWindow())).toEqual(['2026-09-09', '2026-09-16']);
  expect(dates(upcomingWindow())).toEqual(['2026-09-17', '2026-09-23']);
  const accepted = raw();
  cleanup();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  expect(dates(weekWindow())).toEqual(['2026-09-09', '2026-09-16']);
  expect(raw()).toBe(accepted);
});

it('retains the real Week 1 injuries after Week 2 is saved and reopened', () => {
  const team = 'SEA';
  const league = initLeague(keyedRng('NFL Front Office regular archive audit'), { depth: FO_DEPTH, userTeam: team });
  league.regularCalendar = calendar;
  localStorage.setItem(key, JSON.stringify({ league, myTeam: team, phase: 'hub', trust: 100 }));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('nfl injury history 0'));
  const view = render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  fireEvent.click(screen.getByRole('button', { name: 'Play Week 1' }));
  expect(screen.getByText(/Leonard Williams is out 3 weeks/)).toBeInTheDocument();
  const first = read().league.schedule[0];
  const receipt = first.find(game => game.home === team)?.injuryReport;
  expect(receipt).toEqual({ v: 1, team, season: league.season, week: 1, entries: [
    ['Leonard Williams', 3], ['Rylie Mills', 1], ['Brandon Pili', 3],
  ].map(([name, weeks]) => [league.teams[team].players.find(player => player.name === name)!.id, name, weeks]) });
  expect(first.filter(game => game.injuryReport)).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Play Week 2' }));
  expect(screen.queryByText(/Leonard Williams is out 3 weeks/)).toBeNull();
  const accepted = raw();
  view.unmount();
  let reopened = render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  playedWeek(1);
  expect(cells(/^Week 1 league scores$/)).toEqual(scores(first));
  const diagnoses = [
    'Leonard Williams · 3 weeks out', 'Rylie Mills · 1 week out', 'Brandon Pili · 3 weeks out',
  ];
  expect(injuryLines()).toEqual(diagnoses);
  expect(dates(weekWindow())).toEqual(['2026-09-09', '2026-09-16']);
  expect(raw()).toBe(accepted);
  reopened.unmount();
  for (const fault of ['legacy', 'wrong season', 'wrong week', 'duplicate athlete', 'excess duration', 'wrong calendar date', 'earlier undated save']) {
    const variant = JSON.parse(accepted);
    const game = variant.league.schedule[0].find((row: GmGame) => row.home === team);
    if (fault === 'legacy') delete game.injuryReport;
    else if (fault === 'wrong season') game.injuryReport.season += 1;
    else if (fault === 'wrong week') game.injuryReport.week += 1;
    else if (fault === 'duplicate athlete') game.injuryReport.entries[1][0] = game.injuryReport.entries[0][0];
    else if (fault === 'excess duration') game.injuryReport.entries[0][2] = 5;
    else if (fault === 'wrong calendar date') variant.league.regularCalendar.opening = '2026-09-10';
    else delete variant.league.regularCalendar;
    const changed = JSON.stringify(variant);
    expect(changed).not.toBe(accepted);
    localStorage.setItem(key, changed);
    reopened = render(<FrontOfficeBoard />);
    fireEvent.click(screen.getByText('This week'));
    playedWeek(1);
    if (fault === 'wrong calendar date' || fault === 'earlier undated save') {
      expect(screen.queryByRole('group', { name: 'Upcoming modeled week window' })).toBeNull();
      expect(screen.queryByRole('group', { name: 'Modeled week window' })).toBeNull();
      expect(injuryLines()).toEqual(diagnoses);
    } else {
      expect(dates(weekWindow())).toEqual(['2026-09-09', '2026-09-16']);
      expect(recordedInjuries()).toBeNull();
    }
    expect(cells(/^Week 1 league scores$/)).toEqual(scores(first));
    expect(screen.getByText('SEA rating changes')).toBeVisible();
    expect(raw()).toBe(changed);
    reopened.unmount();
  }
});

it('keeps an admitted earlier partial week without inventing an opponent for a club injury', () => {
  const team = 'SEA';
  const league = initLeague(keyedRng('NFL Front Office regular archive audit'), { depth: FO_DEPTH, userTeam: team });
  league.regularCalendar = calendar;
  league.schedule[0] = league.schedule[0].filter(game => game.home !== team && game.away !== team);
  expect(league.schedule[0]).toHaveLength(15);
  localStorage.setItem(key, JSON.stringify({ league, myTeam: team, phase: 'hub', trust: 100 }));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('nfl injury history 0'));
  render(<FrontOfficeBoard />);
  expect(screen.queryByRole('group', { name: 'Upcoming modeled week window' })).toBeNull();
  fireEvent.click(screen.getByText('This week'));
  fireEvent.click(screen.getByRole('button', { name: 'Play Week 1' }));
  expect(screen.getByText(/Leonard Williams is out 3 weeks/)).toBeInTheDocument();
  expect(read().league.week).toBe(2);
  expect(cells(/^Week 1 league scores$/)).toHaveLength(15);
  expect(screen.queryByRole('group', { name: 'Modeled week window' })).toBeNull();
  expect(screen.queryByRole('group', { name: 'Upcoming modeled week window' })).toBeNull();
  expect(read().league.schedule[0].every(game => game.home !== team && game.away !== team && !game.injuryReport)).toBe(true);
  expect(recordedInjuries()).toBeNull();
});

it('commits a complete saved scoreboard with the draft rollover and reopens it without saving', () => {
  const league = initLeague(keyedRng('NFL Front Office regular archive audit'), { depth: FO_DEPTH, userTeam: 'SEA' });
  league.regularCalendar = calendar;
  localStorage.setItem(key, JSON.stringify({ league, myTeam: 'SEA', phase: 'hub', trust: 100 }));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('NFL archive rollover'));
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  const recap = playToRecap(1);
  const closed = recap.league;
  const expected = scoreTuples(closed);
  expect(expected.flat()).toHaveLength(272);
  expect(closed.schedule.flat().every(game => game.winner)).toBe(true);
  fireEvent.click(screen.getByText('Regular-season results', { exact: true }));
  expect(dates(weekWindow())).toEqual(['2027-01-04', '2027-01-10']);

  cleanup();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  expect(read().phase).toBe('draft');
  expect(read().league.schedule).toEqual(closed.schedule);
  expect(read().postseason).toEqual(recap.postseason);
  const setItem = Storage.prototype.setItem;
  const refused: string[] = [];
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, id, value) {
    if (id === key && JSON.parse(value).league.season === closed.season + 1) {
      refused.push(value);
      throw new DOMException('archive rollover fixture', 'QuotaExceededError');
    }
    setItem.call(this, id, value);
  });
  let previous = raw();
  for (let pick = 0; pick < 12 && !refused.length; pick++) {
    previous = raw();
    draftNextPick();
  }
  expect(refused).toHaveLength(1);
  expect(raw()).toBe(previous);
  expect(read().league.schedule).toEqual(closed.schedule);
  const earlier = JSON.parse(refused[0]).league.regularSeasonArchive;
  expect(earlier).toEqual([{ v: 1, season: closed.season, weeks: expected, calendar, playoffs: expect.any(Object), injuries: archiveInjuries(closed) }]);
  expectPlayoffBook(earlier[0].playoffs, recap);
  write.mockRestore();
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(raw()).toBe(refused[0]);
  expect(read()).toMatchObject({ phase: 'hub', league: { season: closed.season + 1, week: 1, champions: closed.champions, regularCalendar: nextCalendar } });
  expect(read().league.schedule.flat().every(game => game.winner === '' && game.homeScore === 0 && game.awayScore === 0)).toBe(true);
  expect(read().postseason ?? null).toBeNull();

  cleanup();
  render(<FrontOfficeBoard />);
  const bytes = raw();
  const readWrites = vi.spyOn(Storage.prototype, 'setItem');
  fireEvent.click(screen.getByText('This week'));
  const prior = screen.getByRole('region', { name: /2026.*Week 17 league scores/ });
  fireEvent.change(within(prior).getByRole('combobox', { name: 'Played week' }), { target: { value: '1' } });
  expect(cells(/2026.*Week 1 league scores/)).toEqual(scores(closed.schedule[0]));
  expect(dates(weekWindow())).toEqual(['2026-09-09', '2026-09-16']);
  expect(dates(upcomingWindow())).toEqual(['2027-09-09', '2027-09-16']);
  expectPlayedRounds(recap.postseason!.rounds);
  expect(screen.queryByText('SEA rating changes')).not.toBeInTheDocument();
  expect(raw()).toBe(bytes);
  expect(readWrites.mock.calls.filter(([id]) => id === key)).toEqual([]);
  readWrites.mockRestore();

  fireEvent.click(screen.getByRole('button', { name: 'Play Week 1' }));
  const currentBytes = raw();
  const current = read();
  expect(cells(/^Week 1 league scores$/)).toEqual(scores(current.league.schedule[0]));
  expect(dates(weekWindow())).toEqual(['2027-09-09', '2027-09-16']);
  expect(screen.queryByText('Playoff results', { exact: true })).not.toBeInTheDocument();
  expect(current.league.regularSeasonArchive).toEqual(earlier);
  fireEvent.change(screen.getByRole('combobox', { name: 'Season' }), { target: { value: String(closed.season) } });
  expect(cells(/2026.*Week 17 league scores/)).toEqual(scores(closed.schedule[16]));
  expect(raw()).toBe(currentBytes);

  for (const error of ['old edition', 'wrong round', 'tied final', 'changed winner']) {
    const altered = JSON.parse(currentBytes);
    const edition = altered.league.regularSeasonArchive[0];
    const final = edition.playoffs.played.at(-1);
    if (error === 'old edition') delete edition.playoffs;
    if (error === 'wrong round') edition.playoffs.played[0].id = 'SB';
    if (error === 'tied final') final.games[0].awayScore = final.games[0].homeScore;
    if (error === 'changed winner') {
      const { homeScore, awayScore, winner } = final.games[0];
      final.games[0] = { homeScore: awayScore, awayScore: homeScore, winner: winner === final.home ? final.away : final.home };
    }
    const changed = JSON.stringify(altered);
    expect(changed).not.toBe(currentBytes);
    cleanup();
    localStorage.setItem(key, changed);
    render(<FrontOfficeBoard />);
    fireEvent.click(screen.getByText('This week'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Season' }), { target: { value: String(closed.season) } });
    expect(cells(/2026.*Week 17 league scores/)).toEqual(scores(closed.schedule[16]));
    expect(screen.queryByText('Playoff results', { exact: true })).not.toBeInTheDocument();
    expect(raw()).toBe(changed);
  }

  const original = current.league.regularSeasonArchive![0];
  const corrupt = structuredClone(original);
  corrupt.weeks[0][0][2] = corrupt.weeks[0][0][3];
  expect(corrupt).not.toEqual(original);
  const damaged = structuredClone(current);
  damaged.league.regularSeasonArchive = [corrupt];
  expect(readNflRegularSeasonArchive(damaged.league)).toEqual([]);
  const damagedBytes = JSON.stringify(damaged);
  cleanup();
  localStorage.setItem(key, damagedBytes);
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  expect(cells(/^Week 1 league scores$/)).toEqual(scores(current.league.schedule[0]));
  expect(screen.queryByRole('combobox', { name: 'Season' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: /2026.*league scores/ })).not.toBeInTheDocument();
  expect(raw()).toBe(damagedBytes);

  cleanup();
  localStorage.setItem(key, currentBytes);
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  const secondRecap = playToRecap(2, true);
  cleanup();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  for (let pick = 0; pick < 12 && read().phase === 'draft'; pick++) draftNextPick();
  const reopened = read();
  expect(reopened).toMatchObject({ phase: 'hub', league: { season: closed.season + 2, week: 1 } });
  const archive = reopened.league.regularSeasonArchive!;
  expect(archive).toEqual([original, { v: 1, season: closed.season + 1, weeks: scoreTuples(secondRecap.league), calendar: nextCalendar,
    playoffs: expect.any(Object), injuries: archiveInjuries(secondRecap.league) }]);
  expectPlayoffBook(archive[1].playoffs, secondRecap);
  console.log(`NFL scoreboard storage: ${Buffer.byteLength(JSON.stringify(archive[0]))} and ${Buffer.byteLength(JSON.stringify(archive[1]))} UTF-8 bytes for 272 regular and 13 playoff scores each`);
  const withDamagedEarlier = { ...reopened.league, regularSeasonArchive: [corrupt, archive[1]] };
  expect(readNflRegularSeasonArchive(withDamagedEarlier)).toEqual([archive[1]]);
  const oldest = secondRecap.league.season - FO_HISTORY_CAP;
  const filled = Array.from({ length: FO_HISTORY_CAP }, (_, index) => ({ ...original, season: oldest + index }));
  const bounded = archiveNflRegularSeason({ ...secondRecap.league, regularSeasonArchive: filled });
  expect(bounded?.map(row => row.season)).toEqual([...filled.slice(1).map(row => row.season), secondRecap.league.season]);
  const repeated = structuredClone(original);
  repeated.weeks[0][1] = [...repeated.weeks[0][0]];
  expect(readNflRegularSeasonArchive({ ...reopened.league, regularSeasonArchive: [repeated, archive[1]] })).toEqual([archive[1]]);

  cleanup();
  const bothSeasons = raw();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  expect(cells(/2027.*Week 17 league scores/)).toEqual(scores(secondRecap.league.schedule[16]));
  expectPlayedRounds(secondRecap.postseason!.rounds);
  fireEvent.change(screen.getByRole('combobox', { name: 'Season' }), { target: { value: String(closed.season) } });
  expect(cells(/2026.*Week 17 league scores/)).toEqual(scores(closed.schedule[16]));
  expect(raw()).toBe(bothSeasons);
}, 45_000);

it('leaves a genuine older recap with only fixtures readable without inventing scores for it', () => {
  expect(storedRecap.schedule.flat().every(game => game.winner === '')).toBe(true);
  localStorage.setItem(key, legacyRecap);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('NFL older offseason'));
  render(<FrontOfficeBoard />);
  expect(read().phase).toBe('draft');
  for (let pick = 0; pick < 12 && read().phase === 'draft'; pick++) draftNextPick();
  expect(read()).toMatchObject({ phase: 'hub', league: { season: storedRecap.season + 1, week: 1, regularCalendar: nextCalendar } });
  expect(read().league).not.toHaveProperty('regularSeasonArchive');
});

it('preserves the real two-tight-end result in its settled week after winter', () => {
  const team = 'SEA';
  const league = initLeague(keyedRng('NFL Front Office regular archive audit'), { depth: FO_DEPTH, userTeam: team });
  league.regularCalendar = calendar;
  localStorage.setItem(key, JSON.stringify({ league, myTeam: team, phase: 'hub', trust: 100 }));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('nfl injury history 0'));
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  fireEvent.change(screen.getByRole('combobox', { name: /Offensive personnel this week/ }), { target: { value: 'two-te' } });
  const selected = read().league.schedule[0].find(game => game.home === team || game.away === team);
  expect(selected?.personnel).toEqual({ team });
  fireEvent.click(screen.getByRole('button', { name: 'Play Week 1' }));
  const first = read().league.schedule[0].find(game => game.home === team || game.away === team);
  expect(first?.personnel).toEqual({ team, result: 'used' });
  const direct = screen.getByRole('region', { name: /^Week 1 league scores$/ });
  expect(within(direct).getByText('Your club played with two tight ends.')).toBeVisible();
  const played = raw();
  cleanup();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  expect(screen.getByText('Your club played with two tight ends.')).toBeVisible();
  expect(raw()).toBe(played);

  const injured = read();
  const tightEnds = injured.league.teams[team].players.filter(player => player.pos === 'TE');
  expect(tightEnds.length).toBeGreaterThan(1);
  for (const player of tightEnds.slice(1)) player.out = 4;
  cleanup();
  localStorage.setItem(key, JSON.stringify(injured));
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  fireEvent.change(screen.getByRole('combobox', { name: /Offensive personnel this week/ }), { target: { value: 'two-te' } });
  fireEvent.click(screen.getByRole('button', { name: 'Play Week 2' }));
  const second = read().league.schedule[1].find(game => game.home === team || game.away === team);
  expect(second?.personnel).toEqual({ team, result: 'unavailable' });
  const fallback = 'Your club used the usual lineup because the two-tight-end group was short at kickoff.';
  expect(screen.getByText(fallback)).toBeVisible();
  const recap = playToRecap(3);
  expect(recap.league.schedule[0].find(game => game.home === team || game.away === team)).toEqual(first);
  cleanup();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  const put = Storage.prototype.setItem;
  const refused: string[] = [], accepted: string[] = [];
  const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key && JSON.parse(value).league.season === league.season + 1) {
      if (!refused.length) {
        refused.push(value);
        throw new DOMException('personnel rollover control', 'QuotaExceededError');
      }
      put.call(this, name, value);
      accepted.push(value);
    } else put.call(this, name, value);
  });
  let before = raw();
  for (let pick = 0; pick < 12 && !refused.length; pick++) {
    before = raw();
    draftNextPick();
  }
  expect(refused).toHaveLength(1);
  expect(raw()).toBe(before);
  const archive = JSON.parse(refused[0]).league.regularSeasonArchive[0];
  expect(archive.personnel).toEqual({ team, games: [[1, first?.home, first?.away, 'used'], [2, second?.home, second?.away, 'unavailable']] });
  expect(archive.injuries).toEqual(archiveInjuries(recap.league));
  expect(archive.injuries.weeks[0]).toEqual(first?.injuryReport);
  expect(archive.calendar).toEqual(calendar);
  expect(archive.weeks).toEqual(scoreTuples(recap.league));
  expectPlayoffBook(archive.playoffs, recap);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(accepted).toEqual(refused);
  expect(raw()).toBe(refused[0]);
  writes.mockRestore();
  expect(read().league.season).toBe(league.season + 1);
  const rolled = raw();
  cleanup();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  fireEvent.change(screen.getByRole('combobox', { name: 'Played week' }), { target: { value: '1' } });
  const historical = screen.getByRole('region', { name: /2026.*Week 1 league scores/ });
  expect(cells(/2026.*Week 1 league scores/)).toEqual(scores(recap.league.schedule[0]));
  expect(raw()).toBe(rolled);
  expect(within(historical).getByText('Your club played with two tight ends.')).toBeVisible();
  const firstInjuries = ['Leonard Williams · 3 weeks out', 'Rylie Mills · 1 week out', 'Brandon Pili · 3 weeks out'];
  expect(injuryLines()).toEqual(firstInjuries);
  expect(dates(weekWindow())).toEqual(['2026-09-09', '2026-09-16']);
  const choose = (week: number) => fireEvent.change(screen.getByRole('combobox', { name: 'Played week' }), { target: { value: String(week) } });
  choose(2);
  expect(screen.getByText(fallback)).toBeVisible();
  choose(3);
  expect(screen.queryByText(/tight.ends.*kickoff|played with two tight ends/)).toBeNull();
  expect(raw()).toBe(rolled);

  for (const fault of ['earlier edition', 'wrong owner', 'wrong fixture', 'bad disposition', 'duplicate week', 'different current club',
    'older injury archive', 'bad injury version', 'duplicate injury week', 'older undated edition', 'wrong calendar close']) {
    const altered = JSON.parse(rolled);
    const edition = altered.league.regularSeasonArchive[0];
    const [firstRow] = edition.personnel.games;
    if (fault === 'earlier edition') delete edition.personnel;
    if (fault === 'wrong owner') edition.personnel.team = Object.keys(league.teams).find(club => ![first?.home, first?.away, second?.home, second?.away].includes(club));
    if (fault === 'wrong fixture') {
      const other = Object.keys(league.teams).find(club => club !== first?.home && club !== first?.away);
      firstRow[first?.home === team ? 2 : 1] = other;
    }
    if (fault === 'bad disposition') firstRow[3] = 'planned';
    if (fault === 'duplicate week') edition.personnel.games.push(firstRow);
    if (fault === 'different current club') altered.myTeam = 'DEN';
    if (fault === 'older injury archive') delete edition.injuries;
    if (fault === 'bad injury version') edition.injuries.weeks[0].v = 2;
    if (fault === 'duplicate injury week') edition.injuries.weeks.push(edition.injuries.weeks[0]);
    if (fault === 'older undated edition') delete edition.calendar;
    if (fault === 'wrong calendar close') edition.calendar.finalDay = '2027-01-09';
    const held = JSON.stringify(altered, null, 2);
    expect(held).not.toBe(rolled);
    cleanup();
    localStorage.setItem(key, held);
    render(<FrontOfficeBoard />);
    fireEvent.click(screen.getByText('This week'));
    choose(1);
    expect(cells(/2026.*Week 1 league scores/)).toEqual(scores(recap.league.schedule[0]));
    expect(screen.getByText('Playoff results', { exact: true })).toBeVisible();
    if (fault === 'older undated edition' || fault === 'wrong calendar close') expect(screen.queryByRole('group', { name: 'Modeled week window' })).toBeNull();
    else expect(dates(weekWindow())).toEqual(['2026-09-09', '2026-09-16']);
    if (fault === 'different current club') expect(screen.getByText('SEA played with two tight ends.')).toBeVisible();
    else if (fault.includes('injur') || fault === 'older undated edition' || fault === 'wrong calendar close') {
      expect(screen.getByText('Your club played with two tight ends.')).toBeVisible();
    }
    else expect(screen.queryByText('Your club played with two tight ends.')).toBeNull();
    if (fault.includes('injur')) expect(recordedInjuries()).toBeNull();
    else expect(injuryLines()).toEqual(firstInjuries);
    if (fault === 'different current club') expect(screen.getByText('SEA injuries', { exact: true })).toBeVisible();
    choose(2);
    if (fault === 'earlier edition' || fault === 'wrong owner') expect(screen.queryByText(fallback)).toBeNull();
    else if (fault === 'different current club') expect(screen.getByText('SEA used the usual lineup because the two-tight-end group was short at kickoff.')).toBeVisible();
    else expect(screen.getByText(fallback)).toBeVisible();
    expect(raw()).toBe(held);
  }
}, 30_000);
