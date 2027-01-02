import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SerieBSurvivalReview } from '@/components/club-manager/SerieBSurvivalReview';
import { LegaProReview } from '@/components/club-manager/LegaProReview';
import { PrimaDivisioneReview } from '@/components/club-manager/PrimaDivisioneReview';
import { sortItalianGroup } from '@/lib/clubManagerItalianMovement';
import { serieBSurvival } from '@/lib/clubManagerItalianSurvival';
import { lega2014Groups, legaArrivals } from '@/lib/clubManagerLegaClubs';
import { legaPromotion, legaReport, legaSurvival } from '@/lib/clubManagerLegaPro';
import { prima2011 } from '@/lib/clubManagerPrimaClubs';
import { primaSeason, type PrimaTable } from '@/lib/clubManagerPrimaDivisione';
import { primaExchange, primaSeasonReport } from '@/lib/clubManagerPrimaSeasons';

afterEach(cleanup);

const lower = (count: number) => Array.from({ length: count }, (_, i) => 'Qualifier ' + (i + 1));
const reportFor = (year: number) => legaReport(year, lega2014Groups.flat(), 201405, {}, lower(12))!;

it('keeps the old 2013 draw and shows all 23 new teams plus four earned places only for the reform', () => {
  const season = primaSeasonReport(2013, [...prima2011, 'Gubbio'], 201304, {})!;
  const drop = ['Drop A', 'Drop B', 'Drop C', 'Drop D'];
  const before = primaExchange(season, drop, lower(16), 201304, {})!;
  const merged = primaExchange(season, drop, lower(16), 201304, {}, true)!;
  const view = render(<PrimaDivisioneReview report={before.prima} />);
  expect(view.container).toHaveTextContent('Four groups of nine');
  expect(view.container).toHaveTextContent('Top 3 join');
  expect(view.container).not.toHaveTextContent('Lega Pro expands');
  view.rerender(<PrimaDivisioneReview report={merged.prima} />);
  const draw = view.container.querySelector('[aria-label="Next third-tier draw"]')!;
  expect(draw).toHaveTextContent('Lega Pro expands in 2014/15');
  expect(draw).not.toHaveTextContent('Four groups of nine');
  expect(draw).toHaveTextContent('Top 4 join');
  expect(draw).toHaveTextContent(legaArrivals.join(', '));
  expect(draw).toHaveTextContent(merged.prima.intake!.table.slice(0, 4).map(r => r.club).join(', '));
});

it('shows the real playoff draw, all three survival races and the qualifying cutoff in the Serie B review', () => {
  const report = reportFor(2014);
  const original = JSON.stringify(report);
  const second = Array.from({ length: 22 }, (_, i) => ({ club: 'Team ' + (i + 1), pts: 75 - i * 2 }));
  const survival = serieBSurvival(2014, second, () => [0, 0])!;
  const { container } = render(<SerieBSurvivalReview result={survival} club={survival.out[0]} promoted={report.promoted} lega={report} />);
  expect(container).toHaveTextContent('You’ve gone down with ' + survival.out[0]);
  expect(container).toHaveTextContent(report.promoted.join(', '));
  expect(container).not.toHaveTextContent('Four groups of nine');
  const section = container.querySelector('[aria-label="Lega Pro"]')!;
  expect(section).toHaveTextContent('Lega Pro · 2014/15');
  expect(section).not.toHaveTextContent('later seasons');
  expect(section).not.toHaveTextContent('\u2014');
  for (const [i, g] of report.groups.entries()) {
    const name = 'Group ' + 'ABC'[i];
    const table = section.querySelector<HTMLTableElement>('table[aria-label="' + name + ' final table"]')!;
    expect(table.tBodies[0].rows).toHaveLength(20);
    const header = table.closest('details')!.querySelector('summary')!;
    expect(header).toHaveTextContent(g.table[0].club + ' go up');
    expect(header).toHaveTextContent(g.table.filter(r => report.promotion.seeds.includes(r.club)).map(r => r.club).join(', '));
    const survival = section.querySelector('[aria-label="' + name + ' survival"]')!;
    expect(survival).toHaveTextContent(g.table[19].club + ' finished last');
    expect(survival).toHaveTextContent(g.survival.out.slice(1).join(', '));
    expect(survival.querySelectorAll('li')).toHaveLength(2);
    for (const tie of g.survival.ties) expect(survival).toHaveTextContent(tie.winner + ' stay up');
  }
  const race = section.querySelector<HTMLTableElement>('table[aria-label="Fourth-place teams"]')!;
  const fourths = report.groups.map(g => g.table[3].club);
  const order = Array.from(race.tBodies[0].rows, r => r.cells[0].textContent);
  expect(order.slice(0, 2)).toEqual(report.promotion.seeds.filter(c => fourths.includes(c)));
  expect(order[2]).toBe(fourths.find(c => !report.promotion.seeds.includes(c)));
  const draw = section.querySelector('[aria-label="Promotion playoffs"]')!;
  expect(draw).toHaveTextContent(report.promotion.winner + ' go up');
  const [seeds, ties] = draw.querySelectorAll('ol');
  expect(Array.from(seeds.children, c => c.textContent)).toEqual(report.promotion.seeds);
  expect(ties.children).toHaveLength(7);
  for (const [i, tie] of report.promotion.ties.entries()) {
    expect(ties.children[i]).toHaveTextContent(tie.stage);
    expect(ties.children[i]).toHaveTextContent(tie.winner);
  }
  const next = section.querySelector('[aria-label="Next Lega Pro draw"]')!;
  expect(next).toHaveTextContent(report.intake.table.slice(0, 9).map(r => r.club).join(', '));
  expect(next).toHaveTextContent('Top 9 join');
  expect(next).toHaveTextContent('Coppa Italia');
  expect(next).toHaveTextContent('waiting list');
  expect(next).toHaveTextContent('Clubs on the Serie B waiting list sit out this draw.');
  expect(next).not.toHaveTextContent('keep their places');
  expect(JSON.stringify(report)).toBe(original);
});

it('shows both legs from the selected club’s perspective and labels later seasons as a repeated format', () => {
  const report = reportFor(2015);
  const original = JSON.stringify(report);
  const { container } = render(<LegaProReview report={report} />);
  expect(container).toHaveTextContent('Lega Pro · 2015/16');
  expect(container).toHaveTextContent('keeps the 2014/15 format for later seasons');
  const tables: PrimaTable[] = [...report.groups, report.intake];
  const selects = container.querySelectorAll('select');
  expect(selects).toHaveLength(4);
  for (const [i, group] of tables.entries()) {
    const select = selects[i];
    const scores = select.closest('details')!;
    const parent = scores.parentElement!.closest('details')!;
    fireEvent.click(parent.querySelector('summary')!);
    fireEvent.click(scores.querySelector('summary')!);
    const club = group.table[group.table.length - 1].club;
    fireEvent.change(select, { target: { value: club } });
    const table = scores.querySelector('table')!;
    expect(table).toHaveAttribute('aria-label', club + ' results');
    const rows = group.table.filter(r => r.club !== club);
    expect(table.tBodies[0].rows).toHaveLength(rows.length);
    for (const [j, opponent] of rows.entries()) {
      const home = group.results[club + '|' + opponent.club];
      const away = group.results[opponent.club + '|' + club];
      expect(Array.from(table.tBodies[0].rows[j].cells, cell => cell.textContent))
        .toEqual([opponent.club, home.join('-'), away[1] + '-' + away[0]]);
    }
  }
  expect(JSON.stringify(report)).toBe(original);
});

it('explains a draw for the final place and keeps the shootout separate from the aggregate', () => {
  const seed = 451;
  const groups = lega2014Groups.map(clubs => {
    const ledger = primaSeason(clubs, () => [0, 0]);
    const table = sortItalianGroup(ledger, 20, seed)!;
    const survival = legaSurvival(table.map(r => r.club), () => [0, 0])!;
    return { table, results: ledger.results, survival };
  });
  const promotion = legaPromotion(groups.map(g => g.table), seed, (_, __, period) =>
    period === 'penalties' ? [3, 5] : [0, 0])!;
  const promoted = [...groups.map(g => g.table[0].club), promotion.winner];
  const report = { ...reportFor(2014), groups, promotion, promoted };
  const through = promotion.seeds[7];
  const missed = groups.map(g => g.table[3].club).find(c => !promotion.seeds.includes(c))!;
  const view = render(<LegaProReview report={report} />);
  const race = view.container.querySelector('[aria-label="Fourth-place race"]')!;
  expect(race).toHaveTextContent('They drew lots. ' + through + ' took the last spot ahead of ' + missed);
  expect(view.container).toHaveTextContent('All 20 teams level on points count in the head-to-head table.');
  const draw = view.container.querySelector('[aria-label="Promotion playoffs"]')!;
  expect(draw).toHaveTextContent(promotion.winner + ' go up · 0-0 on aggregate · 5-3 on penalties');
  expect(draw.textContent?.match(/5-3 on penalties/g)).toHaveLength(7);
});
