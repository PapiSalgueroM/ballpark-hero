import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { LegaProReview } from '@/components/club-manager/LegaProReview';
import { lega2016Groups, lega2017Arrivals, lega2017Groups } from '@/lib/clubManagerLegaClubs';
import { legaReport } from '@/lib/clubManagerLegaPro';
import { legaPromotion2017 } from '@/lib/clubManagerLegaPro2017';

afterEach(cleanup);
const seed = 1718;
const field = lega2017Groups.flat();
const lower = (n: number) => Array.from({ length: n }, (_, i) => 'Qualifier ' + i);
const season = () => legaReport(2017, field, seed, {}, lower(36), true, true, undefined, true)!;

it('shows the away goals that settle a dead heat in cup group L', () => {
  const report = legaReport(2017, field, 4, {}, lower(36), true, true, undefined, true)!;
  const group = report.cup!.groups[9];
  expect(group.table.slice(0, 2).map(row => [row.club, row.pts, row.gf, row.ga])).toEqual([
    ['Akragas', 4, 4, 3], ['Catania', 4, 4, 3],
  ]);
  expect(group.results['Catania|Akragas']).toEqual([3, 3]);
  const view = render(<LegaProReview report={report} />);
  expect(view.container).toHaveTextContent('Akragas won the group on away goals (3 to 0).');
});

it('explains the smaller field in advance, and labels the later continuation without changing the older edition', () => {
  const previous = lega2016Groups.flat();
  const ages = Object.fromEntries(previous.map(c => [c, 25]));
  const view = render(<LegaProReview report={legaReport(2016, previous, seed, {}, lower(25), true, true, ages, true)!} />);
  expect(view.container).toHaveTextContent('The top 6 of 33 qualify from below.');
  expect(view.container).toHaveTextContent(lega2017Arrivals.join(', '));
  expect(view.container).toHaveTextContent('Next season, Serie C has three groups of 19.');
  expect(view.container).not.toHaveTextContent('2014/15 format');
  view.rerender(<LegaProReview report={legaReport(2018, previous, seed, {}, lower(33), true, true, undefined, true)!} />);
  expect(view.container).toHaveTextContent('From 2018/19, this save simulates Lega Pro using the 2014/15 format.');
  expect(view.container.querySelector('[aria-label="Fourth-place race"]')).toBeTruthy();
  view.rerender(<LegaProReview report={legaReport(2017, previous, seed, {}, lower(25), true, true)!} />);
  expect(view.container).toHaveTextContent('From 2017/18, this save simulates Lega Pro using the 2014/15 format.');
  expect(view.container).not.toHaveTextContent('national rounds');
});

it('shows three complete groups, cup and playoff draws with the saved scores and no automatic last-place drop', () => {
  const report = season(), { promotion, cup } = report;
  if (!cup || !('nationalSeeds' in promotion)) throw new Error('Missing 2017 report');
  const before = JSON.stringify(report);
  const { container } = render(<LegaProReview report={report} />);
  expect(container).toHaveTextContent('Serie C · 2017/18');
  expect(container).toHaveTextContent('Three groups of 19 play 36 games each.');
  expect(container).toHaveTextContent('The top 9 of 36 qualify from below.');
  expect(container).not.toHaveTextContent('finished last and go down');
  expect(container).not.toHaveTextContent('younger');
  expect(container).not.toHaveTextContent('\u2014');
  const locate = (label: string) => container.querySelector('[aria-label="' + label + '"]')!;
  for (const [i, group] of report.groups.entries()) {
    const name = 'Group ' + 'ABC'[i];
    const table = locate(name + ' final table');
    expect(table.querySelectorAll('tbody tr')).toHaveLength(19);
    const panel = table.closest('details')!;
    fireEvent.click(panel.querySelector('summary')!);
    const select = panel.querySelector('select')!;
    const club = group.table[18].club;
    fireEvent.click(select.closest('details')!.querySelector('summary')!);
    fireEvent.change(select, { target: { value: club } });
    const rows = select.closest('details')!.querySelector('table')!.tBodies[0].rows;
    expect(rows).toHaveLength(18);
    group.table.slice(0, 18).forEach(({ club: foe }, j) => {
      expect(rows[j].cells[1].textContent).toBe(group.results[club + '|' + foe].join('-'));
      expect(rows[j].cells[2].textContent).toBe([...group.results[foe + '|' + club]].reverse().join('-'));
    });
    expect(panel).toHaveTextContent('Group round two · ' + promotion.firstFields[i][0]);
    expect(panel).toHaveTextContent('First round · ' + promotion.firstFields[i].slice(1).join(', '));
    expect(locate(name + ' survival')).toHaveTextContent('Relegated · ' + group.survival.out.join(', '));
  }
  const draw = locate('Serie C Cup');
  expect(draw).toHaveTextContent('All 57 clubs');
  expect(draw).toHaveTextContent('keeps last season’s cup rule');
  expect(draw).toHaveTextContent('then goals scored, then away goals, then draw lots');
  expect(draw).toHaveTextContent('If it’s a draw, the away team sits out');
  expect(draw.querySelectorAll('table')).toHaveLength(10);
  expect(draw.querySelectorAll('ol > li')).toHaveLength(66);
  expect(draw).toHaveTextContent(cup.winner + ' win it');
  expect(locate('Cup playoff spot')).toHaveTextContent(promotion.cupBerth);
  const playoffs = locate('Promotion playoffs');
  expect(playoffs.querySelectorAll('ol > li')).toHaveLength(27);
  for (const [i, label] of ['National first round', 'Quarterfinals'].entries()) {
    const stage = playoffs.querySelector('[aria-label="' + label + '"]')!;
    expect(stage).toHaveTextContent('Seeds · ' + promotion.nationalSeeds[i].join(', '));
    for (const club of promotion.nationalEdges[i].clubs) expect(stage).toHaveTextContent(club);
  }
  expect(playoffs).toHaveTextContent(promotion.winner + ' go up');
  expect(JSON.stringify(report)).toBe(before);
});

it('explains a fourth-place fallback, all ten first-round byes and the win on penalties', () => {
  const report = season();
  const tables = report.groups.map(g => g.table);
  const finalists = { winner: tables[0][2].club, runnerUp: tables[1][18].club };
  const promotion = legaPromotion2017(tables, seed, (_a, _b, period) => period === 'penalties' ? [3, 4] : [0, 0], finalists)!;
  const { container } = render(<LegaProReview report={{ ...report, promotion, cup: { ...report.cup!, ...finalists } }} />);
  expect(container).toHaveTextContent(tables[0][3].club + ' join the national first round for finishing fourth');
  expect(container).toHaveTextContent(tables[0][10].club + ' got in from 11th');
  expect(container).toHaveTextContent('Join in round two · ' + promotion.firstFields.map(f => f[0]).join(', '));
  expect(container).toHaveTextContent('Straight to the national rounds · ' + promotion.byes.join(', '));
  expect(container).toHaveTextContent(promotion.winner + ' go up · 4-3 on penalties');
});
