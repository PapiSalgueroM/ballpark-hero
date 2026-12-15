import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MlbFrontOfficeBoard from '@/components/mlb-front-office/MlbFrontOfficeBoard';
import { FO_HISTORY_CAP } from '@/lib/foSeasonClose';
import type { FoRoundResult } from '@/lib/foRoundHistory';
import { keyedRng } from '@/lib/keyedRng';
import { archiveMlbFoRounds } from '@/lib/mlbFoRoundArchive';
import * as matchArchive from '@/lib/simulationMatchArchive';
import {
  initMlbLeague, mlbBookSeason, mlbLeagueSeeds, mlbRotationChoices, mlbStrength, mlbStrengthUnits, MLB_ROUNDS, setMlbRotationPlan, simMlbRound,
  runMlbPlayoffs, setMlbOctoberRotation, readMlbOctoberReceipt,
  type MlbGmPlayer, type MlbLeague,
} from '@/lib/mlbFrontOffice';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'mlb-front-office-save-v1';
const team = 'NYY';
const plan = (league: MlbLeague) => setMlbRotationPlan(league, team, true);
const pitching = () => screen.getByRole('combobox', { name: /Pitching plan for Round/ });
const openRound = () => fireEvent.click(screen.getByRole('button', { name: /^🏟️/ }));
const read = () => JSON.parse(localStorage.getItem(key)!);

function controlledRoster(abbr: string, ratings: number[]) {
  const positions = ['C', 'SS', '1B', '2B', 'OF', 'OF', 'OF', 'DH', ...ratings.map(() => 'SP'), 'RP', 'RP'];
  const players: MlbGmPlayer[] = positions.map((pos, index) => {
    const ovr = pos === 'SP' ? ratings[index - 8] : 83;
    return { id: abbr + index, name: abbr + ' fixture ' + index, pos, age: 29, ovr, pot: ovr, salary: 2, years: 2, out: 0 };
  });
  return { abbr, wins: 0, losses: 0, picks: [], depth: 26, players };
}

function smallLeague(ratings: number[]): MlbLeague {
  return { season: 2030, round: 1, cap: 244, teams: { NYY: controlledRoster(team, ratings),
    BOS: controlledRoster('BOS', [88, 88, 88, 88, 88]) },
  champions: [], freeAgents: [], schedule: [[...Array(6).fill('NYY-BOS')]] };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

it('reopens the six actual baseball outcomes and preserves a legacy or damaged optional receipt', () => {
  const league = initMlbLeague(keyedRng('MLB accepted outcome roster'));
  league.inSeasonRatings = true;
  league.schedule = mlbBookSeason(league, keyedRng('MLB accepted outcome schedule'));
  localStorage.setItem(key, JSON.stringify({ league, myTeam: 'BOS', phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0 }));
  let view = render(<MlbFrontOfficeBoard />);
  openRound();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('MLB outcome receipt 5'));
  fireEvent.click(screen.getByRole('button', { name: /Play Round 1/ }));
  const gameOutcomes = [
    { fixtureIndex: 3, home: 'COL', away: 'BOS', winner: 'BOS' },
    { fixtureIndex: 22, home: 'BOS', away: 'ATL', winner: 'ATL' },
    { fixtureIndex: 44, home: 'BOS', away: 'MIA', winner: 'MIA' },
    { fixtureIndex: 55, home: 'MIL', away: 'BOS', winner: 'MIL' },
    { fixtureIndex: 73, home: 'LAA', away: 'BOS', winner: 'BOS' },
    { fixtureIndex: 75, home: 'BOS', away: 'LAD', winner: 'LAD' },
  ];
  expect(read().roundHistory.rounds[0]).toMatchObject({ round: 1, wins: 2, losses: 4, gameOutcomes });
  expect(read().lastRound.gameOutcomes).toEqual(gameOutcomes);
  const results = () => within(screen.getByRole('region', { name: 'Round results' }));
  const games = () => within(results().getByRole('list', { name: 'Game outcomes' }));
  expect(games().getAllByRole('listitem')).toHaveLength(6);
  expect(games().getByText(/Atlanta Braves/).closest('li')).toHaveTextContent('Loss');
  expect(games().getByText(/Los Angeles Angels/).closest('li')).toHaveTextContent('Win');

  fireEvent.click(screen.getByRole('button', { name: /Play Round 2/ }));
  const saved = localStorage.getItem(key)!;
  view.unmount();
  view = render(<MlbFrontOfficeBoard />);
  openRound();
  const earlier = () => fireEvent.change(results().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
  earlier();
  expect(games().getByText(/Atlanta Braves/).closest('li')).toHaveTextContent('Loss');
  expect(localStorage.getItem(key)).toBe(saved);
  view.unmount();

  for (const change of ['legacy', 'winner', 'overtime']) {
    const earlierSave = JSON.parse(saved);
    const row = earlierSave.roundHistory.rounds[0];
    if (change === 'legacy') delete row.gameOutcomes;
    else if (change === 'winner') row.gameOutcomes[0].winner = 'ATL';
    else row.gameOutcomes[0].overtime = true;
    const raw = JSON.stringify(earlierSave);
    localStorage.setItem(key, raw);
    view = render(<MlbFrontOfficeBoard />);
    openRound();
    earlier();
    expect(results().queryByRole('list', { name: 'Game outcomes' })).toBeNull();
    expect(results().getByText('Won 2 · Lost 4')).toBeVisible();
    expect(localStorage.getItem(key)).toBe(raw);
    view.unmount();
  }
});

it('retains Boston’s accepted IL diagnoses after the next round and ignores an unreadable diagnosis receipt', () => {
  const league = initMlbLeague(keyedRng('MLB accepted outcome roster'));
  league.inSeasonRatings = true;
  league.schedule = mlbBookSeason(league, keyedRng('MLB accepted outcome schedule'));
  const run = (recordInjuries?: true) => {
    const world = structuredClone(league);
    const rng = keyedRng('fo injury review 0');
    let draws = 0;
    const { injuryReport, ...result } = simMlbRound(world, 'BOS', () => { draws++; return rng(); }, {
      recordGameOutcomes: true, recordInjuries, injuryRounds: (_club, _player, rounds) => Math.max(1, rounds - 1),
    });
    return { injuryReport, result, world, draws };
  };
  const { injuryReport, ...withReport } = run(true);
  expect({ ...withReport, injuryReport: undefined }).toEqual(run());
  expect(injuryReport?.entries.map(([, name, rounds]) => [name, rounds])).toEqual([['Connor Wong', 2], ['Sonny Gray', 1]]);

  localStorage.setItem(key, JSON.stringify({ league, myTeam: 'BOS', phase: 'hub', trust: 100 }));
  let view = render(<MlbFrontOfficeBoard />);
  openRound();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('fo injury review 0'));
  fireEvent.click(screen.getByRole('button', { name: 'Play Round 1' }));
  expect(read().lastRound.notes).toContain('🚑 Connor Wong hits the IL for 3 rounds.');
  const first = read().lastRound as FoRoundResult;
  expect(first.injuryReport).toEqual({ v: 1, entries: ['Connor Wong', 'Sonny Gray'].map((name, i) =>
    [league.teams.BOS.players.find(player => player.name === name)!.id, name, i === 0 ? 3 : 2]) });
  fireEvent.click(screen.getByRole('button', { name: 'Play Round 2' }));
  const result = () => within(screen.getByRole('region', { name: 'Round results' }));
  const injuries = () => within(result().getByRole('list', { name: 'Recorded injuries' }));
  const viewEarlier = () => fireEvent.change(result().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
  const saved = localStorage.getItem(key)!;
  expect(read().roundHistory.rounds[0].injuryReport).toEqual(first.injuryReport);
  view.unmount();
  view = render(<MlbFrontOfficeBoard />);
  openRound();
  viewEarlier();
  expect(injuries().getByText('Connor Wong · 3 rounds out')).toBeVisible();
  expect(injuries().getByText('Sonny Gray · 2 rounds out')).toBeVisible();
  expect(localStorage.getItem(key)).toBe(saved);
  view.unmount();
  for (const change of ['absent', 'too long', 'duplicate']) {
    const variant = JSON.parse(saved);
    const row = variant.roundHistory.rounds[0];
    if (change === 'absent') delete row.injuryReport;
    else if (change === 'too long') row.injuryReport.entries[0][2] = 5;
    else row.injuryReport.entries[1][0] = row.injuryReport.entries[0][0];
    const raw = JSON.stringify(variant);
    expect(raw).not.toBe(saved);
    localStorage.setItem(key, raw);
    view = render(<MlbFrontOfficeBoard />);
    openRound();
    viewEarlier();
    expect(result().queryByRole('list', { name: 'Recorded injuries' })).toBeNull();
    expect(within(result().getByRole('list', { name: 'Game outcomes' })).getAllByRole('listitem')).toHaveLength(6);
    expect(localStorage.getItem(key)).toBe(raw);
    view.unmount();
  }
});

it('keeps Boston’s accepted baseball outcomes through the winter and reopens the original Atlanta and Angels results', () => {
  const league = initMlbLeague(keyedRng('MLB accepted outcome roster'));
  const worldId = 'a'.repeat(32);
  const reportRead = vi.spyOn(matchArchive, 'readCompletedMatchOutcomes');
  const atlantaReport = () => reportRead.mock.results.at(-1)?.value?.find(game => game.away === 'ATL');
  league.inSeasonRatings = true;
  league.schedule = mlbBookSeason(league, keyedRng('MLB accepted outcome schedule'));
  localStorage.setItem(key, JSON.stringify({ worldId, league, myTeam: 'BOS', phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0, trust: 100 }));
  render(<MlbFrontOfficeBoard />);
  openRound();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('MLB outcome receipt 5'));
  fireEvent.click(screen.getByRole('button', { name: 'Play Round 1' }));
  const acceptedReport = atlantaReport();
  expect(acceptedReport).toEqual({
    kind: 'MatchOutcome', version: 1, stage: 'regular', round: 1,
    id: `mlb-front-office:${worldId}:2026:1:22`, home: 'BOS', away: 'ATL', winner: 'ATL',
    edition: { sport: 'baseball', competition: 'mlb-front-office', startYear: 2026, worldId },
  });
  for (let round = 2; round < MLB_ROUNDS; round++) fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
  fireEvent.click(screen.getByRole('button', { name: 'Final stretch + October' }));
  const recap = read();
  expect(recap.phase).toBe('recap');
  expect(recap.postseason.series).toHaveLength(11);
  expect(recap.postseason.series[10]).toEqual({ name: 'World Series', home: 'CLE', away: 'MIL', homeWins: 3, awayWins: 4, winner: 'MIL' });
  expect(recap.roundHistory.rounds).toHaveLength(MLB_ROUNDS);
  expect(recap.roundHistory.rounds.flatMap((round: FoRoundResult) => round.gameOutcomes ?? [])).toHaveLength(162);
  expect(recap.roundHistory.rounds[0]).toMatchObject({ round: 1, wins: 2, losses: 4,
    gameOutcomes: expect.arrayContaining([{ fixtureIndex: 22, home: 'BOS', away: 'ATL', winner: 'ATL' },
      { fixtureIndex: 73, home: 'LAA', away: 'BOS', winner: 'BOS' }]) });
  expect(archiveMlbFoRounds(recap.league, 'BOS', null, null)).toBeUndefined();
  const earlierTally = { team: 'BOS', season: league.season, round: 1, wins: 2, losses: 4 };
  expect(archiveMlbFoRounds(recap.league, 'BOS', null, earlierTally)).toEqual([
    { v: 1, season: league.season, team: 'BOS', rounds: [{ round: 1, wins: 2, losses: 4 }] },
  ]);

  cleanup();
  render(<MlbFrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  expect(read().roundHistory).toEqual(recap.roundHistory);
  expect(read().postseason).toEqual(recap.postseason);
  const put = Storage.prototype.setItem;
  const refused: string[] = [];
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, id, value) {
    if (id === key && JSON.parse(value).league.season === league.season + 1) {
      refused.push(value);
      throw new DOMException('MLB historical rounds fixture', 'QuotaExceededError');
    }
    put.call(this, id, value);
  });
  let before = localStorage.getItem(key);
  for (let pick = 0; pick < 12 && !refused.length; pick++) {
    before = localStorage.getItem(key);
    fireEvent.click(screen.getAllByRole('button', { name: /· age \d+/ })[0]);
  }
  expect(refused).toHaveLength(1);
  expect(localStorage.getItem(key)).toBe(before);
  expect(read().roundHistory).toEqual(recap.roundHistory);
  const edition = JSON.parse(refused[0]).league.roundArchive?.[0];
  expect(edition).toEqual({ v: 1, season: league.season, team: 'BOS', rounds: recap.roundHistory.rounds.map((row: FoRoundResult) => ({
    round: row.round, wins: row.wins, losses: row.losses,
    booked: row.gameOutcomes!.map(({ fixtureIndex, home, away }) => [fixtureIndex, home, away]),
    winners: row.gameOutcomes!.map(({ winner }) => winner),
    ...(row.injuryReport ? { injuryReport: row.injuryReport } : {}),
  })), postseason: { champion: recap.postseason.champion, series: recap.postseason.series } });
  const { postseason: _postseason, ...regular } = edition;
  const older = Array.from({ length: FO_HISTORY_CAP }, (_, i) => ({ ...regular, season: league.season - FO_HISTORY_CAP + i }));
  const bounded = archiveMlbFoRounds({ ...recap.league, roundArchive: older }, 'BOS', recap.roundHistory, recap.lastRound, recap.postseason);
  expect(bounded).toEqual([...older.slice(1), edition]);
  console.log(`MLB season archive: ${Buffer.byteLength(JSON.stringify(edition))} UTF-8 bytes for 162 own-club outcomes and 11 playoff series`);
  write.mockRestore();
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(localStorage.getItem(key)).toBe(refused[0]);
  expect(read()).toMatchObject({ phase: 'hub', league: { season: league.season + 1, round: 1, champions: recap.league.champions } });
  expect(read().roundHistory).toBeUndefined();
  expect(read().lastRound).toBeUndefined();
  expect(read().league.schedule).not.toEqual(recap.league.schedule);

  const results = () => within(screen.getByRole('region', { name: 'Round results' }));
  const earlier = () => fireEvent.change(results().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
  cleanup();
  render(<MlbFrontOfficeBoard />);
  openRound();
  earlier();
  expect(results().getByRole('heading', { name: /2026.*Round 1 results/ })).toBeVisible();
  expect(results().getByText(/Atlanta Braves/).closest('li')).toHaveTextContent('Loss');
  expect(results().getByText(/Los Angeles Angels/).closest('li')).toHaveTextContent('Win');
  expect(atlantaReport()).toEqual(acceptedReport);
  const earlierInjury = (recap.roundHistory.rounds as FoRoundResult[]).find(row => row.injuryReport)!;
  expect(earlierInjury).toBeDefined();
  const [, name, recovery] = earlierInjury.injuryReport!.entries[0];
  fireEvent.change(results().getByRole('combobox', { name: 'Played round' }), { target: { value: String(earlierInjury.round) } });
  expect(within(results().getByRole('list', { name: 'Recorded injuries' })).getByText(`${name} · ${recovery} ${recovery === 1 ? 'round' : 'rounds'} out`)).toBeVisible();
  fireEvent.click(results().getByText('Playoff series'));
  const playoffs = results().getByRole('list', { name: 'Playoff series' });
  expect(within(playoffs).getAllByRole('listitem')).toHaveLength(11);
  expect(within(playoffs).getByText('World Series').closest('li')).toHaveTextContent('Cleveland Guardians 3 · Milwaukee Brewers 4');
  expect(localStorage.getItem(key)).toBe(refused[0]);

  fireEvent.click(screen.getByRole('button', { name: 'Play Round 1' }));
  const current = localStorage.getItem(key)!;
  expect(results().getByRole('heading', { name: 'Round 1 results' })).toBeVisible();
  expect(read().league.roundArchive[0]).toEqual(edition);
  fireEvent.change(results().getByRole('combobox', { name: 'Season' }), { target: { value: String(league.season) } });
  earlier();
  expect(results().getByText(/Los Angeles Angels/).closest('li')).toHaveTextContent('Win');
  expect(atlantaReport()).toEqual(acceptedReport);
  expect(localStorage.getItem(key)).toBe(current);

  for (const change of ['legacy', 'winner', 'overtime', 'old postseason', 'broken progression', 'bad series wins']) {
    const altered = JSON.parse(current);
    const round = altered.league.roundArchive[0].rounds[0];
    if (change === 'legacy') { delete round.booked; delete round.winners; }
    else if (change === 'winner') round.winners[0] = 'ATL';
    else if (change === 'overtime') round.winners[0] = ['BOS', true];
    else {
      const edition = altered.league.roundArchive[0];
      if (change === 'old postseason') delete edition.postseason;
      else if (change === 'broken progression') edition.postseason.series[2].away = 'BOS';
      else edition.postseason.series[0].homeWins = '2';
    }
    const bytes = JSON.stringify(altered);
    expect(bytes).not.toBe(current);
    cleanup();
    localStorage.setItem(key, bytes);
    render(<MlbFrontOfficeBoard />);
    openRound();
    fireEvent.change(results().getByRole('combobox', { name: 'Season' }), { target: { value: String(league.season) } });
    earlier();
    expect(results().getByText('Won 2 · Lost 4')).toBeVisible();
    if (['legacy', 'winner', 'overtime'].includes(change)) {
      expect(results().queryByRole('list', { name: 'Game outcomes' })).toBeNull();
      expect(results().getByText('Playoff series')).toBeVisible();
    } else {
      expect(results().getByRole('list', { name: 'Game outcomes' })).toBeVisible();
      expect(results().queryByText('Playoff series')).toBeNull();
    }
    expect(localStorage.getItem(key)).toBe(bytes);
  }
}, 30_000);

describe('MLB rotation workload', () => {
  it.each([
    ['deep', [92, 92, 92, 91, 91], 0.132, 45],
    ['top heavy', [92, 92, 92, 68, 65], 3.366, 370],
  ] as const)('measures the strength cost and injury reduction with a %s rotation', (_label, ratings, cost, winThreshold) => {
    const start = smallLeague([...ratings]);
    const choice = mlbRotationChoices(start, team)!;
    expect(choice.usual - choice.protected).toBeCloseTo(cost, 6);
    const baselineOut = { rotation: 0, wins: 0 }, protectedOut = { rotation: 0, wins: 0 };
    let availableRounds = 0, availableWins = 0, protectedAvailableWins = 0;
    const hasGroup = (league: MlbLeague, rotationSize: number) => {
      const units = mlbStrengthUnits(league.teams[team], rotationSize);
      return units.bats.length === 8 && units.rot.length === rotationSize && units.pen.length === 2;
    };
    for (let i = 0; i < 1600; i++) {
      const usual = structuredClone(start), protectedRound = plan(structuredClone(start));
      const run = (league: MlbLeague) => {
        const rng = keyedRng('paired workload:' + i);
        let draws = 0;
        const report = simMlbRound(league, team, () => { draws += 1; return rng(); });
        return { report, draws };
      };
      const a = run(usual), b = run(protectedRound);
      expect(b.draws).toBe(a.draws);
      expect(a.report.myWins + a.report.myLosses).toBe(6);
      expect(b.report.myWins + b.report.myLosses).toBe(6);
      expect(protectedRound.rotationPlan).toBeUndefined();
      const mine = (lg: MlbLeague) => lg.teams[team].players.filter(p => p.pos === 'SP' && p.out > 0).length;
      baselineOut.rotation += mine(usual);
      protectedOut.rotation += mine(protectedRound);
      baselineOut.wins += a.report.myWins;
      protectedOut.wins += b.report.myWins;
      if (hasGroup(usual, 3) && hasGroup(protectedRound, 5)) {
        availableRounds++;
        availableWins += a.report.myWins;
        protectedAvailableWins += b.report.myWins;
      }
      expect(b.report.rotation).toEqual({ available: 5 - mine(protectedRound) });
      expect(protectedRound.teams.BOS.players).toEqual(usual.teams.BOS.players);
      expect(protectedRound.teams[team].players.filter(p => p.pos !== 'SP')).toEqual(usual.teams[team].players.filter(p => p.pos !== 'SP'));
    }
    expect(baselineOut.rotation).toBeGreaterThan(170);
    expect(protectedOut.rotation / baselineOut.rotation).toBeLessThan(0.72);
    if (cost < 1) {
      expect(availableRounds).toBeGreaterThan(900);
      expect(Math.abs(availableWins - protectedAvailableWins)).toBeLessThan(winThreshold);
    } else expect(baselineOut.wins - protectedOut.wins).toBeGreaterThan(winThreshold);
  });

  it('uses a replacement slot if a late-season protection plan loses its fifth starter on match day', () => {
    const start = smallLeague([92, 92, 92, 81, 80]);
    start.round = MLB_ROUNDS;
    start.schedule![MLB_ROUNDS - 1] = Array(6).fill('NYY-BOS');
    const planned = plan(start);
    let found = false;
    for (let i = 0; i < 400 && !found; i++) {
      const injurySeed = keyedRng('September vacant slot:' + i)();
      const probe = structuredClone(planned);
      simMlbRound(probe, team, () => injurySeed);
      const home = mlbStrengthUnits(probe.teams[team], 5), away = mlbStrengthUnits(probe.teams.BOS);
      if (home.rot.length !== 4 || home.bats.length !== 8 || home.pen.length !== 2
        || away.bats.length !== 8 || away.rot.length !== 3 || away.pen.length !== 2) continue;
      const existing = home.rot.reduce((sum, player) => sum + player.ovr, 0);
      const winChance = (rating: number) => 1 / (1 + 10 ** (-(rating - 88) * 0.33 / 25));
      const separatingDraw = (winChance(existing / 4) + winChance((existing + 62) / 5)) / 2;
      let draws = 0;
      const outcome = simMlbRound(structuredClone(planned), team, () => ++draws === 1 ? injurySeed : separatingDraw);
      expect(outcome).toMatchObject({ rotation: { available: 4 }, myWins: 0, myLosses: 6 });
      expect(draws).toBe(7);
      found = true;
    }
    expect(found).toBe(true);
  });

  it('uses the usual plan if the saved choice no longer has five healthy starters', () => {
    const signed = plan(smallLeague([92, 92, 92, 80, 80]));
    signed.teams[team].players.at(-3)!.out = 3;
    const usual = setMlbRotationPlan(structuredClone(signed), team, false);
    expect(mlbRotationChoices(signed, team)).toBeNull();
    const a = simMlbRound(usual, team, keyedRng('unsupported rotation'));
    const b = simMlbRound(signed, team, keyedRng('unsupported rotation'));
    expect(b).toEqual({ ...a, rotation: { unavailable: true } });
    expect(signed).toEqual(usual);
  });

  it('allows the sixth starter to cover an IL slot without giving him the injury discount', () => {
    const start = smallLeague([92, 92, 92, 68, 65, 62]);
    let sawCover = false;
    for (let i = 0; i < 800; i++) {
      const played = plan(structuredClone(start));
      const usual = structuredClone(start);
      const seed = keyedRng('rotation depth control:' + i)();
      const draw = () => seed;
      const p = simMlbRound(played, team, draw);
      simMlbRound(usual, team, draw);
      const sixth = played.teams[team].players[13];
      expect(sixth.out).toBe(usual.teams[team].players[13].out);
      if (p.rotation && 'available' in p.rotation && p.rotation.available === 4 && sixth.out === 0) {
        const starters = mlbStrengthUnits(played.teams[team], 5).rot;
        expect(starters).toHaveLength(5);
        expect(starters.at(-1)?.id).toBe(sixth.id);
        const win = draw() < 1 / (1 + Math.pow(10, -(mlbStrength(played.teams[team], 5) - mlbStrength(played.teams.BOS)) / 25));
        expect(p.myWins).toBe(win ? 6 : 0);
        sawCover = true;
      }
    }
    expect(sawCover).toBe(true);
  });

  it.each([1, MLB_ROUNDS])('persists and consumes the choice, then restores the actual Round %d receipt', round => {
    const league = initMlbLeague(keyedRng('mounted rotation'));
    league.round = round;
    for (const p of league.teams[team].players) p.out = 0;
    const prior = JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0 });
    localStorage.setItem(key, prior);
    let view = render(<MlbFrontOfficeBoard />);
    openRound();
    expect(localStorage.getItem(key)).toBe(prior);
    expect(pitching()).toHaveValue('usual');
    fireEvent.change(pitching(), { target: { value: 'protect' } });
    expect(read().league.rotationPlan).toEqual({ team, season: league.season, round });
    view.unmount();
    view = render(<MlbFrontOfficeBoard />);
    openRound();
    expect(pitching()).toHaveValue('protect');
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('play protected'));
    fireEvent.click(screen.getByRole('button', { name: round === MLB_ROUNDS ? /Final stretch/ : /Play Round 1/ }));
    const result = read();
    expect(result.league.rotationPlan).toBeUndefined();
    expect(result.lastRound.rotation).toEqual({ available: expect.any(Number) });
    expect(result.lastRound.wins + result.lastRound.losses).toBe(6);
    const receipt = new RegExp('Protected rotation: ' + result.lastRound.rotation.available + ' of 5');
    expect(screen.getAllByText(receipt).length).toBeGreaterThan(0);
    view.unmount();
    render(<MlbFrontOfficeBoard />);
    expect(screen.getAllByText(receipt).length).toBeGreaterThan(0);
    expect(read()).toEqual(result);
  });
});

describe('MLB October starters', () => {
  const october = () => screen.getByRole('combobox', { name: 'October rotation' });
  const rates = [96, 84, 72];
  const contenders = (host: boolean, ratings = rates) => {
    const l = initMlbLeague(keyedRng('October ratings fixture'));
    l.round = MLB_ROUNDS;
    for (const [abbr, old] of Object.entries(l.teams)) {
      l.teams[abbr] = { ...controlledRoster(abbr, abbr === team ? ratings : [84, 84, 84]),
        wins: abbr === 'BOS' ? 97 : abbr === 'CLE' ? 92 : abbr === 'HOU' ? 91 : 10, losses: 0, picks: old.picks };
    }
    l.teams[team].wins = host ? 89 : 80;
    l.schedule![MLB_ROUNDS - 1] = Array(6).fill('NYY-BOS');
    l.teams.BAL.wins = host ? 80 : 89;
    l.teams.TBR.wins = host ? 76 : 86;
    return l;
  };

  it.each([true, false])('uses the short-rest ace to extend a losing series and brings the cost into the next series (home=%s)', host => {
    const league = contenders(host);
    const play = (booked: MlbLeague) => {
      const queue = host ? [0.1, 0.1, 0.8, 0.52, 0.49] : [0.1, 0.48, 0.5];
      let draws = 0;
      return runMlbPlayoffs(booked, () => queue[draws++] ?? 0.1, undefined, team)
        .series.filter(row => row.home === team || row.away === team);
    };
    const defaultAce = play(setMlbOctoberRotation(league, team, true));
    expect(defaultAce[0].october?.games.map(game => [game.rating, game.won])).toEqual([[96, false], [84, false]]);
    const shortRest = play(setMlbOctoberRotation(league, team, 'elimination'));
    expect(shortRest[0].winner).toBe(team);
    expect(shortRest[0].october?.games.map(game => [game.rating, game.won])).toEqual([[96, false], [90, true], [90, true]]);
    expect(shortRest[0].october?.games[1]).toMatchObject({ shortRest: true, aceOverride: true });
    expect(shortRest[1].october?.games[0]).toMatchObject({ rating: 90, shortRest: true });
    expect(shortRest[1].october?.games[0].aceOverride).toBeUndefined();
  });

  it('keeps the scheduled starter if the short-rest ace would only tie his rating', () => {
    const booked = setMlbOctoberRotation(contenders(true, [90, 84, 72]), team, 'elimination');
    let draws = 0;
    const queue = [0.1, 0.1, 0.8, 0.52];
    const row = runMlbPlayoffs(booked, () => queue[draws++] ?? 0.1, undefined, team)
      .series.find(series => series.home === team || series.away === team)!;
    expect(row.winner).not.toBe(team);
    const receipt = readMlbOctoberReceipt(row, team)!;
    expect(receipt.mode).toBe('elimination');
    expect(receipt.games[1]).toEqual({ pitcher: 'NYY fixture 9', rating: 84, won: false });
    expect(readMlbOctoberReceipt({ ...row, october: { team, games: [{ ...receipt.games[0], shortRest: true }, receipt.games[1]] } }, team)).toBeNull();
  });

  it('saves the elimination choice and both short-rest reasons through the actual October recap', () => {
    const league = contenders(true);
    localStorage.setItem(key, JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, picksLeft: 0, draftClass: null }));
    let mounted = render(<MlbFrontOfficeBoard />);
    openRound();
    fireEvent.change(october(), { target: { value: 'elimination' } });
    const planned = localStorage.getItem(key);
    expect(read().league.octoberRotation).toEqual({ team, season: league.season, mode: 'elimination' });
    expect(screen.getByText('NYY fixture 8 would pitch at 90 OVR on short rest.')).toBeInTheDocument();
    mounted.unmount();
    mounted = render(<MlbFrontOfficeBoard />);
    openRound();
    expect(october()).toHaveValue('elimination');
    expect(localStorage.getItem(key)).toBe(planned);
    let draws = 0;
    const cpuClubs = Object.keys(league.teams).length - 1;
    const queue = [0.6, ...Array(6 + cpuClubs).fill(0.9), 0.1, 0.1, 0.8, 0.52, 0.49];
    vi.spyOn(Math, 'random').mockImplementation(() => queue[draws++] ?? 0.1);
    fireEvent.click(screen.getByRole('button', { name: /Final stretch/ }));
    const result = read();
    expect(result.league.octoberRotation).toBeUndefined();
    const first = result.postseason.series.find((row: { october?: unknown }) => row.october);
    expect(first.october.games[1]).toMatchObject({ rating: 90, won: true, shortRest: true, aceOverride: true });
    expect(screen.getByRole('region', { name: 'October starters' })).toHaveTextContent('90 OVR · Win · Ace switched in · Short rest');
    mounted.unmount();
    render(<MlbFrontOfficeBoard />);
    expect(screen.getByRole('region', { name: 'October starters' })).toHaveTextContent('Elimination plan used.');
    expect(read()).toEqual(result);
  });

  it('reopens an earlier playoffs-only edition and ignores one damaged October receipt', () => {
    const league = contenders(true);
    localStorage.setItem(key, JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, picksLeft: 0, draftClass: null }));
    render(<MlbFrontOfficeBoard />);
    openRound();
    fireEvent.change(october(), { target: { value: 'elimination' } });
    let draws = 0;
    const cpuClubs = Object.keys(league.teams).length - 1;
    const queue = [0.6, ...Array(6 + cpuClubs).fill(0.9), 0.1, 0.1, 0.8, 0.52, 0.49];
    vi.spyOn(Math, 'random').mockImplementation(() => queue[draws++] ?? 0.1);
    fireEvent.click(screen.getByRole('button', { name: /Final stretch/ }));
    const saved = read();
    expect(saved.postseason.series).toHaveLength(11);
    const first = saved.postseason.series.findIndex((row: { october?: unknown }) => row.october);
    expect(saved.postseason.series[first].october.games[1]).toEqual({
      pitcher: 'NYY fixture 8', rating: 90, won: true, shortRest: true, aceOverride: true,
    });
    delete saved.roundHistory;
    delete saved.lastRound;
    const earlier = JSON.stringify(saved, null, 2);
    cleanup();
    localStorage.setItem(key, earlier);
    render(<MlbFrontOfficeBoard />);
    expect(localStorage.getItem(key)).toBe(earlier);
    fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
    for (let pick = 0; pick < 12 && read().league.season === league.season; pick++) {
      fireEvent.click(screen.getAllByRole('button', { name: /· age \d+/ })[0]);
    }
    const rolled = localStorage.getItem(key)!;
    expect(read().league.roundArchive).toEqual([{ v: 1, season: league.season, team, rounds: [],
      postseason: { champion: saved.postseason.champion, series: saved.postseason.series } }]);
    const showPast = () => {
      openRound();
      const results = within(screen.getByRole('region', { name: 'Round results' }));
      expect(results.getByRole('heading', { name: '2026 · Season results' })).toBeVisible();
      expect(results.queryByRole('combobox', { name: 'Played round' })).toBeNull();
      expect(results.queryByRole('list', { name: 'Game outcomes' })).toBeNull();
      fireEvent.click(results.getByText('Playoff series'));
      expect(within(results.getByRole('list', { name: 'Playoff series' })).getAllByRole('listitem')).toHaveLength(11);
      return results.getByRole('region', { name: 'October starters' });
    };
    cleanup();
    render(<MlbFrontOfficeBoard />);
    const before = showPast();
    expect(before).toHaveTextContent('Game 2 · NYY fixture 8 · 90 OVR · Win · Ace switched in · Short rest');
    expect(localStorage.getItem(key)).toBe(rolled);

    const damaged = read();
    damaged.league.roundArchive[0].postseason.series[first].october.games[1].won = false;
    const held = JSON.stringify(damaged, null, 2);
    cleanup();
    localStorage.setItem(key, held);
    render(<MlbFrontOfficeBoard />);
    const after = showPast();
    expect(after).not.toHaveTextContent('Game 2 · NYY fixture 8 · 90 OVR · Win · Ace switched in · Short rest');
    expect(after.querySelectorAll('details')).toHaveLength(before.querySelectorAll('details').length - 1);
    expect(localStorage.getItem(key)).toBe(held);
  });

  it.each([true, false])('changes played games both ways using the same draws (home=%s)', host => {
    const start = contenders(host);
    const seeds = mlbLeagueSeeds(start, true);
    expect(seeds.indexOf(team)).toBe(host ? 3 : 5);
    const plain = structuredClone(start);
    const booked = setMlbOctoberRotation(start, team, true);
    expect(booked.octoberRotation).toEqual({ team, season: start.season });
    const queue = host ? [0.1, 0.1, 0.55, 0.1, 0.45, 0.9] : [0.45, 0.9, 0.46, 0.4];
    const play = (league: MlbLeague) => {
      let draw = 0;
      return runMlbPlayoffs(league, () => queue[draw++] ?? 0.1, undefined, team);
    };
    const usual = play(plain);
    const applied = play(booked);
    const row = applied.series.find(s => s.home === team || s.away === team)!;
    const baseline = usual.series.find(s => s.home === team || s.away === team)!;
    expect(row.name).toEqual(baseline.name);
    expect(row.home === team).toBe(host);
    expect(row.october?.games.map(g => [g.rating, g.won])).toEqual([[96, true], [84, true]]);
    expect([baseline.homeWins, baseline.awayWins]).toEqual([2, 1]);
    expect(baseline.winner).toBe(host ? team : baseline.home);
    expect(row.winner).toBe(team);
    expect(readMlbOctoberReceipt(row, team)).toEqual(row.october);
    expect(booked.octoberRotation).toBeUndefined();
    const receipt = row.october!;
    expect(readMlbOctoberReceipt({ ...row, october: { ...receipt, games: [{ ...receipt.games[0], won: false }, receipt.games[1]] } }, team)).toBeNull();
  });

  it('shows the exact loss tradeoff at the weaker third starter after the ace wins', () => {
    const fixture = contenders(true);
    const usual = structuredClone(fixture);
    const ace = setMlbOctoberRotation(fixture, team, true);
    const play = (league: MlbLeague) => {
      let i = 0;
      const rolls = [0.1, 0.1, 0.3, 0.8, 0.45, 0.9];
      return runMlbPlayoffs(league, () => rolls[i++] ?? 0.1, undefined, team).series.find(r => r.home === team || r.away === team)!;
    };
    const baseline = play(usual);
    const actual = play(ace);
    expect(actual.october?.games.map(g => [g.rating, g.won])).toEqual([[96, true], [84, false], [72, false]]);
    expect(actual.winner).not.toBe(team);
    expect(baseline.winner).toBe(team);
    expect(baseline.homeWins).toBe(2);
    expect(actual.homeWins).toBe(1);
  });

  it('emits only the normal playoff bytes if post-round injuries remove the third starter', () => {
    const booked = setMlbOctoberRotation(contenders(true), team, true);
    booked.teams[team].players.find(p => p.ovr === 72)!.out = 3;
    const plain = structuredClone(booked);
    delete plain.octoberRotation;
    const run = (lg: MlbLeague) => {
      let calls = 0;
      const r = keyedRng('October fallback proof');
      return { result: runMlbPlayoffs(lg, () => { calls++; return r(); }, undefined, team), calls };
    };
    expect(JSON.stringify(run(booked))).toBe(JSON.stringify(run(plain)));
    expect(booked.octoberRotation).toBeUndefined();
    expect(setMlbOctoberRotation({ ...plain, round: MLB_ROUNDS - 1 }, team, true).octoberRotation).toBeUndefined();
  });

  it('saves the October choice, then reloads actual starter names and results in the recap', () => {
    const league = contenders(true);
    localStorage.setItem(key, JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, picksLeft: 0, draftClass: null }));
    let mounted = render(<MlbFrontOfficeBoard />);
    openRound();
    fireEvent.change(october(), { target: { value: 'ace' } });
    expect(read().league.octoberRotation).toEqual({ team, season: league.season });
    mounted.unmount();
    mounted = render(<MlbFrontOfficeBoard />);
    openRound();
    expect(october()).toHaveValue('ace');
    vi.spyOn(Math, 'random').mockReturnValue(0.6);
    fireEvent.click(screen.getByRole('button', { name: /Final stretch/ }));
    const result = read();
    const first = result.postseason.series.find((row: { october?: unknown }) => row.october);
    expect(first.october.games[0]).toEqual({ pitcher: 'NYY fixture 8', rating: 96, won: expect.any(Boolean) });
    expect(result.league.octoberRotation).toBeUndefined();
    expect(screen.getByRole('region', { name: 'October starters' })).toHaveTextContent('NYY fixture 8');
    mounted.unmount();
    render(<MlbFrontOfficeBoard />);
    expect(screen.getByRole('region', { name: 'October starters' })).toHaveTextContent('NYY fixture 8');
    expect(read()).toEqual(result);
  });
});
