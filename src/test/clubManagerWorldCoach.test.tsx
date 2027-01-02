import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { WorldCoachHonour } from '@/components/club-manager/WorldCoachHonour';
import {
  beginLeagueCoachSeason, finishSeason, loadCareer, playNextEntry, SAVE_KEY, saveCareer, startCareer, startNextSeason,
  type CareerState, type ClubSeasonAward, type TableRow,
} from '@/lib/clubManager';
import { worldCoachBallot, worldCoachBonus, type CoachLeague, WORLD_COACH_XP } from '@/lib/clubManagerWorldCoach';
import { saveFence } from '@/lib/saveFence';

function stream(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
});

function sample(clubName: string) {
  const chairs = { A: ['First', 1, 20, 8, 6, 55, 33], B: ['Second', 1, 22, 10, 6, 68, 42] };
  return { clubName, season: 1, leagueCoachBook: { season: 1, league: clubName, rows: chairs } } as unknown as CareerState;
}
const tables: CoachLeague[] = [
  { id: 'A', name: 'One', rows: [{ club: 'A', w: 20, d: 8, l: 6, pts: 68, gf: 55, ga: 33 } as TableRow] },
  { id: 'B', name: 'Two', rows: [{ club: 'B', w: 22, d: 10, l: 6, pts: 76, gf: 68, ga: 42 } as TableRow] },
];
const top: ClubSeasonAward = {
  leagues: 2,
  winner: { club: 'A', points: 4, evidence: [{ kind: 'league-winner', league: 'One', points: 4 }] },
  runnersUp: [{ club: 'B', points: 4, evidence: [{ kind: 'league-winner', league: 'Two', points: 4 }] }],
};

it('compares results per match, shares ties and ignores the human seat when scoring campaigns', () => {
  for (const club of ['A', 'B']) {
    const career = sample(club);
    const award = worldCoachBallot(2016, tables, top, career)!;
    expect(award.winners.map(w => [w.club, w.score, w.rank])).toEqual([['A', 50, 1], ['B', 50, 1]]);
    expect(award.winners.filter(w => w.mine).map(w => w.club)).toEqual([club]);
    const page = render(<WorldCoachHonour award={award} />);
    expect(page.container).toHaveTextContent('World Coach of the Season');
    expect(page.container).not.toHaveTextContent('Cruyff');
    expect(page.container).toHaveTextContent('shares the honour');
    page.unmount();
    for (const kind of ['played-ucl', 'watched-ucl'] as const) {
      const results = structuredClone(top);
      results.runnersUp![0].evidence.push({ kind, stage: 'winner', points: 8 });
      const resolved = worldCoachBallot(2027, tables, results, career)!;
      expect(resolved.winners).toHaveLength(1);
      expect(resolved.winners[0]).toMatchObject({ club: 'B', score: 90, rank: 1 });
      expect(resolved.shortlist![0]).toMatchObject({ club: 'A', score: 50, rank: 2 });
    }
    const penalty = structuredClone(tables);
    penalty[1].rows[0].pts -= 10;
    expect(worldCoachBallot(2027, penalty, top, career)?.winners[0].club).toBe('A');
  }
});

it('requires another complete league and a full personal ledger before granting individual credit', () => {
  const career = sample('A');
  expect(worldCoachBallot(2027, tables.slice(0, 1), top, career)).toBeUndefined();
  expect(worldCoachBallot(2027, tables, top, { ...career, leagueCoachBook: undefined })).toBeUndefined();
  career.leagueCoachBook!.rows.A[2]--;
  const result = worldCoachBallot(2027, tables, top, career)!;
  expect(result.winners.every(c => !c.mine && !c.coach)).toBe(true);
  const page = render(<WorldCoachHonour award={result} />);
  expect(page.container).toHaveTextContent('Coaching staff');
  expect(page.container).not.toHaveTextContent('You won');
});

it('settles a played season once, restores the ballot, pays 60 XP next season and keeps team trophies unchanged', () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 0, 15));
  const random = vi.spyOn(Math, 'random').mockImplementation(stream(1));
  let c = beginLeagueCoachSeason(startCareer('Real Madrid', 'now', undefined, undefined, undefined, undefined, { noWorldComps: true }));
  c = loadCareer(JSON.stringify(c))!;
  for (let i = 0; i < 160 && c.week < c.calendar.length && !c.sacked; i++) {
    c = playNextEntry(c, { skipHalftime: true, noCoach: true }).state;
  }
  expect(c.week).toBe(c.calendar.length);
  const { state, summary } = finishSeason(c);
  const award = summary.worldCoachAward!;
  const winner = award.winners[0];
  expect(winner).toMatchObject({ club: 'Real Madrid', rank: 1, mine: true, position: 1, ucl: 'winner' });
  expect(winner.score).toBe(70 + Math.round(winner.points / winner.matches * 100) / 10);
  expect(award.leagues).toBeGreaterThanOrEqual(15);
  expect(award.shortlist).toHaveLength(4);
  expect(state.history.at(-1)?.worldCoachAward).toEqual(award);
  expect(saveCareer(state)).toBe(true);
  const resumed = loadCareer()!;
  expect(resumed.pendingSummary?.worldCoachAward).toEqual(award);
  expect(finishSeason(resumed).summary.worldCoachAward).toEqual(award);
  const page = render(<WorldCoachHonour award={award} />);
  fireEvent.click(page.container.querySelector('summary')!);
  expect(page.container.querySelector('details')?.open).toBe(true);
  expect(page.container.querySelectorAll('li')).toHaveLength(5);
  expect(page.container).toHaveTextContent('Johan Cruyff Trophy');
  expect(page.container).toHaveTextContent('You won +60 XP');
  expect(page.container).toHaveTextContent('Champions League winner +40');
  expect(worldCoachBonus(resumed)).toBe(WORLD_COACH_XP);
  random.mockImplementation(stream(39));
  const base = startNextSeason({ ...resumed, pendingSummary: { ...resumed.pendingSummary!, worldCoachAward: undefined } });
  random.mockImplementation(stream(39));
  const next = startNextSeason(loadCareer()!);
  expect(next.managerXp!.xp - base.managerXp!.xp).toBe(60);
  expect(next.trophies).toEqual(base.trophies);
  expect(next.history.at(-1)?.worldCoachAward).toEqual(award);
  expect(worldCoachBonus(next)).toBe(0);
  expect(saveCareer(next)).toBe(true);
  expect(worldCoachBonus(loadCareer()!)).toBe(0);
}, 120000);
