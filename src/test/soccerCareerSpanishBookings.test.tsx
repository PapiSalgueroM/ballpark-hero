import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import SoccerSeasonCentre from '@/components/soccer-career/SoccerSeasonCentre';
import { FALLBACK_CLUBS, type CareerState, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';
import { LiveLeagueMatch } from '@/components/soccer-career/LiveLeagueMatch';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { CAREER_LOWER_CLUBS } from '@/data/soccerCareerLowerClubs';
import type { LiveMatch } from '@/lib/soccerCareerLiveMatch';
import type { PersonalDiscipline } from '@/lib/soccerCareerSpanishDiscipline';
import { historicalLaLigaMembers } from '@/lib/soccerCareerHistoricalLaLiga';
import {
  advancePlayedLeague, openPlayedLeague, playLeagueMinutes, playedLeagueView, readPlayedLeague,
  resolvePlayedLeagueGoal, settlePlayedLeagueTiebreak, type PlayedLeague, type PlayedLeagueInput,
} from '@/lib/soccerCareerPlayedLeague';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const club = 'Real Madrid';
function opening(): PlayedLeagueInput {
  return {
    league: 'La Liga', club, year: 2024, seed: 1, spanishCalendar: 'laliga-v1', spanishShots: 'laliga-1',
    members: historicalLaLigaMembers(2024, club)!.map(name => ({ club: name, strength: 70 })),
    player: { position: 'CB', goalShare: .05, assistShare: .06, appearances: Array(38).fill({ onAt: 1, offAt: 91 }) },
  };
}

function watch(record: PersonalDiscipline, offAt: number, lastLeagueGame = false) {
  vi.useFakeTimers();
  const match: LiveMatch = {
    fixture: 'live-cards', position: 'CB', home: true, opponent: 'Valencia', round: lastLeagueGame ? 38 : 10,
    startMinute: 28, goals: [], plays: [], appearance: record.suspended ? null : { onAt: 1, offAt },
    personalDiscipline: record, stop: null, spanishShots: 'laliga-1',
  };
  const result = render(<LiveLeagueMatch club={club} match={match} disabled={false} lastLeagueGame={lastLeagueGame}
    onAction={vi.fn()} keyMoment={() => null} />);
  const clock = () => Number(result.container.querySelector('[data-live-minute]')!.getAttribute('data-live-minute'));
  function jump(minute: number) {
    for (let i = 0; i < 45 && clock() < minute; i++) fireEvent.click(screen.getByText('Next event'));
    expect(clock()).toBe(minute);
  }
  return { jump, board: result.container };
}
const report = () => screen.getByRole('group', { name: 'Your match discipline' });

const open = (seed: number) => openPlayedLeague({ ...opening(), seed, spanishDiscipline: { v: 1 } })!;
const reload = (league: PlayedLeague) => readPlayedLeague(JSON.parse(JSON.stringify(league)))!;
const view = (league: PlayedLeague) => playedLeagueView(league)!;
const start = (league: PlayedLeague) => reload(playLeagueMinutes(league, { kind: 'kickoff', fixture: view(league).nextOwn!.id }));
const answer = (league: PlayedLeague) => reload(playLeagueMinutes(league, { kind: 'match-call', id: view(league).live!.stop!.id, choice: 'fast' }));
const whistle = (league: PlayedLeague) => reload(playLeagueMinutes(league, { kind: 'whistle', fixture: league.inPlay!.fixture }));

it('shows a dismissal in the same minute as a decision only once the decision is saved', () => {
  vi.useFakeTimers();
  const first = start(open(597));
  const before = view(first);
  expect(before.live).toMatchObject({ stop: { kind: 'duel', minute: 17 }, appearance: { offAt: 91 },
    personalDiscipline: { cards: [] } });
  const onLive = vi.fn();
  const board = render(<PlayedLeagueSeason view={before} disabled={false} onLive={onLive} />);
  for (let i = 0; i < 18 && !screen.queryByText(/Make your move/); i++) fireEvent.click(screen.getByText('Next event'));
  expect(screen.getByText('17′ · Make your move')).toBeVisible();
  expect(board.container).not.toHaveTextContent(/sent off|straight red|substituted/i);
  fireEvent.click(screen.getByText('Let it play'));
  const answered = answer(first);
  expect(onLive).toHaveBeenCalledWith({ kind: 'match-call', id: before.live!.stop!.id, choice: 'fast' });
  const after = view(answered);
  expect(after.live).toMatchObject({ startMinute: 17, stop: null, appearance: { offAt: 18 },
    personalDiscipline: { cards: [{ kind: 'red', minute: 17 }] } });
  board.rerender(<PlayedLeagueSeason view={after} disabled={false} onLive={onLive} />);
  expect(report()).toHaveTextContent('17′ Straight red · Sent off');
  expect(screen.getByText('CB · Sent off')).toBeVisible();
  expect(screen.queryByText(/Make your move/)).toBeNull();
  board.unmount();
  render(<PlayedLeagueSeason view={view(reload(answered))} disabled={false} onLive={onLive} />);
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '17');
  expect(within(screen.getByRole('list')).getAllByText('Straight red. You’re off.')).toHaveLength(1);
  expect(view(whistle(answered)).discipline).toEqual({ yellowCards: 0, redCards: 1, cycle: 0, suspensions: 0 });
});

it('leaves the later goal in the score but removes the assist after the player went off', () => {
  const before = advancePlayedLeague(openPlayedLeague({ ...opening(), seed: 553 })!).rounds[0];
  expect(before.goals[0]).toEqual({ minute: 63, side: 'away', credit: 'assist' });
  const base = open(553);
  const first = start(base);
  expect(view(first).live).toMatchObject({ stop: { minute: 13 }, appearance: { offAt: 91 }, personalDiscipline: { cards: [] } });
  const next = answer(first);
  expect(view(next).live).toMatchObject({ stop: null, appearance: { offAt: 36 },
    personalDiscipline: { cards: [{ kind: 'red', minute: 35 }] } });
  for (const league of [whistle(next), reload(advancePlayedLeague(base))]) {
    expect(league.rounds[0].scores).toEqual(before.scores);
    expect(league.rounds[0].goals).toEqual([{ minute: 63, side: 'away' }, ...before.goals.slice(1)]);
    expect(view(league).stats).toMatchObject({ apps: 1, assists: 0 });
    expect(view(league).nextOwn?.personalDiscipline).toMatchObject({ suspended: 'red', cards: [] });
  }
});

it('keeps the second caution hidden through a live pause and counts both yellows outside the cycle', () => {
  const league = start(open(182));
  expect(view(league).live).toMatchObject({ stop: { minute: 32 }, appearance: { offAt: 91 },
    personalDiscipline: { cards: [{ minute: 16, kind: 'yellow' }] } });
  const after = view(whistle(answer(league)));
  expect(after.discipline).toEqual({ yellowCards: 2, redCards: 1, cycle: 0, suspensions: 0 });
  expect(after.nextOwn?.personalDiscipline?.suspended).toBe('second-yellow');
  render(<PlayedLeagueSeason view={after} disabled={false} />);
  expect(screen.getByText('16′ Yellow card · 45′ Second yellow · Sent off')).toBeVisible();
  expect(screen.getByText('You’re suspended for two yellows in one game.')).toBeVisible();
  expect(screen.getByText(/Your La Liga cards/)).toHaveTextContent('2 yellow · 1 red');
});

it('follows the warning, fifth yellow, missed match and return through a saved season replay', () => {
  let league = open(2);
  for (let i = 0; i < 8; i++) league = advancePlayedLeague(league);
  const onLive = vi.fn();
  const before = view(reload(league));
  expect(before.nextOwn?.personalDiscipline).toEqual({ yellowsBefore: 4, cards: [] });
  expect(before.rounds.slice(9).flatMap(r => r.matches).every(m => !m.personalDiscipline)).toBe(true);
  const board = render(<PlayedLeagueSeason view={before} disabled={false} onLive={onLive} />);
  expect(screen.getByText('Four yellows. One more means a league ban.')).toBeVisible();
  const fifth = reload(advancePlayedLeague(league));
  const ban = view(fifth);
  expect(ban.discipline).toEqual({ yellowCards: 5, redCards: 0, suspensions: 0, cycle: 0 });
  const onAdvance = vi.fn();
  board.rerender(<PlayedLeagueSeason view={ban} disabled={false} onLive={onLive} onAdvance={onAdvance} onNextDecision={vi.fn()} />);
  expect(screen.getByText('Fifth yellow. You miss the next league game.')).toBeVisible();
  expect(screen.getByText('You’re suspended for five league yellows.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Play to next decision' })).toHaveAccessibleDescription(/pick up a ban or serve it/);
  expect(screen.queryByText(/Play 90 minutes/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Sim matchday' }));
  expect(onAdvance).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Watch 90 minutes' }));
  expect(onLive).toHaveBeenCalledWith({ kind: 'kickoff', fixture: ban.nextOwn!.id });
  const watchOnly = start(fifth);
  expect(view(watchOnly).live).toMatchObject({ appearance: null, stop: null });
  const served = whistle(watchOnly);
  const back = view(served);
  expect(back.discipline).toEqual({ yellowCards: 5, redCards: 0, suspensions: 1, cycle: 0 });
  expect(back.stats.apps).toBe(9);
  expect(back.nextOwn?.personalDiscipline).toEqual({ yellowsBefore: 0, cards: [], back: true });
  board.rerender(<PlayedLeagueSeason view={back} disabled={false} onLive={onLive} />);
  expect(screen.getByText('Ban served. The coach still picks the squad.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Play 90 minutes' })).toBeEnabled();
  board.unmount();
  const replay = view(reload(served));
  const raw = JSON.stringify(replay);
  render(<PlayedLeagueSeason view={replay} disabled={false} readOnly />);
  expect(screen.getByText(/1 game missed through suspension/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Fixtures' }));
  fireEvent.click(screen.getByText('Your match report'));
  expect(report()).toHaveTextContent('You missed this game for five league yellows.');
  expect(screen.queryByText(/Match rating/)).toBeNull();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '9' } });
  expect(report()).toHaveTextContent('Fifth yellow. You miss the next league game.');
  expect(JSON.stringify(replay)).toBe(raw);
});

it('distinguishes serving a ban from missing selection after a move to Segunda', () => {
  const members = CAREER_LOWER_CLUBS['Segunda Division'].map(name => ({ club: name, strength: 60 }));
  const base = openPlayedLeague({ league: 'Segunda Division', year: 2026, club: members[0].club, members, seed: 1,
    spanishDiscipline: { v: 1, openingBan: 'second-yellow' },
    player: { ...opening().player, appearances: Array(38).fill(null) } })!;
  const board = render(<PlayedLeagueSeason view={view(base)} disabled={false} onLive={vi.fn()} />);
  expect(report()).toHaveTextContent('You’re suspended for two yellows in one game.');
  expect(screen.queryByText(/Your La Liga cards/)).toBeNull();
  const served = reload(advancePlayedLeague(base));
  board.rerender(<PlayedLeagueSeason view={view(served)} disabled={false} />);
  expect(screen.getByText('Ban served. The coach still picks the squad.')).toBeVisible();
  const missed = view(reload(advancePlayedLeague(served)));
  expect(missed.stats.apps).toBe(0);
  expect(missed.discipline?.suspensions).toBe(1);
  board.rerender(<PlayedLeagueSeason view={missed} disabled={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Fixtures' }));
  fireEvent.click(screen.getByText('Your match report'));
  expect(report()).toHaveTextContent('Ban served.');
  expect(screen.getByText('You did not make an appearance.')).toBeVisible();
  expect(screen.queryByText(/suspended|missed this game/i)).toBeNull();
});

it('waits for each caution, then shows the dismissal without reporting a substitution', () => {
  const { jump, board } = watch({ yellowsBefore: 3, cards: [
    { minute: 29, kind: 'yellow' }, { minute: 31, kind: 'second-yellow' },
  ] }, 32);
  expect(board).toHaveTextContent('CB · On the pitch');
  expect(board).not.toHaveTextContent(/yellow|sent off|substituted/i);
  jump(29);
  expect(report()).toHaveTextContent('29′ Yellow card');
  expect(board).toHaveTextContent('Cards this match -0.3. Your yellow cost 0.3.');
  expect(report()).toHaveTextContent('One more means a league ban');
  expect(board).not.toHaveTextContent(/second yellow|sent off|substituted/i);
  jump(31);
  expect(report()).toHaveTextContent('29′ Yellow card · 31′ Second yellow · Sent off');
  expect(board).toHaveTextContent('Cards this match -1.8. Your first yellow cost 0.3 and the second cost 1.5.');
  expect(report()).toHaveTextContent('neither counts toward five');
  expect(board).toHaveTextContent('CB · Sent off');
  expect(within(screen.getByRole('list')).getByText('Second yellow. You’re off.')).toBeVisible();
  jump(45);
  expect(board).not.toHaveTextContent(/substituted|come off the pitch|one more/i);
  expect(board).toHaveTextContent('31 min played');
  expect(board).not.toHaveTextContent('Team cards');
});

it('distinguishes a last-day straight red from a regular substitution without promising next season’s ban length', () => {
  const { jump, board } = watch({ yellowsBefore: 0, cards: [{ minute: 29, kind: 'red' }] }, 30, true);
  expect(board).not.toHaveTextContent(/straight red|sent off/i);
  jump(29);
  expect(report()).toHaveTextContent('29′ Straight red · Sent off');
  expect(board).not.toHaveTextContent(/miss the next league game/i);
  jump(45);
  expect(board).not.toHaveTextContent(/substituted|come off the pitch/i);
});

it('does not warn about suspension for a fifth yellow on the last day', () => {
  const { jump, board } = watch({ yellowsBefore: 4, cards: [{ minute: 29, kind: 'yellow' }] }, 91, true);
  expect(board).not.toHaveTextContent(/one more|fifth yellow/i);
  jump(29);
  expect(report()).toHaveTextContent('Fifth yellow. It’s the last day, so there’s no ban.');
  expect(board).not.toHaveTextContent(/miss the next league game/i);
});

it('keeps a regular substitution and a fifth caution separate', () => {
  const { jump, board } = watch({ yellowsBefore: 4, cards: [{ minute: 29, kind: 'yellow' }] }, 32);
  expect(report()).toHaveTextContent('Four yellows. One more means a league ban.');
  expect(board).not.toHaveTextContent(/fifth yellow/i);
  jump(29);
  expect(report()).toHaveTextContent('Fifth yellow.');
  jump(32);
  expect(board).toHaveTextContent('CB · Substituted');
  expect(board).toHaveTextContent('You come off the pitch.');
  expect(board).not.toHaveTextContent(/sent off/i);
});

it.each([
  ['red', 'a straight red'], ['second-yellow', 'two yellows in one game'], ['five-yellows', 'five league yellows'],
] as const)('explains a %s ban while watching from the stands', (suspended, reason) => {
  const { board } = watch({ suspended, yellowsBefore: 0, cards: [] }, 91);
  expect(report()).toHaveTextContent('You’re suspended for ' + reason);
  expect(board).toHaveTextContent('CB · Suspended');
  expect(board).toHaveTextContent('Following from the stands');
  expect(board.querySelector('[data-live-rating]')).toHaveTextContent('N/A');
  expect(board.querySelector('[data-live-duel]')).toBeNull();
});

it('does not infer player bookings or bans from an older La Liga save', () => {
  const view = playedLeagueView(openPlayedLeague(opening())!)!;
  render(<PlayedLeagueSeason view={view} disabled={false} onLive={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Play 90 minutes' })).toBeEnabled();
  expect(screen.queryByText(/Your La Liga cards/)).toBeNull();
  expect(screen.queryByRole('group', { name: 'Your match discipline' })).toBeNull();
});

function centre(row: SeasonRecord) {
  const career = {
    playerName: 'Test player', nationality: 'Spain', position: 'CB', seasons: [row], awards: [], events: [],
    overall: 85, age: row.age, currentClub: row.club, currentClubCountry: row.clubCountry, currentClubTier: row.clubTier,
    phase: 'season_summary', pendingSummary: row, pendingBallonDor: null, lastUCLResult: null,
    phone: { world: { year: row.year, leagues: {}, ucl: '' } },
  } as unknown as CareerState;
  return render(<MemoryRouter>
    <SoccerSeasonCentre career={career} clubs={FALLBACK_CLUBS} row={row} mode="watch" onClose={() => {}} />
  </MemoryRouter>);
}

it('keeps recorded league cards out of cups and counts separately served club sanctions once', () => {
  let playedLeague = open(2);
  for (let i = 0; i < 50; i++) {
    const day = view(playedLeague);
    if (day.state === 'finished') break;
    playedLeague = day.pending ? resolvePlayedLeagueGoal(playedLeague, day.pending.id, 'fast')
      : day.tiebreak ? settlePlayedLeagueTiebreak(playedLeague, day.tiebreak.id) : advancePlayedLeague(playedLeague);
  }
  const { discipline, stats, ownPlace, state } = view(playedLeague);
  expect(state).toBe('finished');
  const { yellowCards, redCards, suspensions } = discipline!;
  expect(suspensions).toBeGreaterThan(0);
  const row: SeasonRecord = {
    ...cupSeason, year: 2024, club, clubCountry: 'Spain', domesticCup: false, cupRun: undefined,
    leagueTitle: ownPlace === 1, leagueFinish: ownPlace!, leagueSize: 20, leagueApps: stats.apps, apps: stats.apps + 4,
    goals: stats.goals, assists: stats.assists, cleanSheets: stats.cleanSheets,
    playedLeague, playedSpanishShotsSeal: playedLeague.spanishShotsSeal,
    playedSpanishDisciplineSeal: playedLeague.spanishDisciplineSeal,
    yellowCards, redCards, suspensionMatches: 2, leagueSuspensions: suspensions,
  };
  const board = centre(row);
  const notes = screen.getByRole('group', { name: 'Season discipline' });
  expect(notes).toHaveTextContent('Cards cover La Liga only. Cup cards aren’t recorded.');
  expect(notes).toHaveTextContent((suspensions + 2) + ' club matches missed through suspension.');
  expect(screen.getByText(/Your La Liga cards/)).toHaveTextContent(yellowCards + ' yellow · ' + redCards + ' red');
  board.unmount();
  centre({ ...row, playedLeague: undefined });
  expect(screen.getByText('League season unavailable')).toBeVisible();
  expect(screen.queryByText(/Straight to the/)).toBeNull();
});

it.each([undefined, 1])('keeps simulated cards in all competitions with %s league bans', leagueSuspensions => {
  localStorage.setItem('seasonCentre:help', '1');
  centre({ ...cupSeason, club, clubCountry: 'Spain', year: 2024, domesticCup: false, cupRun: undefined,
    leagueFinish: 1, leagueSize: 20, leagueTitle: true, suspensionMatches: 1, leagueSuspensions });
  fireEvent.click(screen.getByText(/Straight to the/));
  expect(screen.getByText(/Discipline: /)).toHaveTextContent('2 yellow cards in all competitions.');
  expect(screen.getByText(leagueSuspensions ? '2 club matches missed through suspension.'
    : '1 club match missed through suspension.')).toBeVisible();
  expect(screen.queryByText(/Cards cover La Liga only/)).toBeNull();
  localStorage.removeItem('seasonCentre:help');
});
