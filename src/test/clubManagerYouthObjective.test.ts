import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { acceptBid, canLeaveSquad, finishSeason, loadCareer, loanOutPlayer, objectiveStatuses, recallLoanedPlayer,
  releasePlayer, startCareer, startNextSeason, type CareerState } from '@/lib/clubManager';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('board 231')); });
afterEach(() => { vi.restoreAllMocks(); });
const youth = (state: CareerState) => objectiveStatuses(state).find(row => row.objective.id === 'youth');
const line = { apps: 1, goals: 0, assists: 0, yellows: 0, reds: 0, ratingSum: 7 };

it('distinguishes an absent target, cup-only games and the age boundary on actual boards', () => {
  expect(youth(startCareer('Everton'))).toBeUndefined();
  const c = startCareer('Coventry City');
  expect(youth(c)?.objective.target).toBe(2);
  const roster = c.squad.slice(0, 4);
  const setup = { ...c, week: c.calendar.length, squad: c.squad.map((p, index) => {
    if (p === roster[0]) return { ...p, age: 20, apps: 1, comp: { league: line } };
    if (p === roster[1]) return { ...p, age: 19, apps: 1, comp: { cup: line } };
    if (p === roster[2]) return { ...p, age: 21, apps: 1, comp: { league: line } };
    if (index === 3) return { ...p, age: 18, apps: 1, comp: undefined };
    return p;
  }) };
  expect(youth(setup)?.why).toContain('1/2');
  expect(youth(setup)?.status).toBe('failed');
  setup.squad[1] = { ...setup.squad[1], comp: { league: line } };
  expect(youth(setup)?.status).toBe('done');
});

it('keeps Sunderland league credit across real loan, sale, release, recall and year-end operations', () => {
  const c = startCareer('Sunderland');
  const selected = c.squad.filter(p => p.age < 21 && p.position !== 'GK' && canLeaveSquad(c, p)).slice(0, 2);
  expect(selected).toHaveLength(2);
  const [leaving, staying] = selected;
  const ready = { ...c, week: Math.floor(c.calendar.length / 2), transferWindow: 'january' as const,
    squad: c.squad.map(p => selected.includes(p) ? { ...p, apps: 1, comp: { league: line } } : p) };
  expect(youth(ready)?.status).toBe('done');
  const club = 'Arsenal';
  const loan = loanOutPlayer(structuredClone(ready), leaving.id, club, 0)!;
  const sale = acceptBid({ ...structuredClone(ready), incomingBids: [
    { playerId: leaving.id, playerName: leaving.name, club, offer: 12, status: 'open' },
  ] }, leaving.id);
  for (const moved of [loan, sale, releasePlayer(structuredClone(ready), leaving.id)]) {
    expect(moved).toBeTruthy();
    const loaded = loadCareer(JSON.stringify(moved))!;
    expect(loaded.squad.some(p => p.id === leaving.id)).toBe(false);
    expect(youth(loaded)?.status).toBe('done');
    const credit = loaded.departedLeagueLines!.find(p => p.id === leaving.id)!;
    expect(credit.youthAge).toBe(leaving.age);
    // A missing age is unknown only when neither the line nor a uniquely
    // identified player record can supply it. Some transfers create that
    // second record after the season line has already been appended.
    const missing = { ...credit, youthAge: undefined };
    if (worldRosterView(loaded)?.records.some(r => r.player.id === leaving.id)) {
      expect(youth({ ...loaded, departedLeagueLines: [missing] })?.why).toContain('2/2');
      for (const change of [{ name: 'Not the same player' }, { pos: 'GK' as const }]) {
        expect(youth({ ...loaded, departedLeagueLines: [{ ...missing, ...change }] })?.why).toContain('1/2');
      }
    }
    for (const change of [{ club }, { leagueId: 'wrong' }, { id: staying.id }, { apps: 0 }, { youthAge: undefined }, { youthAge: 21 }]) {
      const state = 'youthAge' in change && change.youthAge === undefined ? { ...loaded, worldRoster: undefined } : loaded;
      expect(youth({ ...state, departedLeagueLines: [{ ...credit, ...change }] })?.why).toContain('1/2');
    }
    const closed = finishSeason({ ...loaded, week: loaded.calendar.length });
    expect(closed.summary.objectives.find(o => o.label === youth(loaded)?.objective.label)?.hit).toBe(true);
  }
  const recalled = recallLoanedPlayer(loan, leaving.id)!;
  expect(youth(recalled)?.why).toContain('2/2');
  expect(recalled.departedLeagueLines?.some(p => p.id === leaving.id)).toBe(false);
  expect(startNextSeason({ ...loan, week: loan.calendar.length }).departedLeagueLines).toBeUndefined();
});
