import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CupBracketCard } from '@/components/club-manager/CupBracketCard';
import { fixtureFor, loadCareer, registerLeagueOverrides, startCareer, type CareerState, type CupRound } from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const rules = { historicalGermanPyramid: 1, historicalGermanTier: 1, historicalEnglishPyramid: 1,
  historicalAcademyIds: 1, historicalMatchdayCover: 1, openingEnglishSeed: 143 } as const;
const start = (club: string, era: 'era2010' | 'era2020', clock = true) =>
  startCareer(club, era, undefined, undefined, undefined, undefined, clock ? { ...rules, faCupClock: 1 } : rules);

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('english cup clock')); });
afterEach(() => { cleanup(); registerLeagueOverrides(null); vi.restoreAllMocks(); });

function extra(career: CareerState, season: number, round: CupRound) {
  const fx = fixtureFor({ ...career, season, cupRound: round, cupDraw: { ...career.cupDraw, [round]: 'Coventry City' } },
    { type: 'cup', round: 0, cupRound: round });
  expect(fx?.competition).toBe('cup');
  return !!fx?.extraTime;
}

it.each(['R16', 'QF', 'SF', 'F'] as const)('uses the year of the match for %s in a linked English career', round => {
  const s = start('Everton', 'era2010');
  expect(s.faCupClock).toBe(1);
  expect(extra(s, 8, round)).toBe(false);
  for (let season = 9; season <= 16; season++) expect(extra(s, season, round)).toBe(true);
  expect(extra(s, 17, round)).toBe(false);
});

it('keeps existing editions and other countries on their own rules', () => {
  const old = loadCareer(JSON.stringify(start('Everton', 'era2020', false)))!;
  expect(old.faCupClock).toBeUndefined();
  expect(extra(old, 1, 'R16')).toBe(false);
  const foreign = start('Real Madrid', 'era2020');
  expect(foreign.faCupClock).toBeUndefined();
  expect(extra(foreign, 1, 'R16')).toBe(false);
  const fresh = loadCareer(JSON.stringify(start('Everton', 'era2020')))!;
  expect(fresh.faCupClock).toBe(1);
  expect(extra(fresh, 1, 'R16')).toBe(true);
  expect(fixtureFor(fresh, fresh.calendar.find(e => e.type === 'league')!)?.extraTime).toBeUndefined();
});

function ground(s: CareerState, round: CupRound, first: boolean) {
  const club = s.clubName;
  const other = 'Coventry City';
  const tie = { round, slot: 0, mine: true, home: first ? club : other, away: first ? other : club,
    homeGoals: null, awayGoals: null, winner: null };
  return fixtureFor({ ...s, cupRound: round, cupDraw: { ...s.cupDraw, [round]: other }, cupBracket: [tie] },
    { type: 'cup', round: 0, cupRound: round })!.home;
}

it.each(['R16', 'QF', 'SF', 'F'] as const)('follows the first club in the draw until the FA selects a venue, %s', round => {
  const fresh = start('Everton', 'era2020');
  const old = start('Everton', 'era2020', false);
  const early = start('Everton', 'era2010');
  for (const first of [true, false]) {
    const legacy = round === 'F' ? null : round !== 'QF';
    expect(ground(fresh, round, first)).toBe(round === 'SF' || round === 'F' ? null : first);
    expect(ground(old, round, first)).toBe(legacy);
    expect(ground(early, round, first)).toBe(legacy);
  }
});

const modernRules = { ...rules, faCup2026: 1 } as const;

it.each(['R16', 'QF', 'SF', 'F'] as const)('continues a new English %s tie to 120 after 2025-26', round => {
  const fresh = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, modernRules);
  const old = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, rules);
  expect(extra(old, 1, round)).toBe(false);
  expect(extra(fresh, 1, round)).toBe(true);
  expect(extra(fresh, 8, round)).toBe(true);
  const restored = loadCareer(JSON.stringify(fresh))!;
  expect(restored.faCup2026).toBe(1);
  expect(extra(restored, 1, round)).toBe(true);
  const historical = startCareer('Everton', 'era2010', undefined, undefined, undefined, undefined, { ...modernRules, faCupClock: 1 });
  expect(extra(historical, 8, round)).toBe(false);
  expect(extra(historical, 16, round)).toBe(true);
  expect(extra(historical, 17, round)).toBe(true);
  expect(ground(fresh, round, true)).toBe(round === 'SF' || round === 'F' ? null : true);
  expect(ground(fresh, round, false)).toBe(round === 'SF' || round === 'F' ? null : false);
});

it('keeps the new clock out of other cups and refuses invalid rule markers', () => {
  const foreign = startCareer('Real Madrid', 'now', undefined, undefined, undefined, undefined, modernRules);
  expect(extra(foreign, 1, 'F')).toBe(false);
  const fresh = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, modernRules);
  expect(loadCareer(JSON.stringify({ ...fresh, faCup2026: 2 }))).toBeNull();
  const daily = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, { ...modernRules, noWorldComps: true });
  expect(daily.faCup2026).toBeUndefined();
  expect(extra(daily, 1, 'F')).toBe(false);
  const lower = startCareer('Norwich City', 'now', undefined, undefined, undefined, undefined, modernRules);
  expect(extra(lower, 1, 'R16')).toBe(true);
});

it('reports the actual decider for each tie in the same bracket', () => {
  const s = start('Everton', 'era2020');
  const [a, b, c] = s.cupBracket!;
  Object.assign(a, { homeGoals: 2, awayGoals: 1, winner: a.home, aet: true });
  Object.assign(b, { homeGoals: 0, awayGoals: 0, winner: b.away, aet: true, pens: true });
  Object.assign(c, { homeGoals: 1, awayGoals: 1, winner: c.home, pens: true });
  const view = render(<CupBracketCard career={s} />);
  expect(view.container.textContent).toContain(a.home + ' win in extra time.');
  expect(view.container.textContent).toContain('Level after extra time. ' + b.away + ' win on penalties.');
  expect(view.container.textContent).toContain('Level after 90. ' + c.home + ' win on penalties.');
});
