import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { LeagueChampions } from '@/components/soccer/LeagueChampions';
import { germanSecondTierRecord, germanLedgerName } from '@/lib/soccerGermanSecondTier';
import { historicalBundesligaMembers } from '@/lib/soccerCareerHistoricalBundesliga';
import { recordedGermanPlayoff } from '@/lib/soccerBundesligaPlayoff';
import { BUNDESLIGA_FIXTURES_2026 } from '@/data/clubManagerBundesligaFixtures2026';
import { BUNDESLIGA2_FIXTURES_2026 } from '@/data/clubManagerBundesliga2Fixtures2026';

afterEach(cleanup);
const years = Array.from({ length: 21 }, (_, i) => i + 2005);

it('checks all 378 entries, 6,426 games, 17,826 goals and the eight point deductions', () => {
  const penalties = [];
  let goals = 0, games = 0;
  for (const y of years) {
    const rows = germanSecondTierRecord(y)!;
    expect(new Set(rows.map(row => row.club)).size).toBe(18);
    expect(rows.map(r => r.position)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    let wins = 0, draws = 0, lost = 0, gf = 0, ga = 0;
    for (const [i, row] of rows.entries()) {
      expect(row.w + row.d + row.l).toBe(34);
      expect([row.w, row.d, row.l, row.gf, row.ga, row.points].every(n => Number.isSafeInteger(n) && n >= 0)).toBe(true);
      const previous = rows[i - 1];
      if (previous) {
        expect(previous.points).toBeGreaterThanOrEqual(row.points);
        if (previous.points === row.points) expect(previous.gf - previous.ga).toBeGreaterThanOrEqual(row.gf - row.ga);
      }
      if (row.deduction) penalties.push([y, row.club, row.deduction, row.points]);
      wins += row.w;
      draws += row.d;
      lost += row.l;
      gf += row.gf;
      ga += row.ga;
    }
    expect(gf).toEqual(ga);
    expect(wins).toEqual(lost);
    expect(wins + draws / 2).toBe(306);
    goals += gf;
    games += wins + draws / 2;
  }
  expect([games, goals]).toEqual([6426, 17826]);
  expect(penalties).toEqual([
    [2007, 'TuS Koblenz', 6, 41], [2008, 'TuS Koblenz', 3, 38], [2009, 'Arminia Bielefeld', 4, 49],
    [2010, '1860 München', 2, 50], [2010, 'Arminia Bielefeld', 3, 17], [2014, 'Sandhausen', 3, 39],
    [2014, 'Aalen', 2, 31], [2015, 'Sandhausen', 3, 40],
  ]);
});

it('reconciles every German promotion and relegation with both following fields, including the 2026 calendars', () => {
  let up = 0, direct = 0, down = 0;
  for (const y of years) {
    const before = historicalBundesligaMembers(y, 'Bayern Munich')!.map(germanLedgerName);
    const after = (y === 2025 ? BUNDESLIGA_FIXTURES_2026.clubs : historicalBundesligaMembers(y + 1, 'Bayern Munich')!).map(germanLedgerName);
    const next = (y === 2025 ? BUNDESLIGA2_FIXTURES_2026.clubs : germanSecondTierRecord(y + 1)!.map(r => r.club)).map(germanLedgerName);
    const rows = germanSecondTierRecord(y)!;
    expect(new Set([...before, ...rows.map(r => germanLedgerName(r.club))]).size).toBe(36);
    expect(new Set([...after, ...next]).size).toBe(36);
    const promoted = rows.filter(r => r.promoted).map(r => germanLedgerName(r.club)).sort();
    expect(promoted).toEqual(after.filter(c => !before.includes(c)).sort());
    const drop = before.filter(c => !after.includes(c));
    expect(drop).toHaveLength(promoted.length);
    expect(drop.every(c => next.includes(c))).toBe(true);
    const tie = recordedGermanPlayoff(y);
    expect(rows.filter(r => r.playoff).map(r => germanLedgerName(r.club))).toEqual(tie ? [germanLedgerName(tie.second)] : []);
    expect(rows.filter(r => r.promoted && !r.playoff)).toHaveLength(y < 2008 ? 3 : 2);
    up += promoted.length;
    down += drop.length;
    direct += rows.filter(r => r.promoted && !r.playoff).length;
  }
  expect([up, direct, down]).toEqual([49, 45, 49]);
});

it('shows the published points, separates playoff results, and respects the edition and save cutoff', () => {
  for (const year of [1999, 2004, 2026, Infinity, NaN, 2010.5]) expect(germanSecondTierRecord(year)).toBeNull();
  const view = render(<LeagueChampions through={2018} />);
  fireEvent.click(screen.getByText('League champions · Real history'));
  const germany = (value: string) => fireEvent.change(screen.getByLabelText('Count titles by country'), { target: { value } });
  const change = (value: string) => fireEvent.change(screen.getByLabelText('Champions by season'), { target: { value } });
  const table = (label: string) => {
    fireEvent.click(screen.getByText('2. Bundesliga · ' + label));
    const el = screen.getByRole('table', { name: '2. Bundesliga ' + label });
    expect(el).toBeVisible();
    expect(within(el).getAllByRole('row')).toHaveLength(19);
    return within(el);
  };
  germany('Germany');
  expect(table('2018-19').getByRole('row', { name: /Union Berlin/ })).toHaveTextContent('Up via playoff');
  change('2010');
  expect(table('2010-11').getByRole('row', { name: /Bochum/ })).toHaveTextContent('Lost playoff');
  expect(screen.getByText(/Arminia Bielefeld lost 3 points/)).toBeVisible();
  change('2007');
  const early = table('2007-08');
  expect(early.getByRole('row', { name: /Köln/ })).toHaveTextContent('Promoted');
  expect(early.getByRole('row', { name: /TuS Koblenz/ })).toHaveTextContent('41*');
  expect(screen.getByText(/TuS Koblenz lost 6 points/)).toBeVisible();
  germany('Spain');
  expect(screen.queryByText(/2\. Bundesliga/)).toBeNull();
  germany('Germany');
  view.rerender(<LeagueChampions through={2004} />);
  expect(screen.queryByText(/2\. Bundesliga/)).toBeNull();
  expect(screen.queryByText(/TuS Koblenz/)).toBeNull();
});
