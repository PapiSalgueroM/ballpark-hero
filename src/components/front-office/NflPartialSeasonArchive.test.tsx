import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import FrontOfficeBoard from '@/components/front-office/FrontOfficeBoard';
import { NflWeekResults } from '@/components/front-office/NflWeekResults';
import { loadNflCareerKit } from '@/components/front-office/nflCareerKitLoad';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { REGULAR_WEEKS, runPlayoffs, simGame, type GmGame, type LeagueState, type PlayoffRound } from '@/lib/frontOffice';
import { nflTell, nflWhere } from '@/lib/frontOfficeGameDay';
import { keyedRng } from '@/lib/keyedRng';
import { archiveNflRegularSeason, readNflRegularSeasonArchive } from '@/lib/nflRegularSeasonArchive';
import legacyRecap from '../../../scripts/data/nflLegacyRecapFixture.json?raw';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn() }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'front-office-save-v1';
type Recap = { rounds: PlayoffRound[]; champion: string };
type Saved = { league: LeagueState; myTeam: string; phase: string; postseason?: Recap };
const raw = () => localStorage.getItem(key)!;
const saved = (): Saved => JSON.parse(raw());
const old = (): Saved => JSON.parse(legacyRecap);
const tuples = (games: GmGame[]) => games.map(({ home, away, homeScore, awayScore }) => [home, away, homeScore, awayScore]);
const lines = (games: GmGame[]) => games.map(({ home, away, homeScore, awayScore }) => [`${home} ${homeScore}`, `${awayScore} ${away}`]);

beforeAll(async () => { await loadNflCareerKit(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

function verifyPlayoffs(recap: Recap) {
  fireEvent.click(screen.getByText('Playoff results', { exact: true }));
  const play = recap.rounds.flatMap(round => {
    const panel = screen.getByRole('region', { name: round.name });
    const rows = within(panel).getAllByRole('listitem').map(row =>
      [row.firstElementChild?.textContent, row.lastElementChild?.textContent]);
    expect(rows).toEqual(lines(round.games));
    return rows;
  });
  expect(play).toHaveLength(13);
}

function completedLegacy() {
  const rng = keyedRng('archived partial NFL recap source');
  const { league, myTeam } = old();
  league.schedule = league.schedule.map((games, index) =>
    games.map(game => nflTell(simGame(game, league.teams, rng), league.teams, league.season, nflWhere(index + 1)).game));
  const { rounds, champion } = runPlayoffs(league.teams, rng);
  const recap = { champion, rounds: rounds.map(round => ({
    name: round.name, games: round.games.map(game => nflTell(game, league.teams, league.season, round.name).game),
  })) };
  league.champions.push({ season: league.season, team: champion });
  return { league, myTeam, recap };
}

it('keeps all 271 accepted earlier scores and the bracket through a refused normal draft and exact retry', () => {
  const earlier = old();
  earlier.phase = 'hub';
  earlier.league.week = 1;
  earlier.league.schedule[0].splice(0, 1);
  localStorage.setItem(key, JSON.stringify(earlier));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('NFL partial regular schedule rollover'));
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  for (let week = 1; week < REGULAR_WEEKS; week++) {
    fireEvent.click(screen.getByRole('button', { name: `Play Week ${week}` }));
    expect(saved().league.week).toBe(week + 1);
  }
  fireEvent.click(screen.getByRole('button', { name: 'Play the final week + playoffs' }));
  const closed = saved();
  expect(closed.phase).toBe('recap');
  expect(closed.league.schedule.map(week => week.length)).toEqual([15, ...Array(16).fill(16)]);
  expect(closed.league.schedule.flat().every(game => game.winner)).toBe(true);
  const season = closed.league.season;

  cleanup();
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  const write = Storage.prototype.setItem;
  const denied: string[] = [];
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, id, value) {
    if (id === key && JSON.parse(value).league.season === season + 1) {
      denied.push(value);
      throw new DOMException('partial season rollover', 'QuotaExceededError');
    }
    write.call(this, id, value);
  });
  let before = raw();
  for (let pick = 0; pick < 12 && !denied.length; pick++) {
    before = raw();
    fireEvent.click(screen.getAllByText(/· age \d+/u)[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm draft' }));
  }
  expect(denied).toHaveLength(1);
  expect(raw()).toBe(before);
  const edition = (JSON.parse(denied[0]) as Saved).league.regularSeasonArchive?.[0];
  expect(edition).toMatchObject({ v: 2, season, weeks: closed.league.schedule.map(tuples), playoffs: { played: expect.any(Array) } });
  expect(edition).not.toHaveProperty('calendar');
  expect(edition!.playoffs!.played).toHaveLength(13);
  refusal.mockRestore();
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(raw()).toBe(denied[0]);

  cleanup();
  const readback = vi.spyOn(Storage.prototype, 'setItem');
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  fireEvent.change(screen.getByRole('combobox', { name: 'Played week' }), { target: { value: '1' } });
  expect(screen.getByText('Some regular-season scores were not recorded.')).toBeVisible();
  const panel = screen.getByRole('region', { name: `${season} · Week 1 league scores` });
  expect([...panel.querySelectorAll('div.grid.max-h-56 > div')].map(row =>
    [row.firstElementChild?.textContent, row.lastElementChild?.textContent])).toEqual(lines(closed.league.schedule[0]));
  expect(screen.queryByRole('group', { name: 'Modeled week window' })).not.toBeInTheDocument();
  expect(screen.getByRole('group', { name: 'Upcoming modeled week window' })).toBeVisible();
  verifyPlayoffs(closed.postseason!);
  expect(raw()).toBe(denied[0]);
  expect(readback.mock.calls.filter(([id]) => id === key)).toHaveLength(0);
  readback.mockRestore();

  cleanup();
  const damaged = JSON.parse(denied[0]) as Saved;
  const partial = damaged.league.regularSeasonArchive![0];
  partial.calendar = createFoRegularCalendar('nfl', season);
  const final = partial.playoffs!.played.at(-1)!.games[0];
  final.awayScore = final.homeScore;
  const damagedBytes = JSON.stringify(damaged);
  localStorage.setItem(key, damagedBytes);
  render(<FrontOfficeBoard />);
  fireEvent.click(screen.getByText('This week'));
  expect(screen.getByRole('region', { name: `${season} · Week 17 league scores` })).toBeVisible();
  expect(screen.queryByRole('group', { name: 'Modeled week window' })).not.toBeInTheDocument();
  expect(screen.queryByText('Playoff results', { exact: true })).not.toBeInTheDocument();
  expect(raw()).toBe(damagedBytes);
}, 30_000);

it('keeps the old fixture positions and rejects a conflicting slate without copying phantom scores', () => {
  const { league, myTeam, recap } = completedLegacy();
  league.regularCalendar = createFoRegularCalendar('nfl', league.season);
  const firstWeekScore = league.schedule[0].slice(1);
  league.schedule[0][0] = { ...league.schedule[0][0], homeScore: 0, awayScore: 0, winner: '' };
  league.schedule[1][0].week = 3;
  league.schedule[2][1] = { ...league.schedule[2][0] };
  league.schedule[3][0].home = 'NOT_A_FRANCHISE';
  const before = JSON.stringify(league);
  const archived = archiveNflRegularSeason(league, recap, myTeam);
  expect(archived?.[0]).toMatchObject({
    v: 2, weeks: [tuples(firstWeekScore), [], [], [], ...league.schedule.slice(4).map(tuples)], playoffs: { played: expect.any(Array) },
  });
  expect(archived?.[0]).not.toHaveProperty('calendar');
  expect(archived?.[0].playoffs?.played).toHaveLength(13);
  expect(JSON.stringify(league)).toBe(before);

  const older = archived![0];
  const damaged = structuredClone(older);
  damaged.weeks[0][1] = [...damaged.weeks[0][0]];
  const next = { ...league, season: league.season + 1, regularSeasonArchive: [damaged] };
  const damagedBytes = JSON.stringify(next);
  expect(readNflRegularSeasonArchive(next)).toEqual([]);
  expect(JSON.stringify(next)).toBe(damagedBytes);
  expect(readNflRegularSeasonArchive({ ...next, regularSeasonArchive: [{ ...older, v: 1 }] })).toEqual([]);
});

it('reopens the authentic bracket when the old save had only unplayed regular fixtures', () => {
  const { league, myTeam, recap } = completedLegacy();
  league.schedule = old().league.schedule;
  const arch = archiveNflRegularSeason(league, recap, myTeam);
  expect(arch?.[0]).toMatchObject({ v: 2, weeks: Array.from({ length: 17 }, () => []) });
  const next = { ...league, season: league.season + 1, week: 1, regularSeasonArchive: arch };
  const before = JSON.stringify(next);
  render(<NflWeekResults league={next} team={myTeam} />);
  expect(screen.getByText('No regular-season scores were recorded.')).toBeVisible();
  expect(screen.queryByRole('combobox', { name: 'Played week' })).not.toBeInTheDocument();
  verifyPlayoffs(recap);
  expect(JSON.stringify(next)).toBe(before);

  expect(archiveNflRegularSeason(old().league)).toBeUndefined();
  const malformed = structuredClone(arch![0]);
  malformed.playoffs!.played[0].id = 'SB';
  expect(readNflRegularSeasonArchive({ ...next, regularSeasonArchive: [malformed] })).toEqual([]);
});
