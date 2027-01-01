import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { LegaProReview } from '@/components/club-manager/LegaProReview';
import { SerieBPlayoffReview } from '@/components/club-manager/SerieBPlayoffReview';
import { SerieBSurvivalReview } from '@/components/club-manager/SerieBSurvivalReview';
import { juventusReserve, lega2017Groups, lega2018Arrivals, lega2018Groups } from '@/lib/clubManagerLegaClubs';
import { legaCup2018 } from '@/lib/clubManagerLegaCup2018';
import { legaReport } from '@/lib/clubManagerLegaPro';
import { legaPromotion2018, legaSurvival2018 } from '@/lib/clubManagerLegaPro2018';
import { serieBPlayoffs, type SerieBPeriod } from '@/lib/clubManagerItalianPlayoffs';
import { serieBSurvival } from '@/lib/clubManagerItalianSurvival';

afterEach(cleanup);
const seed = 1819;
const clubs = lega2018Groups.flat();
const lower = (n: number) => Array.from({ length: n }, (_, i) => 'Qualifier ' + i);
const context = { parentInA: true, reserveInB: false, fromB: ['B One', 'B Two', 'B Three', 'B Four'] };
const season = () => legaReport(2018, clubs, seed, {}, lower(44), true, true, undefined, true,
  { ...context, waiting: 'Waiting club' })!;
const locate = (root: Element, label: string) => root.querySelector('[aria-label="' + label + '"]')!;

it('separates the 2017 qualifiers from the new reserve and keeps the earlier save format intact', () => {
  // Arezzo joins this career through 2018 qualifying, unlike the archive.
  const field = lega2017Groups.flat().map(c => c === 'Arezzo' ? 'Prato Bianchi' : c);
  const previous = (parentInA: boolean) => legaReport(2017, field, seed, {}, lower(36), true, true,
    undefined, true, { ...context, parentInA })!;
  const view = render(<LegaProReview report={previous(true)} />);
  const next = () => locate(view.container, 'Next Lega Pro draw');
  expect(next()).toHaveTextContent('The top 7 of 45 qualify from below.');
  expect(next()).toHaveTextContent(lega2018Arrivals.join(', '));
  expect(next()).toHaveTextContent('Juventus U23 join separately as a reserve team.');
  expect(next()).not.toHaveTextContent('2014/15 format');
  view.rerender(<LegaProReview report={previous(false)} />);
  expect(next()).toHaveTextContent('The top 8 of 45 qualify from below.');
  expect(next()).not.toHaveTextContent(juventusReserve);
  const old = legaReport(2017, lega2017Groups.flat(), seed, {}, lower(36), true, true, undefined, true)!;
  view.rerender(<LegaProReview report={old} />);
  expect(next()).toHaveTextContent('The top 9 of 36 qualify from below.');
  expect(next()).toHaveTextContent('From 2018/19, this save uses the 2014/15 format.');
  expect(next()).not.toHaveTextContent(juventusReserve);
});

it('shows 59 clubs, both 2018 final paths, all 37 promotion games and all 72 cup games without rerolling', () => {
  const report = season();
  const { groups, promotion, cup, cross } = report;
  if (!cup || !cross || !('winners' in promotion)) throw new Error('Missing 2018 report');
  const before = JSON.stringify(report);
  const { container } = render(<LegaProReview report={report} />);
  expect(container).toHaveTextContent('Serie C · 2018/19');
  expect(container).toHaveTextContent('FIGC notice 50/A');
  expect(container).not.toHaveTextContent('\u2014');
  for (const [i, group] of groups.entries()) {
    const name = 'Group ' + 'ABC'[i];
    const table = locate(container, name + ' final table');
    const n = i === 2 ? 19 : 20;
    expect(table.querySelectorAll('tbody tr')).toHaveLength(n);
    const panel = table.closest('details')!;
    fireEvent.click(panel.querySelector('summary')!);
    const select = panel.querySelector('select')!;
    expect(select).toHaveAccessibleName('Show results for');
    expect(select).toHaveClass('appearance-none', '!bg-card', '!text-foreground', 'text-base', 'min-h-11');
    const last = group.table[n - 1].club;
    fireEvent.click(select.closest('details')!.querySelector('summary')!);
    fireEvent.change(select, { target: { value: last } });
    const results = locate(panel, last + ' results').querySelectorAll('tbody tr');
    expect(results).toHaveLength(n - 1);
    for (const [j, { club }] of group.table.slice(0, -1).entries()) {
      expect(results[j].children[1].textContent).toBe(group.results[last + '|' + club].join('-'));
      expect(results[j].children[2].textContent).toBe([...group.results[club + '|' + last]].reverse().join('-'));
    }
    const survival = locate(panel, name + ' survival');
    expect(survival).toHaveTextContent(last + ' finished last and go down.');
    expect(survival).toHaveTextContent(i === 2 ? '17th vs 18th' : '18th vs 19th');
    expect(survival).toHaveTextContent(group.survival.out.join(', '));
  }
  const decider = locate(container, 'Survival decider');
  expect(decider).toHaveTextContent('Group A vs Group B');
  expect(decider).toHaveTextContent(cross.games[0].home + ' the first home game');
  expect(decider).toHaveTextContent(cross.winner + ' stay up');
  const playoffs = locate(container, 'Promotion playoffs');
  expect(playoffs.querySelectorAll('ol > li')).toHaveLength(26);
  expect(playoffs.querySelectorAll('ol > li > div')).toHaveLength(37);
  expect(playoffs).toHaveTextContent('scale its totals to 38 games');
  expect(playoffs).not.toHaveTextContent('neutral');
  for (const [i, label] of ['National first round', 'Quarterfinals'].entries()) {
    const stage = locate(playoffs, label);
    expect(stage).toHaveTextContent('Seeds · ' + promotion.nationalSeeds[i].join(', '));
    for (const name of promotion.nationalEdges[i].clubs) expect(stage).toHaveTextContent(name);
  }
  const finals = locate(playoffs, 'Promotion finals').querySelectorAll('li');
  expect(finals).toHaveLength(2);
  for (const [i, club] of promotion.winners.entries()) {
    expect(finals[i]).toHaveTextContent(club + ' go up');
    const path = promotion.finals.slice(i * 2, i * 2 + 2).map(n => n + 1);
    expect(finals[i]).toHaveTextContent('Winners of quarterfinals ' + path.join(' and '));
  }
  const draw = locate(container, 'Serie C Cup');
  expect(draw).toHaveTextContent('All 59 clubs');
  expect(draw).toHaveTextContent('30 clubs go straight to the knockouts.');
  expect(draw).not.toHaveTextContent('last season’s cup rule');
  expect(draw.querySelectorAll('table')).toHaveLength(11);
  expect(locate(draw, 'Cup groups').querySelectorAll('ol > li')).toHaveLength(29);
  expect(draw.querySelectorAll('ol > li > div')).toHaveLength(43);
  expect(draw).toHaveTextContent(cup.winner + ' win it');
  expect(locate(container, 'Cup playoff spot')).toHaveTextContent(promotion.cupBerth);
  expect(locate(container, 'Next Lega Pro draw')).toHaveTextContent('From Serie B (4) · ' + context.fromB.join(', '));
  expect(container).toHaveTextContent('From 2019/20, this save uses the 2014/15 format.');
  expect(JSON.stringify(report)).toBe(before);
});

it('distinguishes pair away goals and direct kicks from national seeding and the extra time deciders', () => {
  const report = season();
  const play: SerieBPeriod = (home, away, period) => period === 'penalties' ? [3, 5]
    : home === 'Pro Piacenza' && away === 'Virtus Verona' ? [1, 1] : [0, 0];
  const cup = legaCup2018(clubs, seed, play)!;
  const tables = report.groups.map(g => g.table);
  const promotion = legaPromotion2018(tables, seed, play, cup)!;
  const { groups, cross } = legaSurvival2018(tables, seed, play)!;
  const { container } = render(<LegaProReview report={{ ...report, cup, promotion, cross,
    groups: report.groups.map((g, i) => ({ ...g, survival: groups[i] })) }} />);
  const pairs = locate(container, 'Cup groups');
  expect(pairs).toHaveTextContent('Go straight to penalties.');
  expect(pairs).toHaveTextContent('Pro Patria advance · 0-0 on aggregate · 5-3 on penalties');
  expect(pairs).toHaveTextContent('Virtus Verona advance · 1-1 on aggregate · Away goals (1 to 0)');
  expect(locate(container, 'Cup playoff spot')).toHaveTextContent('4th to 17th in Groups A and B or 4th to 16th in Group C');
  const playoffs = locate(container, 'Promotion playoffs');
  expect(locate(playoffs, 'National first round')).toHaveTextContent('The seeded club goes through.');
  expect(locate(playoffs, 'Quarterfinals')).not.toHaveTextContent('The higher league finish broke the tie.');
  for (const li of locate(playoffs, 'Promotion finals').querySelectorAll('li')) {
    expect(li).toHaveTextContent('Second leg · 0-0 after 90 minutes');
    expect(li).toHaveTextContent('0-0 on aggregate · 5-3 on penalties');
  }
  expect(locate(container, 'Survival decider')).toHaveTextContent(cross.winner + ' stay up · 0-0 on aggregate · 5-3 on penalties');
});

it('keeps both first-round byes in the cross-group decider, while the Group C survivor stays up', () => {
  const report = season();
  const tables = report.groups.map(g => g.table.map((r, i, t) => i < t.length - 2 ? r
    : { ...r, pts: t[t.length - 3].pts - 9 - (i - t.length + 2) }));
  const { groups, cross } = legaSurvival2018(tables, seed, (_a, _b, period) =>
    period === 'extra' ? [1, 0] : [0, 0])!;
  const { container } = render(<LegaProReview report={{ ...report, cross,
    groups: report.groups.map((g, i) => ({ ...g, table: tables[i], survival: groups[i] })) }} />);
  for (const [i, table] of tables.entries()) {
    const panel = locate(container, 'Group ' + 'ABC'[i] + ' survival');
    expect(panel.querySelector('ol')).toBeNull();
    expect(panel).toHaveTextContent('9 points apart');
    expect(panel).toHaveTextContent(table[table.length - 3].club + (i === 2 ? ' stay up.' : ' reach the survival decider.'));
    expect(panel).toHaveTextContent(table[table.length - 2].club + ' go down without a playoff.');
  }
  expect(locate(container, 'Survival decider')).toHaveTextContent(cross.winner + ' stay up · 1-0 on aggregate · After extra time');
});

it('shows the actual arrivals when a vacancy reduces the number coming down from Serie B', () => {
  const field = clubs.filter(c => c !== juventusReserve).concat('One', 'Two');
  const later = legaReport(2019, field, seed, {}, lower(43), true, true, undefined, true,
    { ...context, parentInA: false, reserveInB: true })!;
  expect(later.admission?.reprieve).toBe('B One');
  const { container } = render(<LegaProReview report={later} />);
  expect(container).toHaveTextContent('From 2019/20, this save simulates Lega Pro using the 2014/15 format.');
  const next = locate(container, 'Next Lega Pro draw');
  expect(next).toHaveTextContent('Up to four teams come down from Serie B. The top 10 of 43 qualify from below.');
  expect(next).toHaveTextContent('From Serie B (3) · B Two, B Three, B Four');
  expect(next).not.toHaveTextContent('B One');
});

const reserveWins: SerieBPeriod = (_home, away) => away === juventusReserve ? [0, 1] : [1, 0];

it('keeps a blocked Serie B playoff win separate from admission to Serie A in every tie', () => {
  const table = Array.from({ length: 20 }, (_, i) => ({ club: i === 2 ? juventusReserve : 'Side ' + i, pts: 70 - i }));
  const result = serieBPlayoffs(2019, table, reserveWins)!;
  expect(result.promoted).toBe(juventusReserve);
  const { container, rerender } = render(<SerieBPlayoffReview result={result} club="Side 4" admitted={false} />);
  expect(container).toHaveTextContent('Juventus U23 won the playoffs but can’t enter Serie A.');
  expect(container).toHaveTextContent('Juventus U23 win the final · 2-0 on aggregate');
  expect(container).not.toHaveTextContent('Juventus U23 go up');
  const ordinary = serieBPlayoffs(2019, table.map(t => t.club === juventusReserve ? { ...t, club: 'Cesena' } : t),
    (_h, a) => a === 'Cesena' ? [0, 1] : [1, 0])!;
  rerender(<SerieBPlayoffReview result={ordinary} club="Side 4" />);
  expect(container).toHaveTextContent('Cesena go up · 2-0 on aggregate');
});

it('shows a survival win without promising a place when the parent falls out of Serie A', () => {
  const table = [...lower(15), juventusReserve, ...context.fromB].map((club, i) => ({ club, pts: 70 - i }));
  const survival = serieBSurvival(2019, table, reserveWins)!;
  expect(survival.stayed).toBe(juventusReserve);
  expect(survival.out).toEqual(context.fromB);
  const field = clubs.filter(c => c !== juventusReserve).concat('One', 'Two');
  const later = legaReport(2019, field, seed, {}, lower(43), true, true, undefined, true,
    { parentInA: false, reserveInB: true, fromB: survival.out })!;
  const admission = later.admission!;
  expect(admission.reprieve).toBe('B One');
  const { container } = render(<SerieBSurvivalReview result={{ ...survival, out: admission.drops }}
    club="B One" promoted={admission.promoted} lega={later} />);
  expect(container).toHaveTextContent('Juventus U23 win the playoff.');
  expect(container).not.toHaveTextContent('Juventus U23 stay up');
  expect(container).not.toHaveTextContent('You’ve gone down');
  expect(container).toHaveTextContent('Down to the third tier · B Two, B Three, B Four');
});

it('does not grant a reserve place from the survival decider after a parent withdrawal', () => {
  const report = season();
  const tie = { stage: 'Survival playoff' as const, decision: 'score' as const, winner: juventusReserve, games: [
    { home: 'Rimini', away: juventusReserve, goals: reserveWins('Rimini', juventusReserve, 'regulation') },
    { home: juventusReserve, away: 'Rimini', goals: reserveWins(juventusReserve, 'Rimini', 'regulation') },
  ] };
  const { container } = render(<LegaProReview report={{ ...report, cross: tie, admission: { ...report.admission!, status: 'parent' } }} />);
  const decider = locate(container, 'Survival decider');
  expect(decider).toHaveTextContent('Juventus U23 win the decider · 2-0 on aggregate');
  expect(decider).not.toHaveTextContent('Juventus U23 stay up');
});

it('keeps the later Serie C final and its summary consistent when the reserve can’t register', () => {
  const later = legaReport(2019, [...clubs, 'One'], seed, {}, lower(43), true, true, undefined, true,
    { ...context, parentInA: false })!;
  const games = [
    { home: 'Monza', away: juventusReserve, goals: reserveWins('Monza', juventusReserve, 'regulation') },
    { home: juventusReserve, away: 'Monza', goals: reserveWins(juventusReserve, 'Monza', 'regulation') },
  ];
  const promotion = { seeds: later.promotion.seeds, winner: juventusReserve, ties: [
    { stage: 'Final' as const, games, winner: juventusReserve, decision: 'score' as const },
  ] };
  const admission = { ...later.admission!, status: 'parent' as const, promoted: later.groups.map(g => g.table[0].club)
    .filter(c => c !== juventusReserve) };
  const { container } = render(<LegaProReview report={{ ...later, promotion, admission }} />);
  const playoffs = locate(container, 'Promotion playoffs');
  expect(playoffs).toHaveTextContent('Promotion playoffs · Juventus U23 win the final');
  expect(playoffs.querySelector('li p')).toHaveTextContent('Juventus U23 win the final · 2-0 on aggregate');
  expect(playoffs).not.toHaveTextContent('Juventus U23 go up');
});
