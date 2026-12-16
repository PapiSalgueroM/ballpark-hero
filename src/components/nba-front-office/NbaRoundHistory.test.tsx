import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NbaFrontOfficeBoard from '@/components/nba-front-office/NbaFrontOfficeBoard';
import { initNbaLeague, NBA_ROUNDS, runNbaPlayoffs, simRound, type NbaLeague, type SeriesResult } from '@/lib/nbaFrontOffice';
import { isSavedFrontOfficePostseason } from '@/lib/frontOfficeSave';
import { createFoRegularCalendar, foRegularRoundWindow, readFoRegularCalendar } from '@/lib/foRegularCalendar';
import { daysBetween, isoDate } from '@/lib/calDate';
import type { FoRoundChange, FoRoundRecord } from '@/lib/foRoundHistory';
import { keyedRng } from '@/lib/keyedRng';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const key = 'nba-front-office-save-v1';
const team = 'DEN';
const parse = () => JSON.parse(localStorage.getItem(key)!);
const region = () => within(screen.getByRole('region', { name: 'Round results' }));
const choose = (label: string, value: string) => fireEvent.change(region().getByRole('combobox', { name: label }), { target: { value } });
const openPlay = () => fireEvent.click(screen.getByText('Play', { exact: true }));
const play = (round: number) => fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
const calendar = { v: 1, sport: 'nba', opening: '2026-10-20', finalDay: '2027-04-11' } as const;
const nextCalendar = { ...calendar, opening: '2027-10-20', finalDay: '2028-04-11' };
const dates = (row: HTMLElement) => [...row.querySelectorAll('time')].map(node => node.dateTime);
const fixture = () => {
  const league = initNbaLeague(keyedRng('NBA history fixture'));
  league.inSeasonRatings = true;
  league.teams[team].players.forEach((player, i) => Object.assign(player, {
    name: `Simulated player ${i}`, age: i % 2 === 0 ? 20 : 35, ovr: 78, pot: 89,
  }));
  simRound(league, team, keyedRng('NBA history opening legacy round'));
  league.round = 2;
  return { league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0 };
};

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('covers the pinned NBA span once and keeps its cross-year boundary in ISO range', () => {
  const slate = createFoRegularCalendar('nba', 2026)!;
  const windows = Array.from({ length: NBA_ROUNDS }, (_, i) => foRegularRoundWindow(slate, i + 1)!);
  expect(isoDate(windows[0].start)).toBe(calendar.opening);
  expect(isoDate(windows[19].end)).toBe(calendar.finalDay);
  expect(windows.slice(1).map((row, i) => daysBetween(windows[i].end, row.start))).toEqual(Array(19).fill(1));
  expect(foRegularRoundWindow(slate, 21)).toBeUndefined();
  expect(readFoRegularCalendar({ ...slate, sport: 'nhl' }, 'nba', 2026)).toBeUndefined();
  expect(readFoRegularCalendar(slate, 'nba', 2027)).toBeUndefined();
  expect(createFoRegularCalendar('nba', 9998)?.finalDay).toBe('9999-04-11');
  expect(createFoRegularCalendar('nba', 9999)).toBeUndefined();
});

it('pins a new NBA franchise’s modeled calendar and advances one dated slate at a time', async () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('classic NBA new calendar'));
  render(<NbaFrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: /Boston Celtics/ }));
  await waitFor(() => expect(localStorage.getItem(key)).not.toBeNull());
  expect(parse().league.regularCalendar).toEqual(calendar);
  expect(dates(screen.getByRole('group', { name: 'Upcoming modeled round window' }))).toEqual(['2026-10-20', '2026-10-28']);
  const press = document.querySelector<HTMLElement>('[data-gm-press] button');
  if (press) fireEvent.click(press);
  openPlay();
  play(1);
  await waitFor(() => expect(parse().league.round).toBe(2));
  expect(dates(region().getByRole('group', { name: 'Modeled round window' }))).toEqual(['2026-10-20', '2026-10-28']);
  expect(dates(screen.getByRole('group', { name: 'Upcoming modeled round window' }))).toEqual(['2026-10-29', '2026-11-06']);
  expect(parse().league.schedule).toHaveLength(20);
  const accepted = localStorage.getItem(key)!;
  cleanup();
  render(<NbaFrontOfficeBoard />);
  openPlay();
  expect(dates(region().getByRole('group', { name: 'Modeled round window' }))).toEqual(['2026-10-20', '2026-10-28']);
  expect(localStorage.getItem(key)).toBe(accepted);
  for (const fault of ['legacy', 'wrong opening day']) {
    const variant = JSON.parse(accepted);
    if (fault === 'legacy') delete variant.league.regularCalendar;
    else variant.league.regularCalendar.opening = '2026-10-21';
    const raw = JSON.stringify(variant);
    expect(raw).not.toBe(accepted);
    cleanup();
    localStorage.setItem(key, raw);
    render(<NbaFrontOfficeBoard />);
    openPlay();
    expect(screen.queryByRole('group', { name: 'Upcoming modeled round window' })).toBeNull();
    expect(region().queryByRole('group', { name: 'Modeled round window' })).toBeNull();
    const { wins, losses } = variant.lastRound;
    expect(region().getByText(`Won ${wins} · Lost ${losses}`)).toBeVisible();
    expect(localStorage.getItem(key)).toBe(raw);
  }
});

describe('NBA Front Office round results', () => {
  it('keeps actual batch and OVR changes through later plays and reloads without changing draws', () => {
    const start = fixture();
    localStorage.setItem(key, JSON.stringify(start));
    const draw = keyedRng('NBA history paired draws');
    let boardDraws = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => { boardDraws++; return draw(); });
    const view = render(<NbaFrontOfficeBoard />);
    openPlay();
    expect(region().getByText('Results and rating changes are unavailable for this round.')).toBeVisible();
    const paired: NbaLeague = JSON.parse(JSON.stringify(start.league));
    const compare = keyedRng('NBA history paired draws');
    boardDraws = 0;
    let engineDraws = 0;
    const expected: Array<FoRoundRecord & { changes: FoRoundChange[] }> = [];
    for (let round = 2; round <= 5; round += 1) {
      const before = paired.teams[team].players.map(player => player.ovr);
      const report = simRound(paired, team, () => { engineDraws++; return compare(); }, { recordInjuries: true });
      const changes = paired.teams[team].players.flatMap<FoRoundChange>((player, i) => player.ovr === before[i] ? []
        : [[player.name, player.ovr - before[i], player.ovr]]);
      expected.push({ round, wins: report.myWins, losses: report.myLosses, changes,
        ...(report.injuryReport ? { injuryReport: report.injuryReport } : {}) });
      paired.round += 1;
      play(round);
      expect(parse().league).toEqual(paired);
      expect(parse().roundHistory).toEqual({ team, season: paired.season, rounds: expected });
    }
    expect(boardDraws).toBe(engineDraws);
    const changed = expected.find(row => row.changes.length > 0)!;
    expect(changed).toBeDefined();
    expect(expected.flatMap(row => row.changes).map(row => row[1])).toEqual(expect.arrayContaining([1, -1]));
    const raw = localStorage.getItem(key);
    view.unmount();
    render(<NbaFrontOfficeBoard />);
    openPlay();
    fireEvent.change(region().getByRole('combobox', { name: 'Played round' }), { target: { value: String(changed.round) } });
    expect(region().getByText(`Won ${changed.wins} · Lost ${changed.losses}`)).toBeVisible();
    expect(within(region().getByRole('list', { name: 'Rating changes' })).getAllByRole('listitem').map(row => row.textContent))
      .toEqual(changed.changes.map(([name, delta, ovr]) => `${name} ${delta === 1 ? '+1' : '-1'} OVR to ${ovr}`));
    expect(localStorage.getItem(key)).toBe(raw);
  });

  it('shows a known older last-round record with unavailable rating changes and keeps its original bytes', () => {
    const start = fixture();
    const { season } = start.league;
    const { wins, losses } = start.league.teams[team];
    const raw = JSON.stringify({ ...start,
      lastRound: { team, season, round: 1, wins, losses, notes: [] },
      roundHistory: { team, season: season - 1, rounds: [{ round: 1, wins: 2, losses: 2, changes: [['Invalid era', 1, 91]] }] },
    });
    localStorage.setItem(key, raw);
    render(<NbaFrontOfficeBoard />);
    openPlay();
    expect(region().getByText(`Won ${wins} · Lost ${losses}`)).toBeVisible();
    expect(region().getByText('Rating changes are unavailable for this round.')).toBeVisible();
    expect(region().queryByText('Invalid era')).toBeNull();
    expect(localStorage.getItem(key)).toBe(raw);
    play(2);
    expect(parse().roundHistory.rounds[0]).toEqual({ round: 1, wins, losses, changes: null });
    fireEvent.change(region().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
    expect(region().getByText(`Won ${wins} · Lost ${losses}`)).toBeVisible();
    expect(region().getByText('Rating changes are unavailable for this round.')).toBeVisible();
  });
});

it('keeps the accepted regular tally and playoffs through the draft', () => {
  const league = initNbaLeague(keyedRng('NBA classic preserved results roster'));
  league.regularCalendar = calendar;
  const { season } = league;
  localStorage.setItem(key, JSON.stringify({ league, myTeam: 'BOS', phase: 'hub', titles: 0, seasonsPlayed: 0,
    draftClass: null, picksLeft: 0, trust: 100 }));
  render(<NbaFrontOfficeBoard />);
  openPlay();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('NBA classic preserved results season'));
  for (let round = 1; round < NBA_ROUNDS; round++) {
    play(round);
    if (round === 11) {
      expect(parse().lastRound.notes).toEqual(expect.arrayContaining([
        expect.stringContaining('Payton Pritchard is out 2 rounds'), expect.stringContaining('Jordan Walsh is out 3 rounds'),
      ]));
    }
    if (round === 12) {
      choose('Played round', '11');
      expect(dates(region().getByRole('group', { name: 'Modeled round window' }))).toEqual(['2027-01-15', '2027-01-23']);
      expect(dates(screen.getByRole('group', { name: 'Upcoming modeled round window' }))).toEqual(['2027-02-02', '2027-02-10']);
      const injuries = within(region().getByRole('list', { name: 'Recorded injuries' }));
      expect(injuries.getAllByRole('listitem').map(row => row.textContent)).toEqual([
        'Payton Pritchard · 2 rounds out', 'Jordan Walsh · 3 rounds out',
      ]);
      expect(parse().league.teams.BOS.players.find((player: { name: string }) => player.name === 'Jordan Walsh').out).toBe(2);
    }
  }
  fireEvent.click(screen.getByRole('button', { name: 'Final stretch + playoffs' }));
  const recap = parse();
  expect(recap.phase).toBe('recap');
  expect(recap.league.regularCalendar).toEqual(calendar);
  expect(dates(region().getByRole('group', { name: 'Modeled round window' }))).toEqual(['2027-04-04', '2027-04-11']);
  expect(recap.roundHistory.rounds).toHaveLength(20);
  expect(recap.roundHistory.rounds[0]).toMatchObject({ round: 1, wins: 2, losses: 2 });
  expect(recap.roundHistory.rounds[10]).toMatchObject({ round: 11, wins: 3, losses: 1 });
  expect(recap.postseason.series).toHaveLength(21);
  expect(recap.postseason.series[20]).toEqual({ name: 'NBA Finals', home: 'BOS', away: 'DEN', homeWins: 2, awayWins: 4, winner: 'DEN' });

  cleanup();
  render(<NbaFrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  expect(parse().postseason).toEqual(recap.postseason);
  expect(parse().roundHistory).toEqual(recap.roundHistory);
  const put = Storage.prototype.setItem;
  const refused: string[] = [], accepted: string[] = [];
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key && JSON.parse(value).league.season === season + 1) {
      if (!refused.length) {
        refused.push(value);
        throw new DOMException('NBA results archive control', 'QuotaExceededError');
      }
      put.call(this, name, value);
      accepted.push(value);
    } else put.call(this, name, value);
  });
  let before = localStorage.getItem(key);
  for (let pick = 0; pick < 4 && !refused.length; pick++) {
    before = localStorage.getItem(key);
    fireEvent.click(screen.getAllByRole('button', { name: /· age \d+/ })[0]);
  }
  expect(refused).toHaveLength(1);
  expect(localStorage.getItem(key)).toBe(before);
  const next = JSON.parse(refused[0]);
  expect(next).toMatchObject({ phase: 'hub', postseason: null, league: { season: season + 1, round: 1, regularCalendar: nextCalendar } });
  expect(next.league).not.toHaveProperty('regularRngVersion');
  expect(next.league).not.toHaveProperty('postseasonRngVersion');
  expect(next).not.toHaveProperty('roundHistory');
  expect(next).not.toHaveProperty('lastRound');
  const edition = { v: 1, season, team: 'BOS', rounds: recap.roundHistory.rounds.map(({ round, wins, losses, injuryReport }: FoRoundRecord) =>
    ({ round, wins, losses, ...(injuryReport ? { injuryReport } : {}) })),
    postseason: { champion: recap.postseason.champion, series: recap.postseason.series }, calendar };
  expect(next.league.roundArchive).toEqual([edition]);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(localStorage.getItem(key)).toBe(refused[0]);
  expect(accepted).toEqual(refused);
  write.mockRestore();

  const playoffRows = () => {
    fireEvent.click(region().getByText('Playoff series', { exact: true }));
    return within(region().getByRole('list', { name: 'Playoff series' }));
  };
  cleanup();
  render(<NbaFrontOfficeBoard />);
  openPlay();
  choose('Played round', '11');
  expect(region().getByRole('heading', { name: '2026 · Round 11 results' })).toBeVisible();
  expect(dates(region().getByRole('group', { name: 'Modeled round window' }))).toEqual(['2027-01-15', '2027-01-23']);
  expect(dates(screen.getByRole('group', { name: 'Upcoming modeled round window' }))).toEqual(['2027-10-20', '2027-10-28']);
  expect(region().getByText('Won 3 · Lost 1')).toBeVisible();
  expect(within(region().getByRole('list', { name: 'Recorded injuries' })).getAllByRole('listitem').map(row => row.textContent)).toEqual([
    'Payton Pritchard · 2 rounds out', 'Jordan Walsh · 3 rounds out',
  ]);
  const playoffs = playoffRows();
  expect(playoffs.getAllByRole('listitem')).toHaveLength(21);
  expect(playoffs.getByText('NBA Finals').closest('li')).toHaveTextContent('Boston Celtics 2 · Denver Nuggets 4');
  expect(localStorage.getItem(key)).toBe(refused[0]);

  play(1);
  const current = localStorage.getItem(key)!;
  expect(region().getByRole('heading', { name: 'Round 1 results' })).toBeVisible();
  expect(dates(region().getByRole('group', { name: 'Modeled round window' }))).toEqual(['2027-10-20', '2027-10-28']);
  expect(region().queryByText('Playoff series')).toBeNull();
  expect(parse().league.roundArchive).toEqual([edition]);
  choose('Season', String(season));
  choose('Played round', '11');
  expect(region().getByText('Won 3 · Lost 1')).toBeVisible();
  expect(localStorage.getItem(key)).toBe(current);

  for (const fault of ['injury duration', 'calendar close']) {
    const damaged = JSON.parse(current);
    const archived = damaged.league.roundArchive[0];
    if (fault === 'injury duration') {
      expect(archived.rounds[10].injuryReport.entries[1][2]).toBe(3);
      archived.rounds[10].injuryReport.entries[1][2] = 4;
    } else archived.calendar.finalDay = '2027-04-10';
    const bytes = JSON.stringify(damaged);
    expect(bytes).not.toBe(current);
    cleanup();
    localStorage.setItem(key, bytes);
    render(<NbaFrontOfficeBoard />);
    openPlay();
    choose('Season', String(season));
    choose('Played round', '11');
    if (fault === 'injury duration') {
      expect(region().queryByRole('list', { name: 'Recorded injuries' })).toBeNull();
      expect(dates(region().getByRole('group', { name: 'Modeled round window' }))).toEqual(['2027-01-15', '2027-01-23']);
    } else {
      expect(region().getByText('Jordan Walsh · 3 rounds out')).toBeVisible();
      expect(region().queryByRole('group', { name: 'Modeled round window' })).toBeNull();
    }
    expect(region().getByText('Won 3 · Lost 1')).toBeVisible();
    expect(playoffRows().getAllByRole('listitem')).toHaveLength(21);
    expect(localStorage.getItem(key)).toBe(bytes);
  }
}, 30_000);

function savedClose() {
  const rng = keyedRng('classic NBA earlier archive shapes');
  const league = initNbaLeague(rng);
  const myTeam = 'BOS';
  const last = () => simRound(league, myTeam, rng);
  for (let round = 1; round < NBA_ROUNDS; round++) {
    league.round = round;
    last();
    // A mid-season save from before scheduling played the unbooked engine branch.
    delete league.schedule;
  }
  league.round = NBA_ROUNDS;
  const { myWins: wins, myLosses: losses } = last();
  const postseason = runNbaPlayoffs(league, rng);
  league.champions.push({ season: league.season, team: postseason.champion });
  return { league, myTeam, phase: 'recap', titles: Number(postseason.champion === myTeam), seasonsPlayed: 1,
    draftClass: null, picksLeft: 0, trust: 100,
    postseason: { ...postseason, gradeLine: null },
    lastRound: { team: myTeam, season: league.season, round: NBA_ROUNDS, wins, losses, notes: [] } };
}

it.each(['postseason only', 'last tally only', 'no prior results'])('rolls and reopens the earlier %s shape from real saved results', mode => {
  const closed = savedClose();
  const { postseason, lastRound, ...older } = closed;
  const expectedRound = { round: lastRound.round, wins: lastRound.wins, losses: lastRound.losses };
  const prior = mode === 'postseason only' ? { ...older, postseason } : mode === 'last tally only' ? { ...older, lastRound } : older;
  const raw = JSON.stringify(prior, null, 2);
  localStorage.setItem(key, raw);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('classic NBA archive legacy draft'));
  render(<NbaFrontOfficeBoard />);
  if (mode === 'postseason only') {
    expect(localStorage.getItem(key)).toBe(raw);
    fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
  }
  expect(parse().phase).toBe('draft');
  for (let pick = 0; pick < 4 && parse().phase === 'draft'; pick++) {
    fireEvent.click(screen.getAllByRole('button', { name: /· age \d+/ })[0]);
  }
  const rolled = localStorage.getItem(key)!;
  const next = parse();
  expect(next).toMatchObject({ phase: 'hub', league: { season: closed.league.season + 1, round: 1, regularCalendar: nextCalendar } });
  const archive = next.league.roundArchive?.[0];
  cleanup();
  render(<NbaFrontOfficeBoard />);
  openPlay();
  if (mode === 'no prior results') {
    expect(next.league.roundArchive).toBeUndefined();
    expect(screen.queryByRole('region', { name: 'Round results' })).toBeNull();
  } else if (mode === 'last tally only') {
    expect(archive).toEqual({ v: 1, season: closed.league.season, team: closed.myTeam, rounds: [expectedRound] });
    expect(region().getByText('Won ' + lastRound.wins + ' · Lost ' + lastRound.losses)).toBeVisible();
    expect(region().queryByText('Playoff series')).toBeNull();
    expect(region().queryByRole('group', { name: 'Modeled round window' })).toBeNull();
  } else {
    expect(archive).toEqual({ v: 1, season: closed.league.season, team: closed.myTeam, rounds: [],
      postseason: { series: postseason.series, champion: postseason.champion } });
    expect(region().getByRole('heading', { name: '2026 · Season results' })).toBeVisible();
    expect(region().queryByRole('combobox', { name: 'Played round' })).toBeNull();
    fireEvent.click(region().getByText('Playoff series', { exact: true }));
    expect(within(region().getByRole('list', { name: 'Playoff series' })).getAllByRole('listitem')).toHaveLength(21);
  }
  expect(localStorage.getItem(key)).toBe(rolled);
});

it.each(['invalid series wins', 'broken advancement', 'invalid round tally'])('holds the exact archive and keeps its independent data with %s', fault => {
  const closed = savedClose();
  const { league, myTeam, postseason, lastRound } = closed;
  const { season, teams, champions } = league;
  const rounds: Array<{ round: number; wins: unknown; losses: number }> = [{ round: lastRound.round, wins: lastRound.wins, losses: lastRound.losses }];
  if (fault === 'invalid series wins') Reflect.set(postseason.series[0], 'homeWins', '1');
  else if (fault === 'invalid round tally') rounds[0].wins = '3';
  else {
    const semi = postseason.series[7] as SeriesResult;
    const loser = semi.winner === semi.home ? 'away' : 'home';
    const candidate = ['ATL', 'BOS', 'CLE'].find(club => club !== semi.home && club !== semi.away)!;
    semi[loser] = candidate;
    // It still meets the active legacy series winner guard, so advancement is an independent check.
    expect(isSavedFrontOfficePostseason(postseason, { season, teams, champions }, 'NBA')).toBe(true);
  }
  const before = JSON.stringify({ ...closed, phase: 'hub', postseason: null, lastRound: undefined,
    league: { ...league, round: 1, season: season + 1, roundArchive: [{ v: 1, season, team: myTeam, rounds, postseason }] } }, null, 2);
  localStorage.setItem(key, before);
  render(<NbaFrontOfficeBoard />);
  openPlay();
  if (fault === 'invalid round tally') {
    expect(region().getByRole('heading', { name: '2026 · Season results' })).toBeVisible();
    expect(region().queryByText(/^Won /)).toBeNull();
    expect(region().getByText('Playoff series')).toBeVisible();
  } else {
    expect(region().getByText('Won ' + lastRound.wins + ' · Lost ' + lastRound.losses)).toBeVisible();
    expect(region().queryByText('Playoff series')).toBeNull();
  }
  expect(localStorage.getItem(key)).toBe(before);
});
