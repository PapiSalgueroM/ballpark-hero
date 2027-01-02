import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { TeamCardReport } from '@/components/soccer-career/LeagueCards';
import { LiveLeagueMatch } from '@/components/soccer-career/LiveLeagueMatch';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { cardsThroughMinute, frenchCardTimeline, type TeamCard } from '@/lib/soccerCareerFrenchDiscipline';
import { advancePlayedLeague, openPlayedLeague, playLeagueMinutes, playedLeagueView, readPlayedLeague,
  type PlayedLeague, type PlayedLeagueInput } from '@/lib/soccerCareerPlayedLeague';
import calendar from '@/data/frenchCareerCalendar2015.json';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

function opening(seed: number, starter = true): PlayedLeagueInput {
  return { year: 2015, seed, club: 'Nantes', league: 'Ligue 1', frenchCalendar: 'ligue-1-v1', frenchDiscipline: 1,
    members: calendar[2015].clubs.map(club => ({ club, strength: 61 })),
    player: { position: 'ST', goalShare: .2, assistShare: .2, appearances: Array(38).fill(starter ? { onAt: 1, offAt: 91 } : null) } };
}
const reload = (s: PlayedLeague) => readPlayedLeague(JSON.parse(JSON.stringify(s)))!;
const view = (s: PlayedLeague) => playedLeagueView(s)!;
const kick = (s: PlayedLeague) => playLeagueMinutes(s, { kind: 'kickoff', fixture: view(s).nextOwn!.id });
const finish = (s: PlayedLeague) => playLeagueMinutes(s, { kind: 'whistle', fixture: s.inPlay!.fixture });
const empty = { home: { yellow: 0, red: 0 }, away: { yellow: 0, red: 0 } };

it('does not consume the career stream or change a saved team total', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('Global RNG used'); });
  const totals = { home: { yellow: 6, red: 2 }, away: { yellow: 7, red: 1 } };
  const cards = frenchCardTimeline('match-a', totals);
  expect(cards).toHaveLength(16);
  expect(cards.map(c => c.minute)).toEqual(cards.map(c => c.minute).sort((a, b) => a - b));
  expect(cardsThroughMinute(cards, 0)).toEqual(empty);
  expect(cardsThroughMinute(cards, 90)).toEqual(totals);
  expect(frenchCardTimeline('match-b', totals)).not.toEqual(cards);
  expect(frenchCardTimeline('match-a', totals)).toEqual(cards);
  expect(random).not.toHaveBeenCalled();
});

it('keeps simultaneous cards on the correct side of each break, even with no appearance', () => {
  vi.useFakeTimers();
  const bookings: TeamCard[] = [
    { minute: 19, side: 'away', colour: 'yellow' },
    { minute: 45, side: 'away', colour: 'red' },
    { minute: 45, side: 'home', colour: 'yellow' },
    { minute: 46, side: 'home', colour: 'red' },
    { minute: 90, side: 'home', colour: 'yellow' },
  ];
  const match = view(kick(openPlayedLeague(opening(609, false))!)).live!;
  const el = render(<LiveLeagueMatch match={{ ...match, bookings }} club="Nantes"
    disabled={false} onAction={vi.fn()} keyMoment={() => null} />);
  const lines = el.container.querySelector('[data-league-bookings]')!;
  const counters = () => Array.from(lines.querySelectorAll('strong'), n => Number(n.lastChild!.textContent));
  const clock = () => Number(el.container.querySelector('[data-live-minute]')!.getAttribute('data-live-minute'));
  const jump = (end: number) => {
    for (let i = 0; i < 70 && clock() < end; i++) fireEvent.click(screen.getByText('Next event'));
    expect(clock()).toBe(end);
  };
  expect(counters()).toEqual([0, 0, 0, 0]);
  expect(screen.queryByText(/ · Red card$/)).toBeNull();
  jump(19);
  expect(counters()).toEqual([0, 1, 0, 0]);
  jump(45);
  expect(counters()).toEqual([1, 1, 0, 1]);
  expect(screen.getAllByText(/ · Red card$/)).toHaveLength(1);
  fireEvent.click(screen.getByText('Start second half'));
  jump(46);
  expect(counters()).toEqual([1, 1, 1, 1]);
  jump(90);
  expect(counters()).toEqual([2, 1, 1, 1]);
  expect(screen.getAllByText(/ · Yellow card$/)).toHaveLength(3);
  expect(el.container.querySelector('[data-live-rating]')).toHaveTextContent('N/A');
});

it('does not add events before a career opts into team discipline', () => {
  const base = openPlayedLeague({ ...opening(70), frenchDiscipline: undefined })!;
  const live = view(kick(base)).live!;
  expect(live).not.toHaveProperty('bookings');
  const el = render(<LiveLeagueMatch match={live} club="Nantes" disabled={false} onAction={vi.fn()} keyMoment={() => null} />);
  expect(el.container.querySelector('[data-league-bookings]')).toBeNull();
  const completed = view(advancePlayedLeague(base)).rounds[0].matches[0];
  el.rerender(<TeamCardReport fixture={completed} />);
  expect(el.container).toBeEmptyDOMElement();
});

it('shows a clean game separately from an unplayed match', () => {
  const first = view(openPlayedLeague(opening(33))!).nextOwn!;
  const el = render(<TeamCardReport fixture={{ ...first, cards: empty }} />);
  expect(el.container).toBeEmptyDOMElement();
  el.rerender(<TeamCardReport fixture={{ ...first, homeGoals: 1, awayGoals: 2, cards: empty }} />);
  fireEvent.click(screen.getByText('Team cards'));
  expect(screen.getByText('No cards this match.')).toBeVisible();
  expect(screen.queryByRole('list')).toBeNull();
});

it('keeps the same card clock across calls and restores only events through the decision', () => {
  let clipped = 0, changes = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const first = openPlayedLeague(opening(seed))!;
    const expected = view(advancePlayedLeague(first)).rounds[0].matches.find(m => m.id === view(first).nextOwn!.id)!;
    const timeline = frenchCardTimeline(expected.id, expected.cards!);
    for (const choice of ['fast', 'commit', 'support'] as const) {
      let s = reload(kick(first));
      let live = view(s).live!;
      while (live.stop) {
        const { minute, id } = live.stop;
        expect(live.bookings).toEqual(timeline.filter(b => b.minute <= minute));
        if (live.bookings!.length < timeline.length) clipped++;
        expect(view(s).table.every(t => !t.discipline?.points)).toBe(true);
        expect(view(s).rounds[0].matches.every(m => !m.cards)).toBe(true);
        s = reload(playLeagueMinutes(s, { kind: 'match-call', id, choice }));
        live = view(s).live!;
      }
      expect(live.bookings).toEqual(timeline);
      const result = reload(finish(s));
      expect(JSON.stringify(result)).not.toContain('"bookings"');
      const actual = view(result).rounds[0].matches.find(m => m.id === expected.id)!;
      expect(actual.cards).toEqual(expected.cards);
      if (actual.homeGoals !== expected.homeGoals || actual.awayGoals !== expected.awayGoals) changes++;
    }
  }
  expect(clipped).toBeGreaterThan(0);
  expect(changes).toBeGreaterThan(0);
});

it('shows the same minute and club in both read-only reports when the player never came on', () => {
  let s = openPlayedLeague(opening(609, false))!;
  for (let i = 0; i < 38; i++) s = advancePlayedLeague(s);
  const saved = JSON.stringify(s);
  const season = view(reload(s));
  const final = season.rounds.at(-1)!.matches.find(m => m.appearance === null)!;
  const events = frenchCardTimeline(final.id, final.cards!);
  expect(events.length).toBeGreaterThan(0);
  render(<PlayedLeagueSeason view={season} disabled={false} readOnly />);
  for (const name of ['Matchday', 'Fixtures']) {
    fireEvent.click(screen.getByRole('button', { name }));
    if (name === 'Fixtures') fireEvent.click(screen.getByText('Your match report'));
    fireEvent.click(screen.getByText('Team cards'));
    const list = within(screen.getByRole('list', { name: 'Team cards by minute' }));
    const lines = list.getAllByRole('listitem');
    expect(lines).toHaveLength(events.length);
    events.forEach(({ minute, side, colour }, i) => {
      expect(lines[i]).toHaveTextContent(minute + '′' + final[side]);
      expect(lines[i]).toHaveTextContent(colour === 'red' ? 'Red card' : 'Yellow card');
    });
    expect(screen.queryByText(/Match rating/)).toBeNull();
  }
  expect(JSON.stringify(s)).toBe(saved);
});
