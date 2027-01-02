import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { LegaProReview } from '@/components/club-manager/LegaProReview';
import { GroupDecider } from '@/components/club-manager/PrimaDivisioneReview';
import { completeLeagueFinish } from '@/lib/clubManagerLeagueFinish';
import { lega2014Groups, lega2015Arrivals, lega2015Groups } from '@/lib/clubManagerLegaClubs';
import { legaExchange, legaPromotion, legaReport, legaSurvival, legaTable2015, type LegaReport } from '@/lib/clubManagerLegaPro';
import { primaSeason } from '@/lib/clubManagerPrimaDivisione';

afterEach(cleanup);

const lower = (n: number) => Array.from({ length: n }, (_, i) => 'Qualifier ' + (i + 1));
const fromB = ['Drop A', 'Drop B', 'Drop C', 'Drop D'];
const seed = 5433;

function qualifying(container: HTMLElement, report: LegaReport, count: number, spots: number) {
  const next = container.querySelector('[aria-label="Next Lega Pro draw"]')!;
  expect(next).toHaveTextContent('Top ' + spots + ' join');
  expect(next).toHaveTextContent(report.intake.table.slice(0, spots).map(row => row.club).join(', '));
  const table = next.querySelector<HTMLTableElement>('table[aria-label="Qualifying table"]')!;
  expect(table.tBodies[0].rows).toHaveLength(count);
  const select = next.querySelector('select')!;
  expect(select.options).toHaveLength(count);
  return next;
}

it('shows the six newcomers competing for three places before the 2015/16 contraction', () => {
  const report = legaReport(2014, lega2014Groups.flat(), seed, {}, lower(12), true)!;
  const { container } = render(<LegaProReview report={report} />);
  expect(container).toHaveTextContent('Three groups of 20');
  const next = qualifying(container, report, 18, 3);
  expect(next).toHaveTextContent('Lega Pro drops to 54 clubs in 2015/16.');
  expect(next).toHaveTextContent('The top 3 of 18 qualify from below.');
  expect(next).toHaveTextContent(lega2015Arrivals.join(', '));
  expect(Array.from(next.querySelectorAll('option'), o => o.value)).toEqual(expect.arrayContaining(lega2015Arrivals));
  expect(next).not.toHaveTextContent('Nine clubs earned');
  const summer = legaExchange(report, fromB)!;
  expect(report.entries.every(c => summer.outside.includes(c))).toBe(true);
  expect(summer.outside).toHaveLength(54);
});

it('shows each 18-team survival race and all 34 scores from the selected club’s perspective', () => {
  const report = legaReport(2015, lega2015Groups.flat(), seed, {}, lower(24), true)!;
  const before = JSON.stringify(report);
  const { container } = render(<LegaProReview report={report} />);
  expect(container).toHaveTextContent('Lega Pro · 2015/16');
  expect(container).toHaveTextContent('Three groups of 18 play home and away. That’s 34 games each.');
  expect(container).not.toHaveTextContent('2014/15 format');
  expect(container).not.toHaveTextContent('\u2014');
  for (const [i, group] of report.groups.entries()) {
    const name = 'Group ' + 'ABC'[i];
    const table = container.querySelector<HTMLTableElement>('table[aria-label="' + name + ' final table"]')!;
    const panel = table.closest('details')!;
    fireEvent.click(panel.querySelector('summary')!);
    const rows = Array.from(table.tBodies[0].rows);
    expect(rows).toHaveLength(18);
    const cutoffs = rows.flatMap((row, n) => row.classList.contains('border-b') ? [n + 1] : []);
    expect(cutoffs.slice(-2)).toEqual([13, 17]);
    const order = group.table.map(r => r.club);
    const survival = panel.querySelector('[aria-label="' + name + ' survival"]')!;
    expect(survival).toHaveTextContent(order[17] + ' finished last');
    expect(survival).toHaveTextContent('14th play 17th and 15th play 16th');
    const ties = survival.querySelectorAll('li');
    expect(ties).toHaveLength(2);
    for (const [j, tie] of ties.entries()) {
      expect(tie).toHaveTextContent(order[13 + j]);
      expect(tie).toHaveTextContent(order[16 - j]);
      expect(tie).toHaveTextContent(group.survival.ties[j].winner + ' stay up');
    }
    const select = panel.querySelector('select')!;
    const results = select.closest('details')!;
    fireEvent.click(results.querySelector('summary')!);
    const club = order[17];
    fireEvent.change(select, { target: { value: club } });
    const scores = results.querySelector('table')!;
    expect(scores).toHaveAttribute('aria-label', club + ' results');
    const played = Array.from(scores.tBodies[0].rows, row => Array.from(row.cells, c => c.textContent));
    expect(played).toEqual(order.slice(0, 17).map(opp => [
      opp, group.results[club + '|' + opp].join('-'), [...group.results[opp + '|' + club]].reverse().join('-'),
    ]));
  }
  expect(JSON.stringify(report)).toBe(before);
});

it('shows 15 qualifiers at expansion and the simulated 60-club format from the next draw', () => {
  const report = legaReport(2015, lega2015Groups.flat(), seed, {}, lower(24), true)!;
  const view = render(<LegaProReview report={report} />);
  const next = qualifying(view.container, report, 24, 15);
  expect(next).toHaveTextContent('Lega Pro returns to 60 clubs in 2016/17.');
  expect(next).toHaveTextContent('The top 15 of 24 qualify from below.');
  expect(next).not.toHaveTextContent('New to qualifying');
  const summer = legaExchange(report, fromB)!;
  const expanded = legaReport(2016, summer.outside, seed, {}, summer.lowerPool, true)!;
  view.rerender(<LegaProReview report={expanded} />);
  expect(view.container).toHaveTextContent('Lega Pro · 2016/17');
  expect(view.container).toHaveTextContent('Three groups of 20');
  expect(view.container).toHaveTextContent('simulates Lega Pro using the 2014/15 format');
  expect(view.container).not.toHaveTextContent('34 games each');
  const regular = qualifying(view.container, expanded, 18, 9);
  expect(regular).toHaveTextContent('The top 9 of 18 qualify from below.');
  expect(regular).not.toHaveTextContent('returns to 60 clubs');
});

it('leaves the 2014-only edition on its original draw even in 2015/16', () => {
  const old = legaReport(2015, lega2014Groups.flat(), seed, {}, lower(12))!;
  const { container } = render(<LegaProReview report={old} />);
  expect(container).toHaveTextContent('Lega Pro · 2015/16');
  expect(container).toHaveTextContent('keeps the 2014/15 format for later seasons');
  expect(container).toHaveTextContent('Three groups of 20');
  expect(container).not.toHaveTextContent('14th play 17th');
  expect(container).toHaveTextContent('This save breaks any remaining tie on goals scored, then by drawing lots.');
  expect(container).not.toHaveTextContent('fewer home losses');
  expect(qualifying(container, old, 12, 9)).toHaveTextContent('Nine clubs earned a spot from below.');
});

// Group A takes the first spot outright. In B and C, fourth and fifth
// split two draws. Change only results against the rest of the group so
// the clubs still match on points and both goal totals.
function closeRace(rule: 'wins' | 'away wins' | 'home losses') {
  const groups = lega2015Groups.map((clubs, i) => {
    const ledger = primaSeason(clubs, (home, away) => {
      const h = clubs.indexOf(home), a = clubs.indexOf(away);
      const contenders = [3, 4];
      if (i && contenders.includes(h) && contenders.includes(a)) return [0, 0];
      const atHome = contenders.includes(h);
      const side = atHome ? h : a, opponent = atHome ? a : h;
      if (i && contenders.includes(side)) {
        const better = i === 1 && side === 3;
        if (rule === 'wins' && !better) {
          // One win and two losses become three draws for the same points.
          if (opponent === 5 && atHome) return [1, 1];
          if (opponent === 2) return [0, 0];
          if (opponent === 1 && atHome) return [0, 2];
        }
        if (rule === 'away wins' && opponent === 5 && better === atHome) return [0, 0];
        if (rule === 'home losses' && opponent === 0 && better === atHome) return [0, 0];
      }
      return h < a ? [1, 0] : [0, 1];
    });
    expect(completeLeagueFinish(ledger, 18)).toBe(true);
    const table = legaTable2015(ledger.table, ledger.results, seed);
    const survival = legaSurvival(table.map(r => r.club), () => [0, 0])!;
    return { table, results: ledger.results, survival };
  });
  const promotion = legaPromotion(groups.map(g => g.table), seed, () => [1, 0], groups.map(g => g.results))!;
  const promoted = [...groups.map(g => g.table[0].club), promotion.winner];
  return { ...legaReport(2015, lega2015Groups.flat(), seed, {}, lower(24), true)!, groups, promotion, promoted };
}

it.each([
  ['wins', 'on wins (26 to 25)'],
  ['away wins', 'on away wins (13 to 12)'],
  ['home losses', 'with fewer home losses (2 to 3)'],
] as const)('explains the deciding %s within a group and across fourth-place teams', (rule, explanation) => {
  const report = closeRace(rule);
  const [, b, c] = report.groups;
  const fourth = b.table[3], fifth = b.table[4], missed = c.table[3];
  expect(fourth.club).toBe(lega2015Groups[1][3]);
  expect(report.promotion.seeds[7]).toBe(fourth.club);
  for (const row of [fifth, missed]) {
    expect(row).toMatchObject({ pts: fourth.pts, gf: fourth.gf, ga: fourth.ga });
  }
  const { container } = render(<LegaProReview report={report} />);
  const group = container.querySelector('[aria-label="Group B final table"]')!.closest('details')!;
  expect(group).toHaveTextContent(fourth.club + ' finish ahead of ' + fifth.club + ' ' + explanation);
  const race = container.querySelector('[aria-label="Fourth-place race"]')!;
  expect(race).toHaveTextContent(fourth.club + ' edged out ' + missed.club + ' ' + explanation);
  expect(race).not.toHaveTextContent('They drew lots.');
  expect(race).toHaveTextContent('wins, fewer losses, away wins and fewer home losses');
  expect(container).toHaveTextContent('Head-to-head points and then head-to-head goal difference');
});

it('keeps head-to-head ahead of away wins and leaves 18-club qualifying on its original rules', () => {
  const clubs = lega2015Groups[0];
  const ledger = primaSeason(clubs, (home, away) => {
    const h = clubs.indexOf(home), a = clubs.indexOf(away);
    if ((h === 3 && a === 4) || (h === 0 && a === 3) || (h === 5 && a === 4)) return [0, 0];
    if (h === 4 && a === 3) return [1, 0];
    return h < a ? [1, 0] : [0, 1];
  });
  expect(completeLeagueFinish(ledger, 18)).toBe(true);
  const table = legaTable2015(ledger.table, ledger.results, seed);
  const group = { table, results: ledger.results };
  const view = render(<GroupDecider group={group} place={4} rules2015 />);
  expect(view.container).toHaveTextContent(clubs[4] + ' finish ahead of ' + clubs[3] + ' on head-to-head points (4 to 1)');
  const sameSize = closeRace('away wins').groups[1];
  view.rerender(<GroupDecider group={sameSize} place={4} title="Last qualifying spot" />);
  expect(view.container).toHaveTextContent('drawing lots');
  expect(view.container).not.toHaveTextContent('away wins');
});
