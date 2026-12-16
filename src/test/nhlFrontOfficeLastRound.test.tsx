import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NhlFrontOfficeBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';
import { nhlCareerKitLoader } from '@/components/nhl-front-office/nhlCareerKitLoad';
import { archiveNhlFoRounds } from '@/lib/nhlFoRoundArchive';
import * as matchArchive from '@/lib/simulationMatchArchive';
import { NHL_TEAM_MAP } from '@/data/conquestDataNhl';
import { initNhlLeague, nhlAiMoves, nhlBookSeason, nhlRelease, NHL_FO_ROUNDS, simNhlRound,
  type NhlLeague, type NhlProspect, type NhlSeriesResult } from '@/lib/nhlFrontOffice';
import { keyedRng } from '@/lib/keyedRng';
import type { FoRoundResult } from '@/lib/foRoundHistory';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn() }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'nhl-front-office-save-v1';
const team = 'BOS';
const read = () => JSON.parse(localStorage.getItem(key)!);
const openRound = () => fireEvent.click(screen.getByText('Play', { exact: true }));
const roundResults = () => within(screen.getByRole('region', { name: 'Round results' }));
const shownRatings = () => within(roundResults().getByRole('list', { name: 'Rating changes' })).getAllByRole('listitem').map(row => row.textContent);
const ratingLines = (changes: [string, number, number][]) => changes.map(([name, delta, overall]) => `${name} ${delta > 0 ? '+' : ''}${delta} OVR to ${overall}`);
const clubName = (id: string) => `${NHL_TEAM_MAP.get(id)!.city} ${NHL_TEAM_MAP.get(id)!.name}`;

function fixture(round: number) {
  const league = initNhlLeague(keyedRng('round history fixture'));
  league.round = round;
  league.inSeasonRatings = true;
  league.teams[team].players.forEach((p, i) => {
    Object.assign(p, { name: 'Fixture Skater ' + i, ovr: 78, pot: 89, age: i % 2 ? 36 : 20, out: 0, years: 3 });
  });
  return league;
}

function install(league: NhlLeague, lastRound?: unknown) {
  const raw = JSON.stringify({ league, myTeam: team, phase: 'hub', titles: 0, seasonsPlayed: 0, draftClass: null, picksLeft: 0, lastRound });
  localStorage.setItem(key, raw);
  return raw;
}

function chooseOracle(league: NhlLeague, exact: boolean) {
  for (let i = 0; i < 500; i++) {
    const seed = 'round result ' + i;
    const fork = structuredClone(league);
    const report = simNhlRound(fork, team, keyedRng(seed));
    const ratings = report.notes.filter(note => /OVR [+-]1/.test(note));
    if (ratings.length === 0) continue;
    if (exact && (report.myWins !== 2 || report.myLosses !== 1 || report.myOtLosses !== 1)) continue;
    return { seed, report, fork, ratings };
  }
  throw new Error('No matching NHL ratings fixture');
}

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

describe('NHL Front Office last round', () => {
  it('retains Boston’s accepted hockey diagnosis after the next round and reload', () => {
    const league = initNhlLeague(keyedRng('NHL accepted outcome team'));
    league.inSeasonRatings = true;
    league.schedule = nhlBookSeason(league, keyedRng('NHL accepted outcome fixtures'));
    const run = (recordInjuries?: true) => {
      const world = structuredClone(league);
      const rng = keyedRng('fo injury review 3');
      let draws = 0;
      const { injuryReport, ...result } = simNhlRound(world, team, () => { draws++; return rng(); }, {
        recordGameOutcomes: true, recordInjuries, injuryRounds: (_club, _player, rounds) => Math.max(1, rounds - 1),
      });
      return { injuryReport, result, world, draws };
    };
    const { injuryReport, ...withReport } = run(true);
    expect({ ...withReport, injuryReport: undefined }).toEqual(run());
    expect(injuryReport?.entries.map(([, name, rounds]) => [name, rounds])).toEqual([['Casey Mittelstadt', 1]]);

    install(league);
    const view = render(<NhlFrontOfficeBoard />);
    openRound();
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('fo injury review 3'));
    fireEvent.click(screen.getByRole('button', { name: 'Play Round 1' }));
    expect(read().lastRound.notes).toContain('🚑 Casey Mittelstadt is out 2 rounds.');
    const player = league.teams[team].players.find(player => player.name === 'Casey Mittelstadt')!;
    const expected = { v: 1, entries: [[player.id, player.name, 2]] };
    expect(read().lastRound.injuryReport).toEqual(expected);
    fireEvent.click(screen.getByRole('button', { name: 'Play Round 2' }));
    const saved = localStorage.getItem(key)!;
    expect(read().roundHistory.rounds[0].injuryReport).toEqual(expected);
    view.unmount();
    render(<NhlFrontOfficeBoard />);
    openRound();
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
    const injuries = within(roundResults().getByRole('list', { name: 'Recorded injuries' }));
    expect(injuries.getByText('Casey Mittelstadt · 2 rounds out')).toBeVisible();
    expect(localStorage.getItem(key)).toBe(saved);
  });

  it('carries only Boston’s accepted rounds through the offseason and reopens the original overtime loss', async () => {
    await nhlCareerKitLoader.load();
    const league = initNhlLeague(keyedRng('NHL accepted outcome team'));
    const reportRead = vi.spyOn(matchArchive, 'readCompletedMatchOutcomes');
    const rangersReport = () => reportRead.mock.results.at(-1)?.value?.find(game => game.home === 'NYR');
    const regularRangers = () => within(roundResults().getByRole('list', { name: 'Game outcomes' })).getByText(/New York Rangers/).closest('li');
    league.inSeasonRatings = true;
    league.schedule = nhlBookSeason(league, keyedRng('NHL accepted outcome fixtures'));
    install(league);
    localStorage.setItem(key, JSON.stringify({ ...read(), trust: 100 }));
    render(<NhlFrontOfficeBoard />);
    openRound();
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('NHL outcome receipt 4'));
    fireEvent.click(screen.getByRole('button', { name: 'Play Round 1' }));
    const first = read().roundHistory.rounds[0] as FoRoundResult;
    expect(first.gameOutcomes?.[1]).toEqual({ fixtureIndex: 30, home: 'NYR', away: 'BOS', winner: 'NYR', overtime: true });
    const acceptedReport = rangersReport();
    expect(acceptedReport).toEqual({
      kind: 'MatchOutcome', version: 1, stage: 'regular', round: 1,
      id: 'nhl-front-office::2026:1:30', home: 'NYR', away: 'BOS', winner: 'NYR', overtime: true,
      edition: { sport: 'ice-hockey', competition: 'nhl-front-office', startYear: 2026 },
    });
    for (let round = 2; round < NHL_FO_ROUNDS; round++) fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
    fireEvent.click(screen.getByRole('button', { name: 'Final stretch + playoffs' }));
    const recap = read();
    expect(recap.phase).toBe('recap');
    expect(recap.roundHistory.rounds).toHaveLength(NHL_FO_ROUNDS);
    expect(recap.roundHistory.rounds.flatMap((row: FoRoundResult) => row.gameOutcomes ?? [])).toHaveLength(80);
    expect(recap.postseason.series).toHaveLength(15);
    expect(recap.postseason.series.at(-1)).toEqual({ name: 'Stanley Cup Final', home: 'NYR', away: 'COL', homeWins: 4, awayWins: 1, winner: 'NYR' });
    expect(archiveNhlFoRounds(recap.league, team, null, null)).toBeUndefined();
    const earlierTally = { ...first, team, season: league.season, gameOutcomes: undefined, injuryReport: undefined };
    expect(archiveNhlFoRounds(recap.league, team, null, earlierTally)).toEqual([
      { v: 1, season: league.season, team, rounds: [{ round: 1, wins: 2, losses: 1, otLosses: 1 }] },
    ]);
    cleanup();
    render(<NhlFrontOfficeBoard />);
    fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
    expect(read().roundHistory).toEqual(recap.roundHistory);
    expect(read().postseason).toEqual(recap.postseason);

    const put = Storage.prototype.setItem;
    const refused: string[] = [];
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, id, value) {
      if (id === key && JSON.parse(value).league.season === league.season + 1) {
        refused.push(value);
        throw new DOMException('NHL historical rounds fixture', 'QuotaExceededError');
      }
      put.call(this, id, value);
    });
    let before = localStorage.getItem(key);
    for (let pick = 0; pick < 8 && !refused.length; pick++) {
      before = localStorage.getItem(key);
      fireEvent.click(within(screen.getByRole('region', { name: 'Draft prospects' })).getAllByRole('button', { name: /· age \d+/ })[0]);
    }
    expect(refused).toHaveLength(1);
    expect(localStorage.getItem(key)).toBe(before);
    expect(read().roundHistory).toEqual(recap.roundHistory);
    const next = JSON.parse(refused[0]);
    const edition = next.league.roundArchive?.[0];
    expect(edition).toMatchObject({ v: 1, season: league.season, team, rounds: expect.any(Array) });
    expect(edition.postseason).toEqual({ series: recap.postseason.series, champion: recap.postseason.champion });
    expect(edition.rounds).toEqual(recap.roundHistory.rounds.map((row: FoRoundResult) => ({
      round: row.round, wins: row.wins, losses: row.losses, otLosses: row.otLosses,
      booked: row.gameOutcomes!.map(({ fixtureIndex, home, away }) => [fixtureIndex, home, away]),
      outcomes: row.gameOutcomes!.map(({ winner, overtime }) => [winner, overtime]),
      ...(row.injuryReport ? { injuryReport: row.injuryReport } : {}),
    })));
    console.log(`NHL season archive: ${Buffer.byteLength(JSON.stringify(edition))} UTF-8 bytes for 80 own-club outcomes and 15 postseason series`);
    write.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(localStorage.getItem(key)).toBe(refused[0]);
    expect(read()).toMatchObject({ phase: 'hub', league: { season: league.season + 1, round: 1 } });
    expect(read().roundHistory).toBeUndefined();
    expect(read().league.schedule).not.toEqual(recap.league.schedule);

    cleanup();
    render(<NhlFrontOfficeBoard />);
    openRound();
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
    expect(roundResults().getByRole('heading', { name: /2026.*Round 1 results/ })).toBeVisible();
    expect(regularRangers()).toHaveTextContent('OT loss');
    expect(rangersReport()).toEqual(acceptedReport);
    const earlierInjury = (recap.roundHistory.rounds as FoRoundResult[]).find(row => row.injuryReport)!;
    expect(earlierInjury).toBeDefined();
    const [id, name, recovery] = earlierInjury.injuryReport!.entries[0];
    const injuryText = `${name} · ${recovery} ${recovery === 1 ? 'round' : 'rounds'} out`;
    const injuryRound = { target: { value: String(earlierInjury.round) } };
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), injuryRound);
    expect(within(roundResults().getByRole('list', { name: 'Recorded injuries' })).getByText(injuryText)).toBeVisible();
    fireEvent.click(roundResults().getByText('Playoff series', { exact: true }));
    const actualSeries = within(roundResults().getByRole('list', { name: 'Saved playoff series' })).getAllByRole('listitem');
    expect(actualSeries.map(row => [...row.children].map(child => child.textContent))).toEqual(recap.postseason.series.map((row: NhlSeriesResult) =>
      [row.name, `${clubName(row.home)} ${row.homeWins}`, `${clubName(row.away)} ${row.awayWins}`]));
    expect(localStorage.getItem(key)).toBe(refused[0]);

    fireEvent.click(screen.getByRole('button', { name: 'Play Round 1' }));
    const current = localStorage.getItem(key)!;
    expect(roundResults().getByRole('heading', { name: 'Round 1 results' })).toBeVisible();
    expect(roundResults().queryByText('Playoff series', { exact: true })).toBeNull();
    expect(read().league.roundArchive[0]).toEqual(edition);
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Season' }), { target: { value: String(league.season) } });
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
    expect(regularRangers()).toHaveTextContent('OT loss');
    expect(rangersReport()).toEqual(acceptedReport);
    expect(localStorage.getItem(key)).toBe(current);

    for (const fault of ['absent', 'tied', 'wrong advance', 'changed champion']) {
      const variant = JSON.parse(current);
      const archived = variant.league.roundArchive[0];
      if (fault === 'absent') delete archived.postseason;
      else {
        const [firstSemi, siblingSemi, divisionFinal] = archived.postseason.series;
        const final = archived.postseason.series.at(-1);
        if (fault === 'tied') final.awayWins = final.homeWins;
        if (fault === 'wrong advance') {
          divisionFinal.home = firstSemi.winner === firstSemi.home ? firstSemi.away : firstSemi.home;
          if (divisionFinal.homeWins === 4) divisionFinal.winner = divisionFinal.home;
          expect(divisionFinal.away).toBe(siblingSemi.winner);
        }
        if (fault === 'changed champion') {
          [final.homeWins, final.awayWins] = [final.awayWins, final.homeWins];
          final.winner = final.winner === final.home ? final.away : final.home;
          archived.postseason.champion = final.winner;
        }
      }
      const bytes = JSON.stringify(variant);
      expect(bytes).not.toBe(current);
      cleanup();
      localStorage.setItem(key, bytes);
      render(<NhlFrontOfficeBoard />);
      openRound();
      fireEvent.change(roundResults().getByRole('combobox', { name: 'Season' }), { target: { value: String(league.season) } });
      fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
      expect(regularRangers()).toHaveTextContent('OT loss');
      expect(roundResults().queryByText('Playoff series', { exact: true })).toBeNull();
      expect(localStorage.getItem(key)).toBe(bytes);
    }

    const corrupted = JSON.parse(current);
    corrupted.league.roundArchive[0].rounds[0].outcomes[0][0] = 'NYR';
    const corruptBytes = JSON.stringify(corrupted);
    expect(corruptBytes).not.toBe(current);
    cleanup();
    localStorage.setItem(key, corruptBytes);
    render(<NhlFrontOfficeBoard />);
    openRound();
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Season' }), { target: { value: String(league.season) } });
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
    expect(roundResults().getByText('Won 2 · Lost 1 · OT losses 1')).toBeVisible();
    expect(roundResults().queryByRole('list', { name: 'Game outcomes' })).toBeNull();
    expect(localStorage.getItem(key)).toBe(corruptBytes);

    const unsupported = JSON.parse(current);
    unsupported.league.roundArchive[0].rounds.find((row: FoRoundResult) => row.round === earlierInjury.round).injuryReport.v = 2;
    const unsupportedBytes = JSON.stringify(unsupported);
    expect(unsupportedBytes).not.toBe(current);
    cleanup();
    localStorage.setItem(key, unsupportedBytes);
    render(<NhlFrontOfficeBoard />);
    openRound();
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Season' }), { target: { value: String(league.season) } });
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), injuryRound);
    expect(roundResults().queryByRole('list', { name: 'Recorded injuries' })).toBeNull();
    expect(roundResults().getByRole('list', { name: 'Game outcomes' })).toBeVisible();
    expect(roundResults().getByText('Playoff series', { exact: true })).toBeVisible();
    expect(localStorage.getItem(key)).toBe(unsupportedBytes);

    const departed = JSON.parse(current);
    const nextLeague = departed.league as NhlLeague;
    expect(nhlRelease(nextLeague.teams[team], nextLeague.freeAgents, id, nextLeague.ratingModelVersion)).toBe(true);
    const departedBytes = JSON.stringify(departed);
    cleanup();
    localStorage.setItem(key, departedBytes);
    render(<NhlFrontOfficeBoard />);
    openRound();
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Season' }), { target: { value: String(league.season) } });
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), injuryRound);
    expect(within(roundResults().getByRole('list', { name: 'Recorded injuries' })).getByText(injuryText)).toBeVisible();
    expect(localStorage.getItem(key)).toBe(departedBytes);
  }, 30_000);

  it('reopens the settled outcome of each booked game in a completed round', () => {
    const league = initNhlLeague(keyedRng('NHL accepted outcome team'));
    league.inSeasonRatings = true;
    league.schedule = nhlBookSeason(league, keyedRng('NHL accepted outcome fixtures'));
    const seed = 'NHL outcome receipt 4';
    const outcomes = [
      { fixtureIndex: 11, home: 'BOS', away: 'DAL', winner: 'BOS', overtime: false },
      { fixtureIndex: 30, home: 'NYR', away: 'BOS', winner: 'NYR', overtime: true },
      { fixtureIndex: 38, home: 'VGK', away: 'BOS', winner: 'VGK', overtime: false },
      { fixtureIndex: 50, home: 'BOS', away: 'NSH', winner: 'BOS', overtime: false },
    ];
    install(league);
    let page = render(<NhlFrontOfficeBoard />);
    openRound();
    vi.spyOn(Math, 'random').mockImplementation(keyedRng(seed));
    fireEvent.click(screen.getByRole('button', { name: 'Play Round 1' }));
    const accepted = read();
    expect(accepted.roundHistory.rounds[0]).toMatchObject({ round: 1, wins: 2, losses: 1, otLosses: 1, gameOutcomes: outcomes });
    const gameResults = () => within(roundResults().getByRole('list', { name: 'Game outcomes' }));
    expect(gameResults().getAllByRole('listitem')).toHaveLength(4);
    expect(gameResults().getByText(/New York Rangers/).closest('li')).toHaveTextContent('OT loss');
    expect(gameResults().getByText(/Dallas Stars/).closest('li')).toHaveTextContent('Win');

    fireEvent.click(screen.getByRole('button', { name: 'Play Round 2' }));
    const stored = localStorage.getItem(key)!;
    page.unmount();
    page = render(<NhlFrontOfficeBoard />);
    openRound();
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
    expect(gameResults().getByText(/New York Rangers/).closest('li')).toHaveTextContent('OT loss');
    expect(localStorage.getItem(key)).toBe(stored);
    page.unmount();

    const corrupted = JSON.parse(stored);
    corrupted.roundHistory.rounds[0].gameOutcomes[0].winner = 'NYR';
    const raw = JSON.stringify(corrupted);
    localStorage.setItem(key, raw);
    render(<NhlFrontOfficeBoard />);
    openRound();
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
    expect(roundResults().queryByRole('list', { name: 'Game outcomes' })).toBeNull();
    expect(roundResults().getByText('Won 2 · Lost 1 · OT losses 1')).toBeVisible();
    expect(localStorage.getItem(key)).toBe(raw);
  });

  it.each([3, NHL_FO_ROUNDS])('keeps Round %d result, OVR and notes on reload', async round => {
    const league = fixture(round), before = install(league);
    const { seed, report, fork, ratings } = chooseOracle(league, round === 3);
    const view = render(<NhlFrontOfficeBoard />);
    openRound();
    expect(localStorage.getItem(key)).toBe(before);
    const playName = round === NHL_FO_ROUNDS ? /Final stretch/ : /Play Round 3/;
    const play = await screen.findByRole('button', { name: playName });
    await waitFor(() => expect(play).toBeEnabled());
    vi.spyOn(Math, 'random').mockImplementation(keyedRng(seed));
    fireEvent.click(play);
    const saved = read(), receipt = saved.lastRound;
    expect(receipt).toMatchObject({ team, season: league.season, round, wins: report.myWins, losses: report.myLosses, otLosses: report.myOtLosses });
    const archived = saved.roundHistory.rounds[0];
    expect(archived).toMatchObject({ round, wins: report.myWins, losses: report.myLosses, otLosses: report.myOtLosses });
    expect(archived.changes.length).toBeGreaterThan(0);
    expect(shownRatings()).toEqual(ratingLines(archived.changes));
    const exact = `Round ${round}: you went ${report.myWins}-${report.myLosses}-${report.myOtLosses}.`;
    expect(screen.getByText(exact)).toBeInTheDocument();
    const headline = receipt.notes.find((note: string) => ratings.includes(note));
    expect(headline).toBeTruthy();
    expect(screen.getByText(headline)).toBeInTheDocument();
    const player = fork.teams[team].players.find(p => headline.startsWith(p.name + ' OVR '))!;
    expect(saved.league.teams[team].players.find((p: typeof player) => p.id === player.id)?.ovr).toBe(player.ovr);
    if (round === NHL_FO_ROUNDS) expect(saved.postseason.series).toHaveLength(15);
    else expect(exact).toBe('Round 3: you went 2-1-1.');
    view.unmount();
    render(<NhlFrontOfficeBoard />);
    expect(await screen.findByText(exact)).toBeInTheDocument();
    expect(screen.getByText(headline)).toBeInTheDocument();
    expect(read()).toEqual(saved);
    if (round === 3) {
      openRound();
      fireEvent.click(screen.getByRole('button', { name: /Play Round 4/ }));
      expect(read().lastRound.round).toBe(4);
      expect(screen.queryByText(exact)).toBeNull();
    } else {
      expect(roundResults().getByText(`Won ${report.myWins} · Lost ${report.myLosses} · OT losses ${report.myOtLosses}`)).toBeVisible();
    }
  });

  it('reopens a settled batch and legacy score without losing overtime, exact OVR or league fidelity', () => {
    const league = fixture(1);
    const earlier = simNhlRound(league, team, keyedRng('NHL legacy first round'));
    league.round += 1;
    const lastRound = { team, season: league.season, round: 1, wins: earlier.myWins, losses: earlier.myLosses, otLosses: earlier.myOtLosses, notes: [] };
    const before = install(league, lastRound);
    const view = render(<NhlFrontOfficeBoard />);
    openRound();
    expect(roundResults().getByText('Rating changes are unavailable for this round.')).toBeVisible();
    expect(localStorage.getItem(key)).toBe(before);

    const paired = structuredClone(league);
    const keySeed = 'NHL paired round records';
    const server = keyedRng(keySeed), ui = keyedRng(keySeed);
    let serverDraws = 0, uiDraws = 0;
    const draw = () => { serverDraws++; return server(); };
    vi.spyOn(Math, 'random').mockImplementation(() => { uiDraws++; return ui(); });
    const historical: FoRoundResult[] = [{ round: 1, wins: lastRound.wins, losses: lastRound.losses, otLosses: lastRound.otLosses, changes: null }];
    let moved = 0, overtimeLosses = 0;
    for (let round = 2; round <= 6; round += 1) {
      const starting = paired.teams[team].players.map(player => player.ovr);
      const batch = simNhlRound(paired, team, draw, { recordGameOutcomes: true, recordInjuries: true });
      const changes = paired.teams[team].players.flatMap<[string, number, number]>((player, i) => player.ovr === starting[i]
        ? [] : [[player.name, player.ovr - starting[i], player.ovr]]);
      nhlAiMoves(paired, team, draw);
      paired.round += 1;
      fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
      historical.push({ round, wins: batch.myWins, losses: batch.myLosses, otLosses: batch.myOtLosses, changes,
        ...(batch.gameOutcomes ? { gameOutcomes: batch.gameOutcomes } : {}), ...(batch.injuryReport ? { injuryReport: batch.injuryReport } : {}) });
      expect(JSON.stringify(read().league)).toBe(JSON.stringify(paired));
      expect(read().roundHistory).toEqual({ team, season: league.season, rounds: historical });
      if (!changes.length) expect(roundResults().getByText('No rating changes this round.')).toBeVisible();
      moved += changes.length;
      overtimeLosses += batch.myOtLosses;
    }
    expect(uiDraws).toBe(serverDraws);
    expect(moved).toBeGreaterThan(0);
    expect(overtimeLosses).toBeGreaterThan(0);
    const held = localStorage.getItem(key);
    view.unmount();
    render(<NhlFrontOfficeBoard />);
    openRound();
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: '1' } });
    expect(roundResults().getByText('Rating changes are unavailable for this round.')).toBeVisible();
    expect(roundResults().getByText(`Won ${lastRound.wins} · Lost ${lastRound.losses} · OT losses ${lastRound.otLosses}`)).toBeVisible();
    const changed = historical.find(row => row.changes?.length)!;
    fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: String(changed.round) } });
    expect(shownRatings()).toEqual(ratingLines(changed.changes!));
    expect(localStorage.getItem(key)).toBe(held);
  });

  it('ignores stale or malformed optional receipts while opening the old save', () => {
    const league = fixture(4);
    const record = { team, season: league.season, round: 3, wins: 0, losses: 0, otLosses: 0, notes: ['Receipt fixture'] };
    for (const lastRound of [undefined, { ...record, team: 'NYR' }, { ...record, round: 2 }, { ...record, season: league.season - 1 },
      { ...record, otLosses: -1 }, { ...record, notes: [33] }]) {
      const raw = install(league, lastRound);
      const view = render(<NhlFrontOfficeBoard />);
      expect(screen.getByText('Play', { exact: true })).toBeVisible();
      expect(screen.queryByText('Receipt fixture')).toBeNull();
      expect(localStorage.getItem(key)).toBe(raw);
      view.unmount();
    }
  });

  it('rejects archive rows outside the current franchise season and keeps their original save bytes', () => {
    const league = fixture(4);
    const played = { round: 2, wins: 0, losses: 0, otLosses: 0, changes: [['Invalid fixture', 1, 70]] };
    for (const roundHistory of [
      { team: 'NYR', season: league.season, rounds: [played] },
      { team, season: league.season - 1, rounds: [played] },
      { team, season: league.season, rounds: [{ ...played, round: 4 }, { ...played, otLosses: -1 }] },
      { team, season: league.season, rounds: [played, played] },
    ]) {
      const raw = JSON.stringify({ ...JSON.parse(install(league)), roundHistory });
      localStorage.setItem(key, raw);
      const view = render(<NhlFrontOfficeBoard />);
      openRound();
      fireEvent.change(roundResults().getByRole('combobox', { name: 'Played round' }), { target: { value: '2' } });
      expect(roundResults().getByText('Results and rating changes are unavailable for this round.')).toBeVisible();
      expect(roundResults().queryByText('Invalid fixture')).toBeNull();
      expect(localStorage.getItem(key)).toBe(raw);
      view.unmount();
    }
  });
});

describe('NHL draft prospect access', () => {
  function draft(shortlist?: unknown) {
    const league = fixture(NHL_FO_ROUNDS);
    league.teams[team].picks = [1, 2];
    const draftClass: NhlProspect[] = Array.from({ length: 24 }, (_, i) => ({
      id: 'fixture-draft-' + i, name: 'Fixture Prospect ' + String(i + 1).padStart(2, '0'),
      pos: i >= 14 ? 'G' : 'W', age: 19, grade: 76, trueOvr: 86,
    }));
    // Legacy draft path takes the first five prospects not chosen by the user.
    delete league.draftAffordabilityVersion;
    const raw = JSON.stringify({ league, myTeam: team, phase: 'draft', titles: 0, seasonsPlayed: 1,
      draftClass, picksLeft: 2, draftBatchesLeft: 2, draftShortlist: shortlist });
    localStorage.setItem(key, raw);
    return { raw, draftClass };
  }
  const section = () => within(screen.getByRole('region', { name: 'Draft prospects' }));
  const filter = () => section().getByRole('combobox', { name: 'Filter prospects' });
  const pin = (n: string) => section().getByRole('button', { name: 'Shortlist Fixture Prospect ' + n });
  const choose = (n: string) => section().getByRole('button', { name: new RegExp('^Fixture Prospect ' + n) });

  it('finds a goalie beyond the old 14, shortlists across reload, then really drafts him', () => {
    const { raw, draftClass } = draft();
    let page = render(<NhlFrontOfficeBoard />);
    expect(section().getByRole('status')).toHaveTextContent('1 to 12 of 24');
    expect(section().queryByRole('button', { name: /^Fixture Prospect 23/ })).toBeNull();
    fireEvent.click(section().getByRole('button', { name: 'Next page' }));
    expect(section().getByRole('status')).toHaveTextContent('13 to 24 of 24');
    expect(choose('23')).toHaveTextContent('76');
    expect(choose('23')).not.toHaveTextContent('86');
    fireEvent.change(filter(), { target: { value: 'G' } });
    expect(section().getByRole('status')).toHaveTextContent('1 to 10 of 10');
    expect(section().queryByRole('button', { name: /^Fixture Prospect 02/ })).toBeNull();
    expect(localStorage.getItem(key)).toBe(raw);

    fireEvent.click(pin('23'));
    expect(read().draftShortlist).toEqual([draftClass[22].id]);
    expect(read().picksLeft).toBe(2);
    fireEvent.change(filter(), { target: { value: 'all' } });
    fireEvent.click(pin('01'));
    fireEvent.click(pin('02'));
    expect(pin('03')).toBeDisabled();
    const beforeReload = localStorage.getItem(key);
    page.unmount();
    page = render(<NhlFrontOfficeBoard />);
    expect(localStorage.getItem(key)).toBe(beforeReload);
    fireEvent.change(filter(), { target: { value: 'shortlist' } });
    expect(section().getByRole('status')).toHaveTextContent('1 to 3 of 3');
    expect(pin('23')).toHaveAttribute('aria-pressed', 'true');
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('draft choice preserved'));
    fireEvent.click(choose('23'));
    const saved = read();
    expect(saved.league.teams[team].players.find((player: { name: string }) => player.name === draftClass[22].name))
      .toMatchObject({ name: draftClass[22].name, pos: 'G', ovr: 86 });
    expect(saved.picksLeft).toBe(1);
    expect(saved.draftClass).toHaveLength(18);
    expect(saved.draftShortlist).toBeUndefined();
    expect(section().getByRole('status')).toHaveTextContent('Your shortlist is empty.');
    page.unmount();
  });

  it('ignores invalid pins and reports a refused write without moving a pick', () => {
    const { draftClass, raw } = draft(['unknown', false, 'fixture-draft-0', 'fixture-draft-0', 'fixture-draft-23']);
    render(<NhlFrontOfficeBoard />);
    fireEvent.change(filter(), { target: { value: 'shortlist' } });
    expect(section().getByRole('status')).toHaveTextContent('1 to 2 of 2');
    expect(pin('01')).toHaveAttribute('aria-pressed', 'true');
    expect(pin('24')).toHaveAttribute('aria-pressed', 'true');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('quota'); });
    fireEvent.click(pin('24'));
    expect(section().getByRole('alert')).toHaveTextContent('Could not save');
    expect(pin('24')).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(key)).toBe(raw);
    fireEvent.click(pin('24'));
    expect(read().draftShortlist).toEqual([draftClass[0].id]);
    expect(read().picksLeft).toBe(2);
    expect(section().queryByRole('alert')).toBeNull();
    expect(filter()).toHaveFocus();
  });
});
