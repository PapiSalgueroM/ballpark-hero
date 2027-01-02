import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { CoppaMatchday } from '@/components/soccer-career/CoppaMatchday';
import { LiveLeagueMatch } from '@/components/soccer-career/LiveLeagueMatch';
import { PersonalBookings, PersonalCardSummary } from '@/components/soccer-career/PersonalBookings';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import SoccerSeasonCentre from '@/components/soccer-career/SoccerSeasonCentre';
import { CAREER_LOWER_CLUBS } from '@/data/soccerCareerLowerClubs';
import { coppaSession, readCoppa } from '@/lib/soccerCareerCoppa';
import { updateCoppa, type CoppaProgress } from '@/lib/soccerCareerCoppaMatch';
import { FALLBACK_CLUBS, readCareerPlayedLeague, type CareerState, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { historicalLigue1Members } from '@/lib/soccerCareerHistoricalLigue1';
import { historicalSerieAMembers } from '@/lib/soccerCareerHistoricalSerieA';
import type { LiveMatch } from '@/lib/soccerCareerLiveMatch';
import { leagueAbsences, type PersonalDiscipline, type TransferredBan } from '@/lib/soccerCareerPersonalDiscipline';
import {
  advancePlayedLeague, openPlayedLeague, playedLeagueView, readPlayedLeague, resolvePlayedLeagueGoal,
  settlePlayedLeagueTiebreak, type PlayedLeague, type PlayedLeagueInput,
} from '@/lib/soccerCareerPlayedLeague';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const club = 'Inter Milan';
const view = (league: PlayedLeague) => playedLeagueView(league)!;
const reload = (league: PlayedLeague) => readPlayedLeague(JSON.parse(JSON.stringify(league)))!;
const report = () => screen.getByRole('group', { name: 'Your match discipline' });

function opening(seed: number): PlayedLeagueInput {
  return {
    league: 'Serie A', club, year: 2024, seed, italianCalendar: 'serie-a-v1', italianModel: 'serie-a-modern-v1',
    italianDiscipline: { v: 1 },
    members: historicalSerieAMembers(2024, club)!.map(name => ({ club: name, strength: 70 })),
    player: { position: 'CB', goalShare: .05, assistShare: .35, appearances: Array(38).fill({ onAt: 1, offAt: 91 }) },
  };
}

it('preserves a Coppa assist and leaves a league ban to be served in Serie A', () => {
  const progress: CoppaProgress = { plan: { injuryStart: 0, injuryLength: 0, unavailable: 0 }, entries: [] };
  let ledger = openPlayedLeague(opening(96))!;
  for (let n = 0; n < 15; n++) ledger = advancePlayedLeague(ledger);
  ledger = reload(ledger);
  const league = view(ledger);
  expect(league.nextOwn?.personalDiscipline?.suspended).toBe('red');
  expect(league.discipline).toMatchObject({ yellowCards: 4, redCards: 1, suspensions: 0, cycle: 4 });
  const due = coppaSession(ledger, progress)!;
  const fixture = due.view!.day.fixture;
  expect(due.view?.day).toMatchObject({ opponent: 'Udinese', afterLeague: 15, role: 'Starter' });
  const onAction = vi.fn();
  const board = render(<CoppaMatchday view={{ ...league, coppaMatch: due.view, coppa: due.board }}
    disabled={false} onAction={onAction} />);
  expect(screen.getByText(/This cup game doesn’t count/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Play match' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Sim match' }));
  expect(onAction).toHaveBeenCalledWith({ kind: 'sim', fixture });
  const after = updateCoppa(progress, due.view!, { kind: 'sim', fixture }, due.ready)!;
  const cup = coppaSession(ledger, after)!;
  expect(cup.marks[0]).toMatchObject({ assists: 1, minutes: 82 });
  expect(cup.view?.review?.sheet).not.toHaveProperty('personalDiscipline');
  board.rerender(<CoppaMatchday view={{ ...league, coppaMatch: cup.view, coppa: cup.board }}
    disabled={false} onAction={onAction} />);
  expect(screen.getByText(/0 goals · 1 assist/)).toBeVisible();
  expect(screen.getByText(/You still miss the next Serie A game/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Back to Serie A' }));
  expect(onAction).toHaveBeenLastCalledWith({ kind: 'continue', fixture });
  expect(view(reload(ledger))).toEqual(league);
  const served = view(reload(advancePlayedLeague(ledger)));
  expect(served.stats).toEqual(league.stats);
  expect(served.discipline).toMatchObject({ suspensions: 1, cycle: 4 });
  board.rerender(<PlayedLeagueSeason view={served} disabled={false} onLive={vi.fn()} />);
  expect(screen.getByText('Ban served. The coach still picks the squad.')).toBeVisible();
  expect(screen.getByText('4 of 5 yellows. One more means a league ban.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Play 90 minutes' })).toBeEnabled();
});

it('serves a carried league ban in Serie B without inventing a Serie A tally', () => {
  const members = CAREER_LOWER_CLUBS['Serie B'].map(name => ({ club: name, strength: 60 }));
  const base = openPlayedLeague({ league: 'Serie B', year: 2026, club: members[0].club, members, seed: 1,
    italianDiscipline: { v: 1, openingBan: 'accumulation' },
    player: { ...opening(1).player, appearances: Array(38).fill(null) } })!;
  const board = render(<PlayedLeagueSeason view={view(base)} disabled={false} onLive={vi.fn()} />);
  expect(report()).toHaveTextContent('You’re suspended for reaching the league’s yellow card limit.');
  expect(screen.queryByText(/Your Serie A cards/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Watch 90 minutes' })).toBeEnabled();
  const served = view(reload(advancePlayedLeague(base)));
  board.rerender(<PlayedLeagueSeason view={served} disabled={false} onLive={vi.fn()} />);
  expect(screen.getByText('Ban served. The coach still picks the squad.')).toBeVisible();
  expect(screen.queryByText(/Your Serie A cards/)).toBeNull();
});

it.each([5, 5, 4, 3, 2, 1, 1].map((threshold, cycles) => ({ cycles, threshold })))(
  'uses the $threshold-card limit after $cycles completed cycles, including the last day', ({ threshold, cycles }) => {
    const italy = { threshold, cycles };
    const record: PersonalDiscipline = { italy, yellowsBefore: threshold - 1, cards: [{ kind: 'yellow', minute: 62 }] };
    const board = render(<PersonalBookings record={record} when="preview" lastGame />);
    expect(report()).toHaveTextContent(threshold === 1 ? 'Your next yellow means a league ban.'
      : `${threshold - 1} of ${threshold} yellows. One more means a league ban.`);
    board.rerender(<PersonalBookings record={record} when={61} lastGame />);
    expect(report()).not.toHaveTextContent(/62′|next season/);
    board.rerender(<PersonalBookings record={record} when={62} lastGame />);
    expect(report()).toHaveTextContent('62′ Yellow card');
    expect(report()).toHaveTextContent('If it stands, you miss your next league game.');
    board.rerender(<PersonalBookings record={record} when="report" lastGame />);
    expect(report()).toHaveTextContent('The ban carries into next season.');
    expect(report()).not.toHaveTextContent(/no ban/);
  });

it('updates the live count at the incident minute and leaves two cautions out of the league limit', () => {
  vi.useFakeTimers();
  const match: LiveMatch = {
    fixture: 'serie-a-bookings', home: true, position: 'CB', opponent: 'Roma', round: 30, startMinute: 68,
    appearance: { onAt: 1, offAt: 71 }, goals: [], stop: null, plays: [], italianModel: 'serie-a-modern-v1',
    personalDiscipline: { italy: { cycles: 2, threshold: 4 }, yellowsBefore: 3,
      cards: [{ minute: 69, kind: 'yellow' }, { minute: 70, kind: 'second-yellow' }] },
  };
  const board = render(<LiveLeagueMatch match={match} club={club} disabled={false} keyMoment={() => null} onAction={vi.fn()} />);
  expect(report()).toHaveTextContent('3 of 4 yellows.');
  expect(board.container).not.toHaveTextContent(/second yellow|sent off|substituted/i);
  fireEvent.click(screen.getByText('Next event'));
  expect(report()).toHaveTextContent('4 of 4 league yellows.');
  expect(board.container).not.toHaveTextContent(/second yellow|sent off|substituted/i);
  fireEvent.click(screen.getByText('Next event'));
  expect(report()).toHaveTextContent('70′ Second yellow · Sent off');
  expect(report()).toHaveTextContent('neither counts toward the league limit');
  expect(report()).not.toHaveTextContent(/4 of 4|toward five/);
  expect(screen.getByText('CB · Sent off')).toBeVisible();
  expect(board.container).toHaveTextContent('Cards this match -1.8.');
  expect(within(screen.getByRole('list')).getByText('Second yellow. You’re off.')).toBeVisible();
});

it.each([
  [2005, 3, 10, '4, 8, 11 and 13'],
  [2008, 4, 11, '4, 8, 12, 15 and 17'],
  [2015, 5, 14, '5, 10, 15, 19, 22 and 24'],
  [2019, 4, 13, '5, 10, 14, 17 and 19'],
] as const)('uses the %i rules, keeping season totals separate from the current warning count', (era, threshold, yellowCards, limits) => {
  const totals = { yellowCards, redCards: 0, cycle: threshold - 1, suspensions: 2, italy: { era, threshold, cycles: 2 } };
  render(<PersonalCardSummary totals={totals} />);
  const summary = screen.getByText(/Your Serie A cards/);
  expect(summary).toHaveTextContent(yellowCards + ' yellow · 0 red');
  expect(summary).toHaveTextContent(`2 games missed through suspension · ${threshold - 1} of ${threshold} yellows`);
  fireEvent.click(summary);
  expect(screen.getByText(/You miss a game at/)).toHaveTextContent('at ' + limits + ' league yellows.');
  expect(summary).not.toHaveTextContent(/La Liga/);
});

it.each([
  ['Italy', 'accumulation', 'reaching the league’s yellow card limit'],
  ['Italy', 'red', 'a straight red'],
  ['Spain', 'second-yellow', 'two yellows in one game'],
] as const)('names the old league on a ban from %s for %s', (transferredFrom, suspended, reason) => {
  const record: PersonalDiscipline = { transferredFrom, suspended, cards: [], yellowsBefore: 0 };
  const board = render(<PersonalBookings record={record} when="preview" lastGame={false} />);
  expect(report()).toHaveTextContent(`You’re suspended for ${reason} in ${transferredFrom}.`);
  expect(report()).toHaveTextContent('Your ban followed you to your new league.');
  expect(report()).not.toHaveTextContent('five league yellows');
  board.rerender(<PersonalBookings record={record} when="report" lastGame={false} />);
  expect(report()).toHaveTextContent(`You missed this game for ${reason} in ${transferredFrom}.`);
});

function centre(row: SeasonRecord) {
  const career = {
    playerName: 'Test player', nationality: 'Italy', position: 'CB', seasons: [row], awards: [], events: [],
    overall: 85, age: row.age, currentClub: row.club, currentClubCountry: row.clubCountry, currentClubTier: row.clubTier,
    phase: 'season_summary', pendingSummary: row, pendingBallonDor: null, lastUCLResult: null,
    phone: { world: { year: row.year, leagues: {}, ucl: '' } },
  } as unknown as CareerState;
  return render(<MemoryRouter>
    <SoccerSeasonCentre career={career} clubs={FALLBACK_CLUBS} row={row} mode="watch" onClose={() => {}} />
  </MemoryRouter>);
}

function finish(ledger: PlayedLeague, progress?: CoppaProgress) {
  let playedLeague = ledger;
  for (let i = 0; i < 60; i++) {
    if (progress) {
      const cup = coppaSession(playedLeague, progress)!;
      if (cup.view?.due) {
        progress = updateCoppa(progress, cup.view, {
          kind: cup.view.review ? 'continue' : 'sim', fixture: cup.view.day.fixture,
        }, cup.ready)!;
        continue;
      }
    }
    const day = view(playedLeague);
    if (day.state === 'finished') break;
    playedLeague = day.pending ? resolvePlayedLeagueGoal(playedLeague, day.pending.id, 'fast')
      : day.tiebreak ? settlePlayedLeagueTiebreak(playedLeague, day.tiebreak.id) : advancePlayedLeague(playedLeague);
  }
  expect(view(playedLeague).state).toBe('finished');
  return { playedLeague: reload(playedLeague), progress };
}

it.each([
  [club, 38, 37], [club, 38, 36],
  ['PSG', 34, 33], ['PSG', 34, 32],
] as const)('reopens the cup for %s after a transferred ban over %i rounds with %i planned games', (team, rounds, planned) => {
  const italy = team === club;
  // PSG were still in the 2024/25 draw. They missed the last 16 in 2025/26.
  const year = italy ? 2025 : 2024;
  const names = italy ? historicalSerieAMembers(year, team)! : historicalLigue1Members(year, team)!;
  const transferredBan: TransferredBan = italy ? { origin: 'Spain', reason: 'red' } : { origin: 'Italy', reason: 'accumulation' };
  const injuryWeeks = 2;
  const { firstFit, injuryLength, unavailable } = leagueAbsences(rounds, planned, { injuryWeeks }, transferredBan);
  expect({ firstFit, injuryLength, unavailable }).toEqual({ firstFit: 1, injuryLength: rounds - planned - 1, unavailable: 0 });
  const plan = { injuryStart: firstFit + 4, injuryLength, unavailable };
  const appearances = Array.from({ length: rounds }, (_, i) =>
    i === 0 || (i === 5 && planned === rounds - 2) ? null : { onAt: 1, offAt: 91 });
  const ledger = openPlayedLeague({
    year, club: team, seed: 1, transferredBan, members: names.map(club => ({ club, strength: 65 })),
    player: { ...opening(1).player, appearances },
    ...(italy ? { league: 'Serie A', italianCalendar: 'serie-a-v1', italianModel: 'serie-a-modern-v1', italianDiscipline: { v: 1 } }
      : { league: 'Ligue 1', frenchCalendar: 'ligue-1-v1' }),
  })!;
  expect(ledger.player.appearances.filter(Boolean)).toHaveLength(planned);
  expect(view(ledger).nextOwn?.personalDiscipline?.suspended).toBe(transferredBan.reason);
  expect(coppaSession(ledger, { plan: { ...plan, injuryStart: 0 }, entries: [] })).toBeNull();
  const { playedLeague, progress } = finish(ledger, { plan, entries: [] });
  const { run, marks } = coppaSession(playedLeague, progress!)!;
  expect(run?.cup).toBe(italy ? 'Coppa Italia' : 'Coupe de France');
  expect(marks.length).toBeGreaterThan(0);
  const { stats } = view(playedLeague);
  const row = {
    year, club: team, injuryWeeks, playedLeague, cupRun: run, domesticCup: run!.coppa!.champion === team,
    leagueApps: stats.apps, apps: stats.apps + marks.length, cleanSheets: stats.cleanSheets + marks.filter(m => m.clean).length,
    goals: stats.goals + marks.reduce((sum, m) => sum + m.scored, 0),
    assists: stats.assists + marks.reduce((sum, m) => sum + m.assists, 0),
  };
  const archive = JSON.parse(JSON.stringify(row));
  expect(readCoppa(archive)).toEqual(run);
  archive.cupRun.coppa.record.plan.injuryLength = injuryLength ? 0 : 1;
  expect(readCoppa(archive)).toBeNull();
});

it('keeps an Italian ban visible after moving to France without assigning Italian cards to the new league', () => {
  const members = historicalLigue1Members(2025, 'PSG')!.map(name => ({ club: name, strength: 60 }));
  const opener = openPlayedLeague({ league: 'Ligue 1', year: 2025, club: 'PSG', members, seed: 1, frenchCalendar: 'ligue-1-v1',
    transferredBan: { origin: 'Italy', reason: 'accumulation' },
    player: { ...opening(1).player, appearances: [null, ...Array(33).fill({ onAt: 1, offAt: 91 })] } })!;
  const start = render(<PlayedLeagueSeason view={view(reload(opener))} disabled={false} onLive={vi.fn()} />);
  expect(report()).toHaveTextContent('You’re suspended for reaching the league’s yellow card limit in Italy.');
  expect(screen.getByRole('button', { name: 'Watch 90 minutes' })).toBeEnabled();
  const served = reload(advancePlayedLeague(opener));
  start.rerender(<PlayedLeagueSeason view={view(served)} disabled={false} onLive={vi.fn()} />);
  expect(screen.getByText('Ban served. The coach still picks the squad.')).toBeVisible();
  start.unmount();
  const { playedLeague } = finish(served);
  const { stats, ownPlace, discipline } = view(playedLeague);
  expect(discipline).toBeUndefined();
  expect(stats.apps).toBe(33);
  const row: SeasonRecord = { ...cupSeason, year: 2025, club: opener.club, clubCountry: 'France', domesticCup: false, cupRun: undefined,
    leagueTitle: ownPlace === 1, leagueFinish: ownPlace!, leagueSize: 18, leagueApps: stats.apps, apps: stats.apps,
    goals: stats.goals, assists: stats.assists, cleanSheets: stats.cleanSheets,
    playedLeague, transferredBan: playedLeague.transferredBan, suspensionMatches: 0, leagueSuspensions: 1 };
  expect(readCareerPlayedLeague(row)).toEqual(playedLeague);
  for (const change of [{ apps: 0 }, { goals: 0 }, { assists: 0 }, { cleanSheets: 0 }, { servedItalianBan: 'red' }] as const) {
    expect(readCareerPlayedLeague({ ...row, ...change })).toBeNull();
  }
  centre(row);
  const notes = screen.getByRole('group', { name: 'Season discipline' });
  expect(notes).toHaveTextContent('You served a ban from Italy in your first league game.');
  expect(notes).toHaveTextContent('1 club match missed through suspension.');
  expect(screen.queryByText(/Your Serie A cards|Cards cover/)).toBeNull();
});

it('replays the red, counts only served suspensions and keeps cup games out of the season card tally', () => {
  const { playedLeague } = finish(openPlayedLeague(opening(96))!);
  const { discipline, stats, ownPlace, state } = view(reload(playedLeague));
  expect(state).toBe('finished');
  const { yellowCards, redCards, suspensions } = discipline!;
  expect(suspensions).toBe(2);
  const row: SeasonRecord = {
    ...cupSeason, year: 2024, club, clubCountry: 'Italy', domesticCup: false, cupRun: undefined,
    leagueTitle: ownPlace === 1, leagueFinish: ownPlace!, leagueSize: 20, leagueApps: stats.apps, apps: stats.apps + 4,
    goals: stats.goals, assists: stats.assists, cleanSheets: stats.cleanSheets,
    playedLeague, playedItalianModelSeal: playedLeague.italianModelSeal,
    playedItalianDisciplineSeal: playedLeague.italianDisciplineSeal,
    yellowCards, redCards, suspensionMatches: 2, leagueSuspensions: suspensions,
  };
  const board = centre(row);
  const notes = screen.getByRole('group', { name: 'Season discipline' });
  expect(notes).toHaveTextContent('Cards cover Serie A only. Cup cards aren’t recorded.');
  expect(notes).toHaveTextContent('4 club matches missed through suspension.');
  expect(screen.getByText(/Your Serie A cards/)).toHaveTextContent(yellowCards + ' yellow · ' + redCards + ' red');
  fireEvent.click(screen.getByRole('button', { name: 'Fixtures' }));
  fireEvent.click(screen.getByText('Your match report'));
  expect(report()).toHaveTextContent('The ban carries into next season.');
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '15' } });
  expect(report()).toHaveTextContent('88′ Straight red · Sent off');
  board.unmount();
  centre({ ...row, playedLeague: undefined });
  expect(screen.getByText('League season unavailable')).toBeVisible();
  expect(screen.queryByText(/Straight to the/)).toBeNull();
});

it('leaves older Serie A saves untouched', () => {
  const legacy = openPlayedLeague({ ...opening(2), italianDiscipline: undefined })!;
  expect(view(reload(legacy)).discipline).toBeUndefined();
  render(<PlayedLeagueSeason view={view(legacy)} disabled={false} onLive={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Play 90 minutes' })).toBeEnabled();
  expect(screen.queryByText(/Your Serie A cards/)).toBeNull();
  expect(screen.queryByRole('group', { name: 'Your match discipline' })).toBeNull();
});
