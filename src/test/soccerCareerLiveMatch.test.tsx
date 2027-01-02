import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import {
  advancePlayedLeague, openPlayedLeague, playLeagueMinutes, playedLeagueView, readPlayedLeague, resolvePlayedLeagueDefense, resolvePlayedLeagueGoal,
  type PlayedLeague,
} from '@/lib/soccerCareerPlayedLeague';
import { cupShotTotals } from '@/lib/soccerCareerCupMoments';
import { leagueControl, leagueShots, matchMark, playLiveDuels, type LiveCall } from '@/lib/soccerCareerLiveMatch';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

function open(position = 'ST', seed = 1, bench = false) {
  return openPlayedLeague({
    league: 'Premier League', seed, year: 2031, club: 'Test club 1',
    members: Array.from({ length: 20 }, (_, i) => ({ club: 'Test club ' + (i + 1), strength: 65 })),
    player: { position, goalShare: 0.3, assistShare: 0.25,
      appearances: Array.from({ length: 38 }, (_, i) => bench && i % 7 === 0 ? null : { onAt: bench && i % 3 === 0 ? 72 : 1, offAt: 91 }) },
  }, true)!;
}

const reload = (ledger: PlayedLeague) => readPlayedLeague(JSON.parse(JSON.stringify(ledger)))!;
const view = (ledger: PlayedLeague) => playedLeagueView(ledger)!;
const kickoff = (ledger: PlayedLeague) => playLeagueMinutes(ledger, { kind: 'kickoff', fixture: view(ledger).nextOwn!.id });
const whistle = (ledger: PlayedLeague) => playLeagueMinutes(ledger, { kind: 'whistle', fixture: ledger.inPlay!.fixture });
const answer = (ledger: PlayedLeague, choice: LiveCall) => playLeagueMinutes(ledger, {
  kind: 'match-call', id: view(ledger).live!.stop!.id, choice,
});

it.each(['Premier League', 'Championship'] as const)('keeps %s shot pace separate from decisions and scores', league => {
  const size = league === 'Premier League' ? 20 : 24;
  const englishShots = league === 'Premier League' ? 'premier-1' : 'championship-1';
  const source = open('CM');
  const input = { ...source, league, members: Array.from({ length: size }, (_, i) => ({ club: 'Test club ' + (i + 1), strength: 65 })),
    player: { ...source.player, appearances: Array.from({ length: 2 * (size - 1) }, () => ({ onAt: 1, offAt: 91 })) } };
  const original = openPlayedLeague(input, true)!;
  const current = openPlayedLeague({ ...input, englishShots }, true)!;
  expect(current.edition).toEqual(original.edition);
  expect(readPlayedLeague({ ...current, englishShots: 'invalid' })).toBeNull();
  expect(readPlayedLeague({ ...current, englishShots: size === 20 ? 'championship-1' : 'premier-1' })).toBeNull();
  expect(openPlayedLeague({ ...input, englishShots, year: 2015 }, true)).toBeNull();
  let old = kickoff(original), next = kickoff(current);
  let changed = false;
  for (let i = 0; i < 6; i++) {
    while (view(next).live!.stop) {
      const before = view(next).live!;
      expect(before.stop).toEqual(view(old).live!.stop);
      const minute = before.stop!.minute;
      next = reload(answer(next, 'support'));
      old = reload(answer(old, 'support'));
      expect(leagueShots(view(next).live!).filter(([m]) => m < minute)).toEqual(leagueShots(before).filter(([m]) => m < minute));
    }
    const match = view(next).live!;
    const attempts = leagueShots(match);
    expect(match.englishShots).toBe(englishShots);
    expect(view(old).live!.englishShots).toBeUndefined();
    changed ||= attempts.length !== leagueShots(view(old).live!).length;
    next = reload(whistle(next));
    old = reload(whistle(old));
    expect(next.rounds).toEqual(old.rounds);
    const fixture = view(next).rounds[i].matches.find(m => m.id === match.fixture)!;
    expect(fixture.englishShots).toBe(englishShots);
    expect(leagueShots({ fixture: fixture.id, home: fixture.home === input.club, position: 'CM',
      goals: fixture.goals!, plays: fixture.plays ?? [], englishShots: fixture.englishShots,
      homeShare: fixture.homeShare })).toEqual(attempts);
    old = kickoff(old);
    next = kickoff(next);
  }
  expect(changed).toBe(true);
});

it.each(['ST', 'GK', 'CB', 'CM'])('keeps %s attempts in home-away order through both halves and reload', position => {
  let ledger = open(position);
  const venues = new Set<boolean>();
  for (let n = 0; n < 12; n++) {
    ledger = kickoff(ledger);
    let match = view(ledger).live!;
    while (match.stop) {
      const limit = match.stop.minute;
      const before = leagueShots(match);
      const previous = leagueControl(match, before);
      expect(previous.minutes).toHaveLength(limit);
      expect(previous.awards.every(a => a.minute < limit)).toBe(true);
      expect(before.every(([minute]) => minute <= limit)).toBe(true);
      ledger = reload(answer(ledger, match.stop.kind === 'duel' ? n % 2 ? 'commit' : 'support' : 'fast'));
      match = view(ledger).live!;
      expect(leagueShots(match).filter(([m]) => m < limit)).toEqual(before.filter(([m]) => m < limit));
      const next = leagueControl(match, leagueShots(match));
      expect(next.minutes.slice(0, limit)).toEqual(previous.minutes);
      expect(next.awards.filter(a => a.minute < limit)).toEqual(previous.awards);
    }
    ledger = reload(whistle(ledger));
    const fixture = view(ledger).rounds[n].matches.find(m => m.id === match.fixture)!;
    venues.add(match.home);
    const shots = leagueShots({ position, fixture: fixture.id, home: match.home, goals: fixture.goals!, plays: fixture.plays ?? [] });
    expect(shots).toEqual(leagueShots(match));
    const stats = cupShotTotals(shots);
    const flow = leagueControl(match, shots);
    expect(flow).toEqual(leagueControl({ fixture: fixture.id, homeShare: fixture.homeShare,
      plays: fixture.plays ?? [], stop: null }, shots));
    expect(flow.minutes[0]).toEqual({ possession: null, corners: [0, 0] });
    const final = flow.minutes[90];
    expect(final.possession![0] + final.possession![1]).toBe(100);
    expect(final.corners).toEqual([0, 1].map(side => flow.awards.filter(a => a.side === side).length));
    expect(stats.goals).toEqual([fixture.homeGoals, fixture.awayGoals]);
    expect(stats.onTarget).toEqual(stats.goals.map((g, i) => g + stats.saves[1 - i]));
  }
  expect(venues.size).toBe(2);
});

it('gives a corner won in a duel to the attacking team, once, even when the keeper makes the save', () => {
  const base = { appearance: { onAt: 1, offAt: 91 }, goals: [], scores: [[0, 0] as [number, number]] };
  for (const home of [false, true]) for (const position of ['GK', 'CM']) {
    let checked = 0;
    for (let i = 0; i < 32; ++i) {
      const fixture = 'corner-' + i;
      const { plays } = playLiveDuels(base, { index: 0, home }, position, fixture, ['commit', 'support'])!;
      const won = plays.find(p => /wins a corner|around the post|header wide|tip the shot over/.test(p.label));
      if (!won) continue;
      const match = { fixture, plays, stop: null, home, position, goals: [] };
      const flow = leagueControl(match, leagueShots(match));
      const side = (position === 'CM') === home ? 0 : 1;
      expect(flow.awards.filter(a => a.minute === won.minute)).toEqual([{ minute: won.minute, side }]);
      expect(flow.minutes[won.minute].corners[side]).toBe(flow.minutes[won.minute - 1].corners[side] + 1);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  }
});

it('keeps ball control isolated from scoring and assigns no automatic corners to goals or misses', () => {
  const initial = { fixture: 'possession', plays: [], stop: null };
  const shots: ReturnType<typeof leagueShots> = [[3, 0, 'goal'], [3, 1, 'goal'], [4, 0, 'wide']];
  const rng = vi.spyOn(Math, 'random');
  try {
    const stronger = leagueControl({ ...initial, homeShare: .65 }, shots);
    const weaker = leagueControl({ ...initial, homeShare: .35 }, shots);
    expect(stronger.minutes[90].possession![0]).toBeGreaterThan(weaker.minutes[90].possession![0]);
    expect(stronger.awards.some(a => a.minute === 3 || a.minute === 4)).toBe(false);
    expect(rng).not.toHaveBeenCalled();
  } finally { rng.mockRestore(); }
});

it('waits for each call and settles exactly once, even across reloads and stale actions', () => {
  const original = open();
  const bytes = JSON.stringify(original);
  const random = vi.spyOn(Math, 'random');
  const started = kickoff(original);
  expect(kickoff(started)).toBe(started);
  expect(advancePlayedLeague(started)).toBe(started);
  expect(whistle(started)).toBe(started);
  expect(answer(started, 'left')).toBe(started);
  expect(playLeagueMinutes(started, { kind: 'kickoff', fixture: 'another' })).toBe(started);
  const before = view(started);
  expect(before.live!.stop?.kind).toBe('duel');
  expect(before.live!.goals.every(g => g.minute < before.live!.stop!.minute)).toBe(true);
  const first = answer(started, 'commit');
  const loaded = reload(first);
  expect(view(loaded).live).toEqual(view(first).live);
  expect(view(loaded).live!.startMinute).toBe(before.live!.stop!.minute);
  expect(playLeagueMinutes(loaded, { kind: 'match-call', id: before.live!.stop!.id, choice: 'commit' })).toBe(loaded);
  expect(whistle(loaded)).toBe(loaded);
  const final = answer(loaded, 'support');
  const held = view(final);
  expect(held.live!.stop).toBeNull();
  expect(held.table).toEqual(before.table);
  expect(held.roundsPlayed).toBe(0);
  const done = reload(whistle(reload(final)));
  expect(done.rounds).toHaveLength(1);
  expect(done.rounds[0].goals).toEqual(held.live!.goals);
  expect(view(done).rounds[0].matches.find(m => m.id === held.live!.fixture)?.plays).toEqual(held.live!.plays);
  expect(playLeagueMinutes(done, { kind: 'whistle', fixture: started.inPlay!.fixture })).toBe(done);
  expect(view(done).table.every(t => t.played === 1)).toBe(true);
  expect(JSON.stringify(original)).toBe(bytes);
  expect(random).not.toHaveBeenCalled();
});

it.each(['ST', 'GK', 'CB'])('preserves a full season and each existing special moment if a %s lets the game play', position => {
  let game = open(position, 1, true);
  let quick = game;
  let chances = 0;
  for (let round = 0; round < 38; round++) {
    game = kickoff(game);
    quick = advancePlayedLeague(quick);
    const stop = view(game).live!.stop;
    if (quick.pending) {
      expect(stop!.id).toBe(quick.pending.id);
      const { home, goals } = view(game).live!;
      if (stop!.kind !== 'duel') {
        const ours = goals.filter(goal => (goal.side === 'home') === home).length;
        expect([ours, goals.length - ours]).toEqual(stop!.score);
      }
      // Try every manual direction from the same held chance. The score
      // and receipt must agree with taking it from a quick matchday.
      const compare = (choice: LiveCall, expected: PlayedLeague) => {
        const decision = reload(answer(game, choice));
        const live = view(decision).live!;
        expect(live.stop).toBeNull();
        expect(live.plays).toHaveLength(1);
        if (stop!.kind === 'shot' && expected.receipt?.outcome === 'saved') {
          expect(leagueShots(live)).toContainEqual([stop!.minute, live.home ? 0 : 1, 'save']);
        }
        expect(live.goals).toEqual(expected.rounds[round].goals);
        const confirmed = reload(whistle(decision));
        expect(confirmed.receipt).toEqual(expected.receipt);
        expect(confirmed.defenseReceipts).toEqual(expected.defenseReceipts);
        expect(confirmed.rounds[round]).toEqual(expected.rounds[round]);
      };
      if (quick.pending.kind === 'defense') {
        for (const choice of position === 'CB' ? ['press-carrier', 'cover-runner'] as const : ['narrow-angle', 'guard-cutback'] as const) {
          compare(choice, resolvePlayedLeagueDefense(quick, quick.pending.id, choice));
        }
      } else {
        for (const choice of ['left', 'centre', 'right'] as const) {
          compare(choice, resolvePlayedLeagueGoal(quick, quick.pending.id, choice));
        }
      }
      chances++;
      quick = quick.pending.kind === 'defense' ? resolvePlayedLeagueDefense(quick, quick.pending.id, 'fast')
        : resolvePlayedLeagueGoal(quick, quick.pending.id, 'fast');
    }
    for (let calls = 0; calls < 2 && view(game).live!.stop; calls++) game = reload(answer(game, 'fast'));
    const held = view(game).live!;
    if (held.appearance === null) expect(matchMark(held, 90)).toBeNull();
    game = reload(whistle(game));
    const { liveCalls: _calls, ...record } = game.rounds[round];
    expect(record).toEqual(quick.rounds[round]);
  }
  expect(chances).toBeGreaterThan(0);
  expect(game.receipt).toEqual(quick.receipt);
  expect(game.defenseReceipts).toEqual(quick.defenseReceipts);
  expect(view(game).stats).toEqual(view(quick).stats);
  expect(view(game).table).toEqual(view(quick).table);
}, 90000);

it('validates the saved clock, answers, other results and the actual effect of the chosen play', () => {
  const start = kickoff(open());
  expect(reload({ ...start, inPlay: { ...start.inPlay!, calls: ['guard-cutback'] } })).toBeNull();
  expect(reload({ ...start, inPlay: { fixture: 'wrong week', calls: [] } })).toBeNull();
  expect(reload({ ...start, inPlay: { ...start.inPlay!, calls: ['fast', 'fast', 'fast'] } })).toBeNull();
  const done = whistle(answer(answer(start, 'commit'), 'support'));
  const failed = structuredClone(done);
  failed.rounds[0].liveCalls = ['commit'];
  expect(reload(failed)).toBeNull();
  const other = structuredClone(done);
  other.rounds[0].scores[1][0] ^= 1;
  expect(reload(other)).toBeNull();
  const untouched = open();
  const quick = advancePlayedLeague(untouched);
  const row = quick.rounds[0];
  const original = JSON.stringify(row);
  const results = new Set<string>();
  for (let i = 0; i < 80; i++) {
    const test = playLiveDuels(row, { index: 0, home: true }, 'CM', 'example-' + i, ['commit', 'support'])!;
    for (const action of test.plays) results.add(action.label);
  }
  expect([...results].some(label => label.endsWith('You beat the keeper.'))).toBe(true);
  expect([...results].some(label => label.endsWith('Your teammate finishes.'))).toBe(true);
  expect(JSON.stringify(row)).toBe(original);
});

it('counts only the minutes played, including a saved intervention and a clean sheet before substitution', () => {
  const timeline = { position: 'CB', home: false, appearance: { onAt: 11, offAt: 71 },
    goals: [{ minute: 10, side: 'home' }, { minute: 71, side: 'home' }] as const,
    plays: [{ minute: 25, label: 'Stopped', points: 6 }] };
  const mark = (minute: number) => matchMark({ ...timeline, goals: [...timeline.goals] }, minute);
  expect(mark(10)).toBeNull();
  expect(mark(11)?.value).toBe(6);
  expect(mark(24)?.value).toBe(6);
  expect(mark(25)?.value).toBe(6.6);
  expect(mark(69)?.clean).toBe(false);
  expect(matchMark({ ...timeline, goals: [], stop: {
    kind: 'duel', role: 'back', id: 'last', minute: 70, read: 'Open', commit: 'Block', support: 'Cover',
  } }, 70)?.clean).toBe(false);
  expect(mark(70)).toMatchObject({ value: 7.5, minutes: 60, conceded: 0, clean: true });
  expect(mark(90)).toEqual(mark(70));
});

it('pauses the clock, changes speed and waits for decisions, half-time and explicit confirmation', () => {
  vi.useFakeTimers();
  const opening = open();
  function Season() {
    const [league, setLeague] = useState(opening);
    return <PlayedLeagueSeason view={view(league)} disabled={false}
      onLive={action => setLeague(prior => playLeagueMinutes(prior, action))} />;
  }
  const app = render(<Season />);
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  click('Play 90 minutes');
  expect(screen.getByRole('region', { name: /live match$/ })).toHaveFocus();
  const clock = () => Number(app.container.querySelector('[data-live-minute]')!.getAttribute('data-live-minute'));
  act(() => vi.advanceTimersByTime(340));
  expect(clock()).toBe(1);
  click('Pause');
  act(() => vi.advanceTimersByTime(10000));
  expect(clock()).toBe(1);
  click('Match speed 1×');
  click('Resume');
  act(() => vi.advanceTimersByTime(170));
  expect(clock()).toBe(2);
  function next() {
    for (let n = 0; n < 18 && screen.queryByRole('button', { name: 'Next event' }); n++) click('Next event');
  }
  next();
  const minute = clock();
  act(() => vi.advanceTimersByTime(45000));
  expect(clock()).toBe(minute);
  const direct = app.container.querySelector('[data-live-call="commit"]')!;
  const firstAction = direct.textContent;
  fireEvent.click(direct);
  next();
  expect(clock()).toBe(45);
  click('Start second half');
  next();
  expect(app.container.querySelector('[data-live-call="commit"]')!.textContent).not.toEqual(firstAction);
  fireEvent.click(app.container.querySelector('[data-live-call="support"]')!);
  next();
  expect(clock()).toBe(90);
  const rating = app.container.querySelector('[data-live-rating]')!.textContent!;
  click('Confirm result');
  expect(screen.getByText('1 of 38 matchdays played')).toBeVisible();
  expect(app.container.querySelector('[data-matchday-rating]')).toHaveTextContent(rating);
  expect(app.container.querySelector('[data-matchday-rating]')).toHaveTextContent(/Good read|Better option/);
  expect(screen.queryByRole('button', { name: 'Confirm result' })).toBeNull();
}, 60000);
