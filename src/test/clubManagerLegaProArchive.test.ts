// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { sortedTable } from '@/lib/clubManager';
import { sortItalianGroup } from '@/lib/clubManagerItalianMovement';
import type { SerieBPeriod, SerieBTie } from '@/lib/clubManagerItalianPlayoffs';
import { legaDraw, legaPromotion, legaSurvival } from '@/lib/clubManagerLegaPro';
import { primaSeason } from '@/lib/clubManagerPrimaDivisione';

type Score = [number, number];
type Scores = Record<string, Score>;
interface Group {
  group: string;
  clubs: string[];
  homeScores: Record<string, string>;
  firstHalf: string[];
  official: { club: string; deduction: number; points: number; record: number[] }[];
  publishedOrder: string[];
  playouts: Scores;
}
interface Archive {
  groups: Group[];
  seeds: string[];
  playoffs: Scores;
  extra: Scores;
  penalties: Scores;
  attempts: Record<string, [string, string]>;
  promoted: string[];
  relegated: string[];
  decisions: { relegatedByRuling: string[]; promotionRevoked: string; promotedInstead: string };
  origins: Record<string, string[]>;
}
const archive: Archive = JSON.parse(readFileSync('scripts/qa/fixtures/italy2010/lega-pro-2014.json', 'utf8'));
const seed = 2014;

function rebuild(g: Group) {
  const ledger = primaSeason(g.clubs, (h, a) =>
    g.homeScores[h].split(' ')[g.clubs.indexOf(a)].split('-').map(Number) as Score);
  const raw = sortItalianGroup(ledger, 20, seed)!;
  // The engine checks the unadjusted ledger. Only this historical table
  // applies recorded deductions before recomputing head-to-head standings.
  const adjusted = raw.map(row => {
    const ruling = g.official.find(r => r.club === row.club)!;
    return { ...row, pts: row.pts - ruling.deduction };
  });
  const table = sortedTable(adjusted, { rule: 'h2h', pairs: ledger.results });
  return { table, ledger, raw };
}

it('accounts for all 60 participants and their routes into the 2014/15 competition', () => {
  const clubs = archive.groups.flatMap(g => g.clubs);
  expect(archive.groups.map(g => g.group)).toEqual(['A', 'B', 'C']);
  expect(new Set(clubs).size).toBe(60);
  expect(legaDraw([...clubs].reverse())).toEqual(archive.groups.map(g => [...g.clubs].sort()));
  expect(Object.values(archive.origins).flat().sort()).toEqual(clubs.sort());
  expect(Object.fromEntries(Object.entries(archive.origins).map(([route, names]) => [route, names.length])))
    .toEqual({ 'Prima Divisione': 26, 'Serie B': 3, 'Seconda Divisione': 18, 'Serie D': 9, ripescato: 4 });
});

for (const g of archive.groups) it('reconstructs all 380 games and 20 records in 2014/15 group ' + g.group, () => {
  expect(g.clubs).toHaveLength(20);
  expect(g.firstHalf).toHaveLength(19);
  const { ledger, raw, table } = rebuild(g);
  const scheduled: string[] = [];
  for (const day of g.firstHalf) {
    const busy = day.split('|').flatMap(pair => {
      const [home, away] = pair.split('>');
      scheduled.push(home + '|' + away, away + '|' + home);
      return [home, away];
    });
    expect(busy.sort()).toEqual([...g.clubs].sort());
  }
  expect(new Set(scheduled).size).toBe(380);
  expect(Object.keys(ledger.results).sort()).toEqual(scheduled.sort());
  for (const r of raw) expect(r.pts, r.club).toBe(3 * r.w + r.d);
  expect(table.map(({ club, pts, w, d, l, gf, ga }) => ({ club, points: pts, record: [w, d, l, gf, ga] })))
    .toEqual(g.official.map(({ club, points, record }) => ({ club, points, record })));
  // Both published tables put Mantova above Venezia. Venezia won both
  // direct meetings. Neither side was in a playoff position.
  const published = table.map(r => r.club);
  if (g.group === 'A') {
    expect(ledger.results['Venezia|Mantova']).toEqual([1, 0]);
    expect(ledger.results['Mantova|Venezia']).toEqual([0, 1]);
    expect(published.splice(11, 2, 'Mantova', 'Venezia')).toEqual(['Venezia', 'Mantova']);
  }
  // These later relegation rulings must never change the survival draw.
  if (g.group !== 'B') {
    const [club] = published.splice(10, 1);
    expect(club).toBe(g.group === 'A' ? 'Torres' : 'Vigor Lamezia');
    expect(archive.decisions.relegatedByRuling).toContain(club);
    published.push(club);
  }
  expect(published).toEqual(g.publishedOrder);
});

function replay(regulation: Scores, extra: Scores = {}, penalties: Scores = {}) {
  const records = { regulation, extra, penalties };
  const used: string[] = [];
  const play: SerieBPeriod = (home, away, period) => {
    const id = home + '|' + away;
    used.push(period + ':' + id);
    const goals = records[period][id];
    expect(goals, period + ' ' + id).toBeDefined();
    return [goals[0], goals[1]];
  };
  function verify(ties: SerieBTie[]) {
    const expected = Object.entries(records).flatMap(([period, scores]) =>
      Object.keys(scores).map(id => period + ':' + id));
    expect(used.sort()).toEqual(expected.sort());
    const games = ties.flatMap(tie => tie.games);
    expect(games.map(g => g.home + '|' + g.away).sort()).toEqual(Object.keys(regulation).sort());
    for (const game of games) {
      const id = game.home + '|' + game.away;
      expect(game.goals, id).toEqual(regulation[id]);
      expect(game.extra, id).toEqual(extra[id]);
      expect(game.penalties, id).toEqual(penalties[id]);
    }
  }
  return { play, verify };
}

it('replays all ten promotion games including five extra periods and three shootouts', () => {
  const tables = archive.groups.map(g => rebuild(g).table);
  const { play, verify } = replay(archive.playoffs, archive.extra, archive.penalties);
  const result = legaPromotion(tables, seed, play)!;
  expect(result.seeds).toEqual(archive.seeds);
  expect(result.seeds).toEqual(['Benevento', 'Bassano', 'Ascoli', 'Matera', 'Pavia', 'Reggiana', 'Juve Stabia', 'Como']);
  verify(result.ties);
  const rounds = (stage: SerieBTie['stage']) => result.ties.filter(t => t.stage === stage);
  expect(rounds('Quarterfinal').map(t => t.games.length)).toEqual([1, 1, 1, 1]);
  expect(rounds('Quarterfinal').map(t => t.winner).sort()).toEqual(['Bassano', 'Como', 'Matera', 'Reggiana']);
  expect(rounds('Semifinal').map(t => t.games.length)).toEqual([2, 2]);
  expect(rounds('Semifinal').map(t => t.winner).sort()).toEqual(['Bassano', 'Como']);
  expect(rounds('Final')).toMatchObject([{ winner: 'Como', decision: 'score', games: [
    { home: 'Como', away: 'Bassano', goals: [2, 0] }, { home: 'Bassano', away: 'Como', goals: [0, 0] },
  ] }]);
  expect(result.ties.filter(t => t.decision === 'penalties').map(t => t.winner).sort()).toEqual(['Bassano', 'Bassano', 'Como']);
  expect(archive.extra).toEqual({
    'Ascoli|Reggiana': [0, 2], 'Matera|Pavia': [1, 0], 'Bassano|Juve Stabia': [0, 0],
    'Bassano|Reggiana': [0, 0], 'Matera|Como': [0, 0],
  });
  expect(archive.penalties).toEqual({ 'Bassano|Juve Stabia': [5, 4], 'Bassano|Reggiana': [3, 1], 'Matera|Como': [2, 4] });
  // Count the actual semifinal kicks separately from the score at 120 minutes.
  for (const game of ['Bassano|Reggiana', 'Matera|Como']) {
    expect(archive.attempts[game].map(series => series.split('1').length - 1)).toEqual(archive.penalties[game]);
  }
  const sporting = [...tables.map(t => t[0].club), result.winner];
  expect(sporting).toEqual(archive.promoted);
  expect(sporting).toEqual(['Novara', 'Teramo', 'Salernitana', 'Como']);
  expect(archive.decisions).toMatchObject({ promotionRevoked: 'Teramo', promotedInstead: 'Ascoli' });
});

it('replays twelve survival legs and keeps the nine sporting exits separate from later rulings', () => {
  const exits = archive.groups.flatMap(g => {
    const order = rebuild(g).table.map(row => row.club);
    const { play, verify } = replay(g.playouts);
    const result = legaSurvival(order, play)!;
    expect(result.ties.map(t => [t.stage, t.games.length, t.decision])).toEqual([
      ['Survival playoff', 2, 'score'], ['Survival playoff', 2, 'score'],
    ]);
    verify(result.ties);
    expect(result.out).toContain(order[19]);
    return result.out;
  });
  expect(exits.sort()).toEqual([...archive.relegated].sort());
  expect(exits).toEqual(['AlbinoLeffe', 'Aversa Normanna', 'Forlì', 'Gubbio', 'Messina', 'Pordenone', 'Pro Patria', 'San Marino', 'Savoia']);
});
