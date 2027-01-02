import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ImperialismBoardShared from '@/components/conquest/ImperialismBoardShared';
import { SoccerConquestCup } from '@/components/conquest/SoccerConquestCup';
import { SOCCER_CONQUEST_GAME, SOCCER_CONQUEST_MAP, SOCCER_IMPERIALISM } from '@/data/soccerConquest';
import { loadDailyRun } from '@/lib/conquestDaily';
import { restoreDailyRun } from '@/lib/conquestRun';
import { getTodayET } from '@/lib/dateUtils';
import { CUP_KEY, CUP_NATIONS, cupBoard, cupMap, playCupRound, readCup, startCup } from '@/lib/soccerConquestCup';
import { fifaRankOf, hasPublishedRank, nationStrength } from '@/lib/soccerInternational';
import { pathBoundingBox } from '@/lib/conquestMapGeometry';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => {} }));
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });
const clubBoard = () => render(<ImperialismBoardShared sport={SOCCER_IMPERIALISM} map={SOCCER_CONQUEST_MAP} game={SOCCER_CONQUEST_GAME} />);
const click = (name: string | RegExp) => fireEvent.click(screen.getByText(name));

it.each(['Daily Challenge', 'Free Play'])('confirms Liverpool by id and keeps it when predicting the opponent in %s', mode => {
  const page = clubBoard();
  if (mode === 'Free Play') click(mode);
  click('Everton');
  click('Choose another club');
  click('Liverpool');
  expect(loadDailyRun('soccer')).toBeNull();
  expect(screen.getByRole('dialog')).toHaveTextContent('Back Liverpool?');
  click('Confirm Liverpool');
  const call = page.container.querySelector('[data-conquest-call]')!;
  expect(call).toHaveTextContent('Your club · Liverpool');
  const rival = call.querySelector('[data-conquest-pick]:not([data-conquest-pick="LIV"])')!;
  fireEvent.click(rival);
  expect(call).toHaveTextContent('Your club · Liverpool');
  if (mode === 'Daily Challenge') {
    const run = restoreDailyRun(SOCCER_IMPERIALISM, getTodayET())!.run;
    expect(run.favorite).toBe('LIV');
    expect(run.owners.ENG_ANFI).toBe('LIV');
    expect(run.owners.ENG_DOCK).toBe('EVE');
    page.unmount();
    expect(clubBoard().container.querySelector('[data-conquest-call]')).toHaveTextContent('Your club · Liverpool');
  } else expect(loadDailyRun('soccer')).toBeNull();
});

it('draws only ranked national teams, with each chosen nation and all sixteen map tiles', () => {
  expect(CUP_NATIONS).toHaveLength(100);
  for (const name of CUP_NATIONS) {
    const run = startCup(name, 51);
    expect(run.field.find(t => t.id === run.team)).toEqual({ id: 'R' + fifaRankOf(name), name, overall: nationStrength(name) });
    expect(new Set(run.field.map(t => t.name)).size).toBe(16);
    expect(run.field.every(t => hasPublishedRank(t.name))).toBe(true);
  }
  const map = cupMap(startCup('Japan', 51).field);
  for (const r of map.regions) {
    const b = pathBoundingBox(r.path);
    expect(b.maxX - b.minX).toBe(64);
    expect(b.maxY - b.minY).toBe(38);
    for (const other of map.adjacency[r.id]) expect(map.adjacency[other]).toContain(r.id);
  }
  expect(() => startCup('Off the table', 0)).toThrow();
});

it('finishes every bracket, reports shootouts, awards a title once, and persists a stable draw', () => {
  const outcomes = new Set<number>();
  let shootouts = 0;
  for (let seed = 0; seed < 64; seed++) {
    let run = startCup('England', seed);
    for (let round = 0; round < 4 && !cupBoard(run)!.champion; round++) {
      run = playCupRound(run, 'rest')!;
      expect(readCup(JSON.stringify(run))).toEqual(run);
    }
    const b = cupBoard(run)!;
    outcomes.add(b.wins);
    expect(b.rounds.map(games => games.length)).toEqual([8, 4, 2, 1]);
    expect(new Set(Object.values(b.owners))).toEqual(new Set([b.champion]));
    expect(run.best.England).toBe(b.wins);
    expect(playCupRound(run, 'rest')).toBeNull();
    for (const [i, games] of b.rounds.entries()) {
      if (i) expect(games.flatMap(g => [g.home, g.away])).toEqual(b.rounds[i - 1].map(g => g.winner));
      for (const g of games) {
        expect(g.swing).toBe(2 ** i);
        expect(g.overtime).toBe(g.homeScore === g.awayScore);
        if (g.overtime) shootouts++;
      }
    }
    let replay = { ...run, plans: [] as typeof run.plans };
    for (const choice of run.plans) replay = playCupRound(replay, choice)!;
    expect(replay).toEqual(run);
  }
  expect(shootouts).toBeGreaterThan(0);
  expect(outcomes).toEqual(new Set([0, 1, 2, 3, 4]));
});

it('changes odds and outcomes, preserves unrelated scores and rejects overspending or invalid saves', () => {
  let changed = false;
  for (let seed = 0; seed < 50; seed++) {
    const run = startCup('Japan', seed);
    const odds = cupBoard(run)!.options;
    expect(odds[2].chance).toBeGreaterThan(odds[0].chance);
    const high = playCupRound(run, 'press')!;
    expect(cupBoard(high)!.energy).toBe(1);
    expect(playCupRound(high, 'press')).toBeNull();
    const low = cupBoard(playCupRound(run, 'rest')!)!;
    const otherMatches = low.rounds[0].filter(g => ![g.home, g.away].includes(run.team));
    expect(cupBoard(high)!.rounds[0].filter(g => ![g.home, g.away].includes(run.team))).toEqual(otherMatches);
    if (low.wins !== cupBoard(high)!.wins) changed = true;
  }
  expect(changed).toBe(true);
  const s = startCup('England', 52);
  for (const invalid of [{ plans: ['bad'] }, { plans: ['press', 'press'] }, { field: Array(16).fill(s.field[0]) },
    { team: 'Liverpool' }, { best: { England: 99 } }, { seed: -1 }]) {
    expect(readCup(JSON.stringify({ ...s, ...invalid }))).toBeNull();
  }
  expect(readCup('broken')).toBeNull();
});

it('plays and resumes a cup without changing the daily, including the full results and a replay', () => {
  const before = startCup('Spain', 1);
  localStorage.setItem(CUP_KEY, JSON.stringify(before));
  const view = render(<SoccerConquestCup />);
  click(/Resume International Cup/);
  expect(screen.getByText('Play match')).toBeDisabled();
  expect(screen.getByText(/1 territory held/)).toHaveTextContent('3/3 energy');
  click('High press');
  click('Play match');
  expect(readCup(localStorage.getItem(CUP_KEY))!.plans).toEqual(['press']);
  view.unmount();
  render(<SoccerConquestCup />);
  click(/^(Review|Resume) International Cup/);
  for (let i = 0; i < 3 && screen.queryByText('Play match'); i++) {
    click('Rotate');
    click('Play match');
  }
  expect(screen.getByRole('region', { name: 'Cup bracket' }).querySelectorAll('li')).toHaveLength(15);
  click('Replay this draw');
  expect(readCup(localStorage.getItem(CUP_KEY))).toMatchObject({ team: before.team, field: before.field, plans: [] });
  expect(loadDailyRun('soccer')).toBeNull();
});
