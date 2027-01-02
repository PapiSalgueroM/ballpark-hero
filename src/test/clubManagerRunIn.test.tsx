import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import PremierRunIn from '@/components/club-manager/PremierRunIn';
import {
  careerLeagueOf, careerRoundPairs, engineRegistrations, restoreEngineRegistrations, sortedLeagueTable,
  startCareer, type CareerState,
} from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { sameLeagueMembers } from '@/lib/clubManagerMembership';
import { premierRunIn } from '@/lib/clubManagerRunIn';
import { keyedRng } from '@/lib/keyedRng';

const old = engineRegistrations();
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
afterEach(() => {
  cleanup();
  restoreEngineRegistrations(old);
  Math.random = random;
});

function lastDay() {
  Math.random = keyedRng('survival choices');
  const c = startCareer('West Brom', 'era2015', undefined, undefined, undefined, undefined, {
    historicalEnglishPyramid: 1, historicalGermanPyramid: 1, historicalGermanTier: 1,
  });
  c.week = c.calendar.findIndex(e => e.type === 'league' && e.round === 37);
  const fixtures = careerRoundPairs(c, 37);
  const rival = fixtures.find(pair => pair.includes(c.clubName))!.find(name => name !== c.clubName)!;
  const bottom = fixtures.find(pair => !pair.includes(c.clubName))!;
  c.table = c.leagueClubs.map(club => {
    const pts = bottom.includes(club) ? 21 : club === c.clubName ? 37 : club === rival ? 38 : 60;
    const w = Math.floor(pts / 3), d = pts % 3;
    return { club, w, d, l: 37 - w - d, pts, gf: 40, ga: 40 };
  });
  return { c, rival };
}

it('shows the current points gap and lets the manager compare all three results without playing the fixture', () => {
  const { c, rival } = lastDay();
  const before = JSON.stringify(c);
  render(<PremierRunIn career={c} rows={sortedLeagueTable(c)} leagueId={careerLeagueOf(c).id} />);
  const region = screen.getByRole('region', { name: 'Premier League run-in' });
  expect(region).toHaveTextContent('1 point behind ' + rival + ' in 17th');
  expect(region).toHaveTextContent('Final day against ' + rival);
  expect(region).toHaveTextContent('40 points. Enough to stay up');
  const click = (name: string) => fireEvent.click(within(region).getByRole('button', { name }));
  click('Draw');
  expect(region).toHaveTextContent('38 points. That leaves your club in the bottom three');
  click('Loss');
  expect(region).toHaveTextContent('37 points. That leaves your club in the bottom three');
  click('Win');
  expect(region).toHaveTextContent('40 points. Enough to stay up');
  expect(JSON.stringify(c)).toBe(before);
});

it('treats level points as undecided with a fixture left and reads goal difference after the whistle', () => {
  const { c, rival } = lastDay();
  const mine = c.table.find(r => r.club === c.clubName)!;
  Object.assign(mine, { pts: 38, d: 2, l: 23, gf: 41 });
  const read = () => premierRunIn(c, sortedLeagueTable(c), 'premier2015')!;
  expect(read().gap).toEqual({ club: rival, position: 18, points: 0 });
  expect(read().scenarios.map(o => o.verdict)).toEqual(['above', 'open', 'below']);
  for (const row of c.table) { row.d++; row.pts++; }
  c.week++;
  expect(read().status).toBe('finishedAbove');
  expect(read().tiebreak).toContain('Goal difference put West Brom above ' + rival);
  expect(read().scenarios).toEqual([]);
});

it('hides forecasts on unlinked saves, other divisions and duplicate registrations', () => {
  const { c } = lastDay();
  const rows = sortedLeagueTable(c);
  const read = (change: Partial<CareerState>, league = 'premier2015') => premierRunIn({ ...c, ...change }, rows, league);
  expect(read({ historicalEnglishPyramid: undefined })).toBeNull();
  expect(read({}, 'championship2015')).toBeNull();
  expect(read({ leagueOverrides: undefined })).toBeNull();
  const wrong = [...c.leagueClubs];
  wrong[0] = wrong[1];
  expect(sameLeagueMembers(c.leagueClubs, wrong)).toBe(false);
  expect(sameLeagueMembers(wrong, c.leagueClubs)).toBe(false);
  expect(sameLeagueMembers([...c.leagueClubs].reverse(), c.leagueClubs)).toBe(true);
  expect(read({ leagueClubs: wrong })).toBeNull();
});
