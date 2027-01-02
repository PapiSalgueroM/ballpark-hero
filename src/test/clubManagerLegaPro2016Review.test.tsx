import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { LegaProReview } from '@/components/club-manager/LegaProReview';
import { completeLeagueFinish } from '@/lib/clubManagerLeagueFinish';
import { lega2015Groups, lega2016Arrivals, lega2016Groups } from '@/lib/clubManagerLegaClubs';
import { legaCup2016, legaCupTie, type LegaCup2016 } from '@/lib/clubManagerLegaCup2016';
import { legaReport, legaTable2015 } from '@/lib/clubManagerLegaPro';
import { legaPromotion2016, legaSurvival2016, type Lega2016Period } from '@/lib/clubManagerLegaPro2016';
import { primaSeason } from '@/lib/clubManagerPrimaDivisione';

afterEach(cleanup);

const seed = 1617;
const field = lega2016Groups.flat().map(c => c === 'Racing Roma' ? 'Lupa Castelli Romani' : c);
const lower = (n: number) => Array.from({ length: n }, (_, i) => 'Qualifier ' + (i + 1));
const leagueAges = Object.fromEntries(field.map((c, i) => [c, 22 + i % 8]));
const season = () => legaReport(2016, field, seed, {}, lower(25), true, true, leagueAges)!;

it('keeps the new 2016 draw between its own qualifying season and the later simulated continuation', () => {
  const opening = legaReport(2015, lega2015Groups.flat(), seed, {}, lower(24), true, true)!;
  const view = render(<LegaProReview report={opening} />);
  const next = view.container.querySelector('[aria-label="Next Lega Pro draw"]')!;
  expect(next).toHaveTextContent('The top 15 of 31 qualify from below.');
  expect(next).toHaveTextContent(lega2016Arrivals.join(', '));
  expect(next).toHaveTextContent('Next year, 28 clubs enter the playoffs.');
  expect(view.container.querySelector('[aria-label="Lega Pro Cup"]')).toBeNull();
  const later = legaReport(2017, field, seed, {}, lower(25), true, true)!;
  view.rerender(<LegaProReview report={later} />);
  expect(view.container).toHaveTextContent('From 2017/18, this save simulates Lega Pro using the 2014/15 format.');
  expect(view.container.querySelector('[aria-label="Fourth-place race"]')).toBeInTheDocument();
  const previous = legaReport(2016, field, seed, {}, lower(18), true)!;
  view.rerender(<LegaProReview report={previous} />);
  expect(view.container).toHaveTextContent('From 2016/17, this save simulates Lega Pro using the 2014/15 format.');
  expect(view.container).not.toHaveTextContent('Coppa Italia Lega Pro');
  expect(view.container).not.toHaveTextContent('28 clubs');
});

it('shows all 60 league clubs and every cup group and knockout score without changing the draw', () => {
  const report = season(), cup = report.cup!;
  const bytes = JSON.stringify(report);
  const { container } = render(<LegaProReview report={report} />);
  expect(container).toHaveTextContent('Lega Pro · 2016/17');
  expect(container).toHaveTextContent('Three groups of 20 play 38 games each.');
  expect(container).toHaveTextContent('The top 9 of 25 qualify from below.');
  expect(container.querySelector('[aria-label="Fourth-place race"]')).toBeNull();
  expect(container).not.toHaveTextContent('\u2014');
  for (const [i, group] of report.groups.entries()) {
    const table = container.querySelector<HTMLTableElement>('[aria-label="Group ' + 'ABC'[i] + ' final table"]')!;
    expect(table.tBodies[0].rows).toHaveLength(20);
    const panel = table.closest('details')!;
    fireEvent.click(panel.querySelector('summary')!);
    const select = panel.querySelector('select')!;
    const club = group.table[19].club;
    fireEvent.click(select.closest('details')!.querySelector('summary')!);
    fireEvent.change(select, { target: { value: club } });
    const rows = select.closest('details')!.querySelector('table')!.tBodies[0].rows;
    expect(Array.from(rows, r => Array.from(r.cells, c => c.textContent))).toEqual(group.table.slice(0, -1).map(r =>
      [r.club, group.results[club + '|' + r.club].join('-'), [...group.results[r.club + '|' + club]].reverse().join('-')]));
  }
  const node = container.querySelector('[aria-label="Lega Pro Cup"]')!;
  fireEvent.click(node.querySelector('summary')!);
  expect(node).toHaveTextContent('It’s separate from the main Coppa Italia.');
  expect(node).toHaveTextContent(cup.winner + ' win the cup');
  expect(node).not.toHaveTextContent('go up');
  const groups = node.querySelector('[aria-label="Cup groups"]')!;
  fireEvent.click(groups.querySelector('summary')!);
  expect(groups.querySelectorAll('table')).toHaveLength(11);
  for (const [i, group] of cup.groups.entries()) {
    const table = groups.querySelector<HTMLTableElement>('table[aria-label="Cup group ' + 'ABCDEFGHILM'[i] + '"]')!;
    expect(table.tBodies[0].rows).toHaveLength(3);
    const panel = table.closest('details')!;
    fireEvent.click(panel.querySelector('summary')!);
    expect(panel.querySelector('summary')).toHaveTextContent(group.table[0].club);
    const lines = Array.from(panel.querySelectorAll('li'), li => Array.from(li.children, c => c.textContent));
    expect(lines).toEqual(Object.entries(group.results).map(([pair, score]) => {
      const [home, away] = pair.split('|');
      return [home, score.join('-'), away];
    }));
  }
  const entries = node.querySelector('[aria-label="Cup entries"]')!;
  expect(entries).toHaveTextContent(cup.direct.join(', '));
  expect(entries).toHaveTextContent(cup.byes.join(', '));
  for (const round of cup.rounds) {
    const lines = node.querySelectorAll('[aria-label="' + round.label + '"] li');
    expect(lines).toHaveLength(round.ties.length);
    round.ties.forEach((tie, i) => {
      const line = lines[i];
      expect(line).toHaveTextContent(tie.winner);
      const scores = Array.from(line.querySelectorAll('div'), div => Array.from(div.children, el => el.textContent));
      expect(scores).toEqual(tie.games.map(({ home, away, goals, extra }) =>
        [home, goals.map((g, j) => g + (extra?.[j] ?? 0)).join('-'), away]));
      if (tie.awayGoals) expect(line).toHaveTextContent('Away goals');
    });
  }
  expect(JSON.stringify(report)).toBe(bytes);
});

// Keep the actual cup draw. Give both finalists controlled league finishes
// so each route into round two can be inspected against a full score sheet.
function review(winnerRank: number, runnerRank: number, controlledCup?: LegaCup2016) {
  const original = season(), cup = controlledCup ?? original.cup!;
  const ages: Record<string, number> = {};
  const draw: Lega2016Period = (_h, _a, period) => period === 'penalties' ? [3, 4] : [0, 0];
  const groups = original.groups.map(({ table: source }, i) => {
    const order = source.map(row => row.club);
    const finalists = [{ club: cup.winner, rank: winnerRank }, { club: cup.runnerUp, rank: runnerRank }]
      .filter(f => order.includes(f.club)).sort((a, b) => a.rank - b.rank);
    const clubs = order.filter(c => !finalists.some(f => f.club === c));
    for (const { club, rank } of finalists) clubs.splice(rank - 1, 0, club);
    for (const c of clubs) ages[c] = [25.4, 23.1, 24.5][i];
    const ledger = primaSeason(clubs, (home, away) => {
      const h = clubs.indexOf(home), a = clubs.indexOf(away);
      // 17th leads 18th by eight in Group A, nine in B and six in C.
      if (h === 17 && a === 19 && i !== 2) return i === 0 ? [0, 0] : [0, 1];
      return h < a ? [1, 0] : [0, 1];
    });
    expect(completeLeagueFinish(ledger, 20)).toBe(true);
    const table = legaTable2015(ledger.table, ledger.results, seed);
    return { table, results: ledger.results, survival: legaSurvival2016(table, draw)! };
  });
  const promotion = legaPromotion2016(groups.map(g => g.table), seed, draw, cup, ages)!;
  const promoted = [...groups.map(g => g.table[0].club), promotion.winner];
  return { ...original, groups, promotion, promoted, ages, cup };
}

it('passes the unused cup spot to the youngest third-place team and keeps the shootout separate', () => {
  const report = review(1, 2);
  const { container } = render(<LegaProReview report={report} />);
  const spot = container.querySelector('[aria-label="Cup playoff spot"]')!;
  expect(spot).toHaveTextContent(report.cup.winner + ' won their group');
  expect(spot).toHaveTextContent(report.cup.runnerUp + ' already had a bye');
  const third = report.groups[1].table[2].club;
  expect(spot).toHaveTextContent(third + ' skip the first round as the best third-place team.');
  expect(spot).toHaveTextContent('younger starting XI (estimated ages 23.1 vs 24.5)');
  expect(spot.querySelectorAll('tbody tr')).toHaveLength(3);
  expect(container).toHaveTextContent(report.groups[1].table[10].club + ' got in from 11th.');
  const playoffs = container.querySelector('[aria-label="Promotion playoffs"]')!;
  expect(playoffs).toHaveTextContent(report.promotion.byes.join(', '));
  expect(playoffs).toHaveTextContent('Away goals never break a playoff tie.');
  for (const [index, stage] of ['First round', 'Second round', 'Quarterfinals', 'Semifinals', 'Final'].entries()) {
    const panel = playoffs.querySelector('[aria-label="' + stage + '"]')!;
    const ties = panel.querySelectorAll('li');
    expect(ties).toHaveLength([12, 8, 4, 2, 1][index]);
    for (const tie of ties) {
      expect(tie.querySelectorAll('div')).toHaveLength(index === 1 || index === 2 ? 2 : 1);
      if (index === 0) expect(tie).toHaveTextContent('The higher league finish broke the tie.');
      if (index === 1) expect(tie).toHaveTextContent(/finished higher|younger starting XI/);
      if (index >= 2) expect(tie).toHaveTextContent('4-3 on penalties');
      if (index === 2) expect(tie).toHaveTextContent('0-0 on aggregate');
    }
  }
  expect(playoffs).toHaveTextContent(report.promotion.winner + ' go up · 4-3 on penalties');
  const eight = container.querySelector('[aria-label="Group A survival"]')!;
  expect(eight).toHaveTextContent('17th vs 18th · 8 points apart');
  expect(eight).toHaveTextContent(report.groups[0].table[16].club + ' stay up · 0-0 on aggregate');
  expect(eight.querySelectorAll('li')).toHaveLength(1);
  const nine = container.querySelector('[aria-label="Group B survival"]')!;
  expect(nine).toHaveTextContent('17th vs 18th · 9 points apart');
  expect(nine).toHaveTextContent(report.groups[1].table[17].club + ' go down without a playoff.');
  expect(nine.querySelectorAll('li')).toHaveLength(0);
});

it('distinguishes a cup winner below tenth from an eligible losing finalist inside the first-round places', () => {
  const winner = review(14, 4);
  const view = render(<LegaProReview report={winner} />);
  expect(view.container).toHaveTextContent(winner.cup.winner + ' skip the first round as cup winners.');
  expect(view.container).not.toHaveTextContent('got in from 11th');
  const runner = review(16, 4);
  view.rerender(<LegaProReview report={runner} />);
  expect(view.container).toHaveTextContent(runner.cup.winner + ' finished in the bottom five');
  expect(view.container).toHaveTextContent(runner.cup.runnerUp + ' skip the first round as cup runners-up.');
  expect(view.container).toHaveTextContent('got in from 11th.');
  expect(view.container.querySelector('[aria-label="Third-place teams"]')).toBeNull();
});

it('explains a cup group draw and extra-time away goals in the final without claiming promotion or a shootout', () => {
  const cup = legaCup2016(field, seed, (_h, _a, period) => period === 'penalties' ? [4, 5] : [0, 0])!;
  const report = review(14, 4, cup);
  const final = legaCupTie(cup.runnerUp, cup.winner, 'Final', (_h, _a, period) =>
    period === 'extra' ? [1, 1] : [0, 0])!;
  expect(final.winner).toBe(cup.winner);
  cup.rounds[cup.rounds.length - 1].ties = [final];
  const { container } = render(<LegaProReview report={report} />);
  const groups = container.querySelector('[aria-label="Cup groups"]')!;
  for (const group of cup.groups) {
    expect(groups).toHaveTextContent(group.table[0].club + ' won the group by drawing lots.');
  }
  const tie = container.querySelector('[aria-label="Lega Pro Cup"] [aria-label="Final"] li')!;
  expect(tie).toHaveTextContent('Second leg · 0-0 after 90 minutes');
  expect(tie).toHaveTextContent(cup.winner + ' win the cup · 1-1 on aggregate · Away goals after extra time');
  expect(tie).not.toHaveTextContent('penalties');
  expect(tie).not.toHaveTextContent('go up');
});
