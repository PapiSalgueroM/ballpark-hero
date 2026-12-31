import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { loadCareer, playNextEntry, startCareer, uclGroupRule, worldCompNightsDone, type CareerState } from '@/lib/clubManager';
import { worldCompView, type WorldCompView } from '@/lib/clubManagerWorldView';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import { finalNight, type ScenarioScore } from '@/lib/clubManagerFinalNight';
import { UclGroupsCard } from '@/components/club-manager/UclGroupsCard';
import { WorldCompScreen } from '@/components/club-manager/WorldCompScreen';
import { useClubManager } from '@/hooks/useClubManager';
import { historicalUclPlace, registerLeagueOverrides, SAVE_KEY } from '@/lib/clubManager';
import { swapClubs } from '@/lib/clubManagerWorldEdit';
import { saveFence } from '@/lib/saveFence';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  registerLeagueOverrides(null);
  saveFence.release(SAVE_KEY);
  localStorage.clear();
});
type Journey = { c: CareerState; before: WorldCompView; after: WorldCompView };
const journeys: Journey[] = [];

function journey(era: 'era2005' | 'era2010' | 'era2015' | 'era2020' | 'now', club: string, comp: 'ucl' | 'uel' = 'ucl'): Journey {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('last-night|' + era + '|' + club));
  try {
    let state = startCareer(club, era, undefined, undefined, undefined, undefined, { historicUclField: true });
    const target = era === 'now' ? 7 : 5;
    let c: CareerState | undefined, before: WorldCompView | undefined;
    for (let n = 0; n < 120; n++) {
      const done = comp === 'ucl' && state.uclGroup ? state.uclGroup.matchday : worldCompNightsDone(state, comp);
      if (!before && done === target) {
        c = loadCareer(JSON.stringify(state))!;
        before = worldCompView(c, comp)!;
      }
      if (before && c && done === target + 1) return { c, before, after: worldCompView(state, comp)! };
      const tick = playNextEntry(state, { skipHalftime: true });
      if (tick.kind === 'seasonOver') break;
      state = tick.state;
    }
    throw Error('Last matchday missing at ' + club + ' ' + era);
  } finally { random.mockRestore(); }
}
beforeAll(async () => {
  await ensureEraRosters('era2015');
});
for (const [era, club] of [['era2015', 'Real Madrid'], ['now', 'Real Madrid'], ['era2015', 'Everton']] as const) {
  beforeAll(() => { journeys.push(journey(era, club)); });
}

it('recreates all sixteen group standings and the 36-team league phase from the exact final-night scores', () => {
  const random = vi.spyOn(Math, 'random');
  let groups = 0;
  for (const { c, before, after } of journeys) {
    const source = JSON.stringify(before);
    const rule = uclGroupRule(c);
    for (const letter of before.groups?.map(g => g.letter) ?? [undefined]) {
      if (letter) groups++;
      const plan = finalNight(before, rule, letter)!;
      expect(plan).toBeTruthy();
      const results = after.nights.filter(n => n.stage === 'md').at(-1)!.fixtures;
      const scores = plan.matches.map(m => {
        const played = results.find(r => r.home === m.home && r.away === m.away)!;
        return [played.homeGoals!, played.awayGoals!] as ScenarioScore;
      });
      const expected = letter ? after.groups!.find(g => g.letter === letter)!.rows : after.table;
      expect(plan.calculate(scores)).toEqual(expected);
      expect(plan.calculate(scores.slice(1))).toBeNull();
      for (const bad of [-1, NaN, 1.5, 100]) {
        scores[0][0] = bad;
        expect(plan.calculate(scores)).toBeNull();
      }
      expect(finalNight(after, rule, letter)).toBeNull();
    }
    expect(JSON.stringify(before)).toBe(source);
  }
  expect(groups).toBe(16);
  expect(random).not.toHaveBeenCalled();
});

for (const [era, club, comp, rule] of [
  ['era2005', 'Real Madrid', 'ucl', 'h2hAway'],
  ['era2010', 'Everton', 'ucl', 'h2hAway'],
  ['era2020', 'Real Madrid', 'ucl', 'h2hFull'],
  ['now', 'Everton', 'uel', 'leaguePhase'],
] as const) {
  let saved: Journey;
  beforeAll(async () => {
    if (era !== 'now') await ensureEraRosters(era);
    saved = journey(era, club, comp);
  });
  it('matches the played tables from ' + club + ' in ' + era + ', ' + comp, () => {
    const { c, before, after } = saved;
    expect(uclGroupRule(c)).toBe(rule);
    expect(before.mode).toBe(club === 'Everton' ? 'watching' : 'in');
    const letters = before.groups?.map(g => g.letter) ?? [undefined];
    expect(letters).toHaveLength(era === 'now' ? 1 : 8);
    const scores = after.nights.filter(n => n.stage === 'md').at(-1)!.fixtures;
    for (const letter of letters) {
      const plan = finalNight(before, rule, letter)!;
      expect(plan?.matches).toHaveLength(letter ? 2 : 18);
      const expected = letter ? after.groups!.find(g => g.letter === letter)!.rows : after.table;
      expect(plan.calculate(plan.matches.map(m => {
        const f = scores.find(r => r.home === m.home && r.away === m.away)!;
        return [f.homeGoals!, f.awayGoals!];
      }))).toEqual(expected);
    }
  });
}

it.each(['Everton', 'Auxerre'])('the new 2010 career follows the recorded place through a league swap for %s', async club => {
  const era = 'era2010';
  const plays = club === 'Auxerre';
  expect(historicalUclPlace(era, club)).toBe(plays);
  const legacy = startCareer(club, era);
  const oldDraw = worldCompView(legacy, 'ucl')!;
  expect(oldDraw.mode).toBe(plays ? 'watching' : 'in');
  expect(worldCompView(loadCareer(JSON.stringify(legacy))!, 'ucl')).toEqual(oldDraw);
  const edit = swapClubs(null, 'Everton', 'Auxerre', era)!;
  expect(edit).toBeTruthy();
  const { result, unmount } = renderHook(() => useClubManager());
  await waitFor(() => expect(result.current.phase).toBe('clubSelect'));
  act(() => result.current.chooseClub(club, era));
  act(() => result.current.confirmClub(era, undefined, undefined, edit));
  expect(result.current.phase).toBe('hub');
  const career = result.current.career!;
  expect(career.leagueOverrides).toEqual(edit);
  const draw = worldCompView(career, 'ucl')!;
  expect(draw.mode).toBe(plays ? 'in' : 'watching');
  expect(draw.standIn).toBeUndefined();
  expect(draw.clubs).toContain('Auxerre');
  expect(draw.clubs).not.toContain('Everton');
  unmount();
  expect(worldCompView(loadCareer()!, 'ucl')).toEqual(draw);
});

it('refuses partial ledgers, impossible schedules, future results and mismatched standings', () => {
  const { c, before } = journeys[1];
  for (const damage of [
    (v: WorldCompView) => v.nights[0].fixtures.pop(),
    (v: WorldCompView) => { v.nights[1].fixtures[0].awayGoals = null; },
    (v: WorldCompView) => { v.nights[7].fixtures[1].homeGoals = 1; },
    (v: WorldCompView) => { v.nights[7].fixtures[1].away = v.nights[7].fixtures[0].home; },
    (v: WorldCompView) => { v.table![7].gf += 1; },
    (v: WorldCompView) => { v.nightsDone -= 1; },
  ]) {
    const copy = structuredClone(before);
    damage(copy);
    expect(finalNight(copy, uclGroupRule(c))).toBeNull();
  }
});

it('tries both group games from the actual group screen, clears an incomplete score and changes groups without a write', () => {
  const { c } = journeys[0];
  const prior = JSON.stringify(c);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  render(<MemoryRouter><UclGroupsCard career={c} /></MemoryRouter>);
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'Try final matchday scores' }));
  open();
  const box = screen.getByRole('textbox', { name: 'Real Madrid goals' });
  fireEvent.change(box, { target: { value: '9' } });
  expect(screen.getByRole('status')).toHaveTextContent('Real Madrid');
  expect(within(screen.getByRole('table', { name: 'Projected standings' })).getAllByRole('row')).toHaveLength(5);
  fireEvent.change(box, { target: { value: '' } });
  expect(screen.getByRole('alert')).toHaveTextContent('Enter every score');
  fireEvent.click(screen.getByRole('button', { name: 'Reset scores' }));
  expect(box).toHaveValue('0');
  fireEvent.click(screen.getByRole('button', { name: 'Group B' }));
  expect(screen.queryByRole('status')).toBeNull();
  open();
  expect(screen.getAllByRole('textbox')).toHaveLength(4);
  expect(screen.queryByRole('textbox', { name: 'Real Madrid goals' })).toBeNull();
  expect(JSON.stringify(c)).toBe(prior);
  expect(write).not.toHaveBeenCalled();
});

it('uses the league-phase table, lets the manager follow another club and keeps all 18 results hypothetical', () => {
  const { c, before } = journeys[1];
  const prior = JSON.stringify(c);
  render(<MemoryRouter><WorldCompScreen career={c} heading="Europe" go={() => {}} onClubPage={() => {}}
    nav={{ at: 'ucl', tab: 'table', run: null, night: null, ko: null, group: null }} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Try final matchday scores' }));
  fireEvent.click(screen.getByText('Other matches · 17'));
  expect(screen.getAllByRole('textbox')).toHaveLength(36);
  const other = before.table!.find(r => r.club !== c.clubName)!.club;
  fireEvent.change(screen.getByRole('combobox', { name: 'Follow a club' }), { target: { value: other } });
  fireEvent.change(screen.getByRole('textbox', { name: other + ' goals' }), { target: { value: '5' } });
  expect(screen.getByRole('status')).toHaveTextContent(other);
  expect(within(screen.getByRole('table', { name: 'Projected standings' })).getAllByRole('row')).toHaveLength(37);
  expect(JSON.stringify(c)).toBe(prior);
});
