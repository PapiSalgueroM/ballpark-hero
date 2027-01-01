// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { sortedTable } from '@/lib/clubManager';
import { sortItalianGroup } from '@/lib/clubManagerItalianMovement';
import type { SerieBPeriod, SerieBTie } from '@/lib/clubManagerItalianPlayoffs';
import { lega2015Arrivals, lega2015Groups } from '@/lib/clubManagerLegaClubs';
import { legaDraw, legaPromotion, legaSurvival, legaTable2015 } from '@/lib/clubManagerLegaPro';
import { primaClubs } from '@/lib/clubManagerPrimaClubs';
import { primaSeason } from '@/lib/clubManagerPrimaDivisione';

type Score = [number, number];
type Scores = Record<string, Score>;
type Names = Record<string, string>;
type LeagueNotice = { matchday: number; report: string; results: Names };
interface Group {
  group: 'A' | 'B' | 'C';
  clubs: string[];
  homeScores: Names;
  firstHalf: string[];
  official: { club: string; deduction: number; points: number; record: number[] }[];
  playouts: Scores;
}
interface Season {
  groups: Group[];
  promoted: string[];
  relegated: string[];
}
interface Archive extends Season {
  leagueBulletins: {
    sources: Names;
    groups87L: string[][];
    matchdays: LeagueNotice[];
    supplementaryReports: LeagueNotice[];
    remainingReports: LeagueNotice[];
    regular170DIV: { group: string; top: string[]; bottom: string[]; points: number[] }[];
    seeds170DIV: string[];
    postseason: { date: string; schedule: string; report: string; results: Names }[];
    printed186DIV: Names;
    lastFive191DIV: string[][];
  };
  origins: Record<string, string[]>;
  entryRanks: Record<string, { division: string; points: number; sporting: number; entryList: number }>;
  registration2015: {
    previousDidNotRegister: string[]; restored: string[]; groupChanges: Names;
    serieDWinnersByGroup: string[]; serieDReplaced: string; serieDReplacement: string;
    serieDPlayoffDeclined: string; serieDPlayoffFinal: Scores; serieBReinstated: string[]; serieBDidNotRegister: string;
  };
  registration2016: {
    nonRegistrations: string[]; restored: string[]; renamed: Names; fromSerieB: string[];
    fromSerieDChampions: string[]; fromSerieDAdditional: string[]; otherNonRegistrations: string[]; participants: string[];
  };
  corrections: Record<string, { matrix: Score; calendar: Score; date: string }>;
  seeds: string[];
  playoffs: Scores;
  postseasonDates: Names;
  overviewQuarterfinalDates: Names;
  clubReports: Names;
}
const path = 'scripts/qa/fixtures/italy2010/lega-pro-';
const previous: Season & { decisions: { promotionRevoked: string; promotedInstead: string; relegatedByRuling: string[] } } =
  JSON.parse(readFileSync(path + '2014.json', 'utf8'));
const archive: Archive = JSON.parse(readFileSync(path + '2015.json', 'utf8'));
const bulletins = archive.leagueBulletins;
const seed = 2015;
const clubs = archive.groups.flatMap(g => g.clubs);

it('traces the reduction from 60 clubs to 54 through the 2014/15 sporting exits and registration decisions', () => {
  const { decisions } = previous;
  const r = archive.registration2015;
  const up = previous.promoted.map(c => c === decisions.promotionRevoked ? decisions.promotedInstead : c);
  expect(up).toEqual(['Novara', 'Ascoli', 'Salernitana', 'Como']);
  expect(r.previousDidNotRegister).toEqual(['Real Vicenza', 'Venezia', 'Monza', 'Grosseto', 'Reggina', 'Barletta']);
  const removed = [...up, ...previous.relegated, ...decisions.relegatedByRuling, ...r.previousDidNotRegister];
  const retained = previous.groups.flatMap(g => g.clubs).filter(c => !removed.includes(c));
  expect(retained).toHaveLength(39);
  expect(retained.sort()).toEqual([...archive.origins['Lega Pro']].sort());
  expect(r.restored).toEqual(['Pordenone', 'AlbinoLeffe', 'Pro Patria', 'Messina']);
  expect(previous.relegated).toEqual(expect.arrayContaining(r.restored));
  expect([...r.restored, r.serieDReplacement]).toEqual(archive.origins['ripescato o riammesso']);
  const returning = [...retained, ...r.restored];
  const changes: Names = {};
  for (const club of returning) {
    const from = previous.groups.find(g => g.clubs.includes(club))!.group;
    const to = archive.groups.find(g => g.clubs.includes(club))!.group;
    if (from !== to) changes[club] = from + '>' + to;
  }
  expect(changes).toEqual(r.groupChanges);
  expect(changes).toEqual({ 'Pro Piacenza': 'B>A', Reggiana: 'B>A', Arezzo: 'A>B', 'Lupa Roma': 'C>B' });
  expect(Object.values(archive.origins).flat().sort()).toEqual([...clubs].sort());
  expect(new Set(clubs).size).toBe(54);
  expect(archive.groups.map(g => g.group)).toEqual(['A', 'B', 'C']);
  const regional = archive.groups.map(g => [...g.clubs].sort());
  expect(bulletins.groups87L.map(g => [...g].sort())).toEqual(regional);
  expect(lega2015Groups.map(g => [...g].sort())).toEqual(regional);
  expect(legaDraw([...clubs].reverse(), 18)).toEqual(regional);
});

it('keeps sporting ranks, later entry ranks and the Serie D replacement separate', () => {
  const r = archive.registration2015;
  expect(archive.entryRanks).toEqual({
    Catania: { division: 'Serie B', points: 49, sporting: 15, entryList: 22 },
    Cittadella: { division: 'Serie B', points: 44, sporting: 20, entryList: 19 },
    Monopoli: { division: 'Serie D/H', points: 43, sporting: 11, entryList: 10 },
  });
  expect(archive.origins['Serie B']).toEqual(['Cittadella', 'Catania']);
  expect(r.serieBReinstated).toEqual(['Virtus Entella', 'Brescia']);
  expect(r.serieBDidNotRegister).toBe('Varese');
  expect(r.serieDWinnersByGroup).toEqual(['Cuneo', 'Castiglione', 'Padova', 'Rimini', 'Siena', 'Maceratese',
    'Lupa Castelli Romani', 'Fidelis Andria', 'Akragas']);
  expect(r.serieDReplaced).toBe('Castiglione');
  expect(r.serieDPlayoffFinal).toEqual({ 'Sestri Levante|Monopoli': [1, 0] });
  expect([r.serieDPlayoffDeclined, r.serieDReplacement]).toEqual(['Sestri Levante', 'Monopoli']);
  const champions = r.serieDWinnersByGroup.filter(c => c !== r.serieDReplaced);
  expect(champions).toEqual(archive.origins['Serie D']);
  expect(primaClubs).toContain('Andria BAT');
  expect(clubs).not.toContain('Andria BAT');
  const existing = ['Cuneo', 'Padova', 'Siena'];
  expect([...champions, r.serieDReplacement].filter(c => !existing.includes(c)).sort())
    .toEqual([...lega2015Arrivals].sort());
});

function rebuild(g: Group) {
  const ledger = primaSeason(g.clubs, (home, away) =>
    g.homeScores[home].split(' ')[g.clubs.indexOf(away)].split('-').map(Number) as Score);
  const raw = sortItalianGroup(ledger, 18, seed)!;
  // Historical points deductions are applied only to the archive after validating the full league ledger.
  const adjusted = raw.map(row => ({ ...row, pts: row.pts - g.official.find(r => r.club === row.club)!.deduction }));
  const table = legaTable2015(adjusted, ledger.results, seed);
  return { ledger, table, raw, adjusted };
}

for (const g of archive.groups) it('reconstructs every round and final record in 2015/16 group ' + g.group, () => {
  expect(g.clubs).toHaveLength(18);
  expect(g.firstHalf).toHaveLength(17);
  const scheduled: string[] = [];
  for (const day of g.firstHalf) {
    const busy = day.split('|').flatMap(pair => {
      const [home, away] = pair.split('>');
      scheduled.push(home + '|' + away, away + '|' + home);
      return [home, away];
    });
    expect(busy.sort()).toEqual([...g.clubs].sort());
  }
  const { ledger, table, raw, adjusted } = rebuild(g);
  expect(legaTable2015([...ledger.table], ledger.results, seed)).toEqual(raw);
  expect(table).toEqual(sortedTable(adjusted, { rule: 'h2h', pairs: ledger.results }));
  expect(new Set(scheduled).size).toBe(306);
  expect(Object.keys(ledger.results).sort()).toEqual(scheduled.sort());
  expect(table.map(({ club, pts, w, d, l, gf, ga }) => ({ club, points: pts, record: [w, d, l, gf, ga] })))
    .toEqual(g.official.map(({ club, points, record }) => ({ club, points, record })));
  expect(table.reduce((sum, r) => sum + r.gf, 0)).toBe(({ A: 681, B: 668, C: 712 })[g.group]);
});

function leagueScores(matchday: number) {
  const scheduled: Names = {};
  for (const g of archive.groups) {
    for (const pair of g.firstHalf[(matchday - 1) % 17].split('|')) {
      const [home, away] = matchday <= 17 ? pair.split('>') : pair.split('>').reverse();
      scheduled[home + '|' + away] = g.homeScores[home].split(' ')[g.clubs.indexOf(away)];
    }
  }
  return scheduled;
}

it('checks 108 results in the four disputed rounds against the original league notices', () => {
  expect(bulletins.matchdays.map(d => [d.matchday, d.report])).toEqual([
    [4, '35/DIV'], [13, '83/DIV'], [17, '105/DIV'], [34, '169/DIV'],
  ]);
  const corrected: string[] = [];
  for (const { matchday, report, results } of bulletins.matchdays) {
    const scheduled = leagueScores(matchday);
    corrected.push(...Object.keys(scheduled).filter(id => archive.corrections[id]));
    expect(Object.keys(scheduled)).toHaveLength(27);
    expect(scheduled, report).toEqual(results);
  }
  expect(corrected.sort()).toEqual(Object.keys(archive.corrections).sort());
});

it('accounts for 837 games across 31 rounds, including separate notices for postponed fixtures', () => {
  const notices = [...bulletins.matchdays, ...bulletins.supplementaryReports];
  expect(new Set(notices.map(n => n.report)).size).toBe(41);
  const alternate = bulletins.remainingReports.filter(n => bulletins.sources[n.report].includes('/sito/images/stories/'));
  expect(Object.fromEntries(alternate.map(n => [n.report, n.matchday])))
    .toEqual({ '85/DIV': 14, '156/DIV': 29, '160/DIV': 30 });
  const reported = new Set<string>();
  for (let week = 1; week <= 34; week++) {
    const day = notices.filter(n => n.matchday === week);
    if (alternate.some(n => n.matchday === week)) {
      expect(day).toHaveLength(0);
      continue;
    }
    const entries = day.flatMap(n => Object.entries(n.results));
    expect(entries, 'Matchday ' + week).toHaveLength(27);
    expect(Object.fromEntries(entries), 'Matchday ' + week).toEqual(leagueScores(week));
    for (const [pair] of entries) reported.add(pair);
  }
  expect(reported.size).toBe(837);
});

it('adds 81 results from the remaining three matchdays and confirms all 918 league games', () => {
  const extra = bulletins.remainingReports;
  expect(extra.map(n => [n.matchday, n.report, Object.keys(n.results).length])).toEqual([
    [14, '85/DIV', 25], [14, '86/DIV', 2], [29, '156/DIV', 27], [30, '160/DIV', 27],
  ]);
  expect(extra[1].results).toEqual({ 'Mantova|Alessandria': '0-4', 'Pontedera|Pisa': '0-1' });
  for (const week of [14, 29, 30]) {
    const entries = extra.filter(d => d.matchday === week).flatMap(d => Object.entries(d.results));
    expect(Object.fromEntries(entries)).toEqual(leagueScores(week));
  }
  expect(new Set(extra.flatMap(n => Object.keys(n.results))).size).toBe(81);
  const all = [...bulletins.matchdays, ...bulletins.supplementaryReports, ...extra];
  expect(new Set(all.map(n => n.report)).size).toBe(45);
  const entries = all.flatMap(n => Object.entries(n.results));
  expect(entries).toHaveLength(918);
  expect(new Set(entries.map(([id]) => id)).size).toBe(918);
  expect(entries.reduce((sum, [, score]) => {
    const [home, away] = score.split('-').map(Number);
    return sum + home + away;
  }, 0)).toBe(2061);
});

it('reconciles the four incorrect grid cells with the calendar and both clubs before deductions', () => {
  expect(archive.corrections).toEqual({
    'Feralpisalò|Padova': { matrix: [1, 3], calendar: [1, 1], date: '2015-09-27' },
    'Feralpisalò|Pavia': { matrix: [1, 1], calendar: [1, 3], date: '2016-05-08' },
    'Pro Patria|Renate': { matrix: [1, 3], calendar: [0, 1], date: '2016-01-10' },
    'Savona|Rimini': { matrix: [1, 0], calendar: [0, 0], date: '2015-11-28' },
  });
  const changed = archive.groups.flatMap(g => {
    const { ledger } = rebuild(g);
    for (const [id, correction] of Object.entries(archive.corrections)) {
      if (g.clubs.includes(id.split('|')[0])) expect(ledger.results[id], id).toEqual(correction.calendar);
    }
    const original = primaSeason(g.clubs, (home, away) => {
      const id = home + '|' + away;
      return archive.corrections[id]?.matrix ?? ledger.results[id];
    });
    return original.table.filter(({ club, w, d, l, gf, ga }) =>
      [w, d, l, gf, ga].some((v, i) => v !== g.official.find(r => r.club === club)!.record[i])).map(r => r.club);
  });
  expect(changed.sort()).toEqual(['Padova', 'Pavia', 'Pro Patria', 'Renate', 'Rimini', 'Savona']);
  expect(Object.fromEntries(archive.groups.flatMap(g => g.official.filter(r => r.deduction).map(r => [r.club, r.deduction]))))
    .toEqual({ Pavia: 2, 'Pro Patria': 3, Pisa: 1, Teramo: 3, Santarcangelo: 6, Rimini: 2, "L'Aquila": 7, Savona: 14,
      Benevento: 1, Matera: 2, Paganese: 1, Akragas: 5, Catania: 10, Martina: 2, 'Ischia Isolaverde': 4, 'Lupa Castelli Romani': 1 });
});

const matchDates: Partial<Record<SerieBTie['stage'], string[]>> = {
  Quarterfinal: ['2016-05-15'],
  Semifinal: ['2016-05-22', '2016-05-29'],
  Final: ['2016-06-05', '2016-06-12'],
  'Survival playoff': ['2016-05-21', '2016-05-28'],
};

function replay(scores: Scores) {
  const used: string[] = [];
  const play: SerieBPeriod = (home, away, period) => {
    const id = home + '|' + away;
    expect(period, id).toBe('regulation');
    expect(scores[id], id).toBeDefined();
    used.push(id);
    return [...scores[id]];
  };
  function verify(ties: SerieBTie[]) {
    expect(used.sort()).toEqual(Object.keys(scores).sort());
    for (const tie of ties) {
      const dates = tie.games.map(g => archive.postseasonDates[g.home + '|' + g.away]);
      expect(dates).toEqual(matchDates[tie.stage]);
    }
    const games = ties.flatMap(t => t.games);
    expect(games.map(g => g.home + '|' + g.away).sort()).toEqual(used);
    for (const { home, away, goals, extra, penalties } of games) {
      expect(goals).toEqual(scores[home + '|' + away]);
      expect([extra, penalties]).toEqual([undefined, undefined]);
    }
  }
  return { play, verify };
}

it('checks the dates of all 22 postseason matches and retains the four conflicting overview dates', () => {
  const dates = archive.postseasonDates;
  const games = [...Object.keys(archive.playoffs), ...archive.groups.flatMap(g => Object.keys(g.playouts))];
  expect(games).toHaveLength(22);
  expect(Object.keys(dates).sort()).toEqual(games.sort());
  const covered = [...games, ...Object.keys(archive.corrections)].flatMap(id => id.split('|'));
  expect([...new Set(covered)].sort()).toEqual(Object.keys(archive.clubReports).sort());
  expect(archive.overviewQuarterfinalDates).toEqual({
    'Lecce|Bassano': '2016-05-16', 'Pisa|Maceratese': '2016-05-17',
    'Pordenone|Casertana': '2016-05-17', 'Foggia|Alessandria': '2016-05-17',
  });
  for (const id of Object.keys(archive.overviewQuarterfinalDates)) expect(dates[id]).toBe('2016-05-15');
});

it('cross-checks the seven postseason dates and scores with the official schedules and result notices', () => {
  const games = Object.entries(archive.playoffs).concat(archive.groups.flatMap(g => Object.entries(g.playouts)));
  expect(bulletins.postseason.map(d => [d.date, d.schedule, d.report])).toEqual([
    ['2016-05-15', '171/DIV', '177/DIV'], ['2016-05-21', '172/DIV', '182/DIV'],
    ['2016-05-22', '176/DIV', '181/DIV'], ['2016-05-28', '172/DIV', '186/DIV'],
    ['2016-05-29', '176/DIV', '185/DIV'], ['2016-06-05', '187/DIV', '188/DIV'],
    ['2016-06-12', '187/DIV', '190/DIV'],
  ]);
  const cited = ['87/L', '106/L', '159/DIV', '170/DIV', '191/DIV',
    ...bulletins.matchdays.map(d => d.report), ...bulletins.supplementaryReports.map(d => d.report),
    ...bulletins.remainingReports.map(d => d.report)];
  for (const { date, schedule, report, results } of bulletins.postseason) {
    cited.push(schedule, report);
    const played = games.filter(([id]) => archive.postseasonDates[id] === date);
    expect(Object.fromEntries(played.map(([id, goals]) => [id, goals.join('-')])), report).toEqual(results);
  }
  expect(Object.keys(bulletins.sources).sort()).toEqual([...new Set(cited)].sort());
  // 186/DIV prints the first-leg home team again. Schedules 170 and 172
  // and both clubs place the second game at Melfi's Stadio Arturo Valerio.
  expect(bulletins.printed186DIV).toEqual({ 'Martina|Melfi': '0-0' });
  expect(archive.groups[2].playouts).toMatchObject({ 'Martina|Melfi': [1, 0], 'Melfi|Martina': [0, 0] });
});

it('matches the qualification and survival places in 170/DIV before playing the ties', () => {
  const [a, b, c] = archive.groups.map(rebuild);
  const rows = [a, b, c].map(({ table }, i) => {
    const top = table.slice(0, 5);
    // Group C also lists 13th because Catania tied Monopoli on points.
    const bottom = table.slice(i === 2 ? -6 : -5);
    return { group: archive.groups[i].group, top: top.map(r => r.club), bottom: bottom.map(r => r.club),
      points: [...top, ...bottom].map(r => r.pts) };
  });
  expect(rows).toEqual(bulletins.regular170DIV);
  expect(a.ledger.results).toMatchObject({ 'Cuneo|Mantova': [1, 0], 'Mantova|Cuneo': [2, 0] });
  expect(c.ledger.results).toMatchObject({ 'Monopoli|Catania': [1, 2], 'Catania|Monopoli': [0, 0],
    'Lecce|Casertana': [1, 1], 'Casertana|Lecce': [1, 1] });
  expect(c.table.slice(2, 4).map(r => [r.club, r.pts, r.gf - r.ga])).toEqual([['Lecce', 63, 18], ['Casertana', 63, 17]]);
});

it('seeds eight clubs on the three tables and replays the ten promotion games', () => {
  const rebuilt = archive.groups.map(rebuild);
  const tables = rebuilt.map(g => g.table);
  const { play, verify } = replay(archive.playoffs);
  const result = legaPromotion(tables, seed, play, rebuilt.map(g => g.ledger.results))!;
  expect(tables.map(t => [t[1].club, t[1].pts, t[1].gf - t[1].ga]))
    .toEqual([['Pordenone', 65, 22], ['Pisa', 62, 16], ['Foggia', 65, 30]]);
  expect(result.seeds).toEqual(archive.seeds);
  expect(result.seeds).toEqual(bulletins.seeds170DIV);
  expect(result.seeds).toEqual(['Foggia', 'Pordenone', 'Pisa', 'Lecce', 'Bassano', 'Maceratese', 'Casertana', 'Alessandria']);
  verify(result.ties);
  const rounds = (stage: SerieBTie['stage']) => result.ties.filter(t => t.stage === stage);
  expect(rounds('Quarterfinal').map(t => t.winner).sort()).toEqual(['Foggia', 'Lecce', 'Pisa', 'Pordenone']);
  expect(rounds('Semifinal').map(t => t.winner).sort()).toEqual(['Foggia', 'Pisa']);
  expect(rounds('Final')).toMatchObject([{ winner: 'Pisa', decision: 'score', games: [
    { home: 'Pisa', away: 'Foggia', goals: [4, 2] }, { home: 'Foggia', away: 'Pisa', goals: [1, 1] },
  ] }]);
  expect([...tables.map(t => t[0].club), result.winner]).toEqual(archive.promoted);
  expect(archive.promoted).toEqual(['Cittadella', 'SPAL', 'Benevento', 'Pisa']);
});

it('replays twelve survival legs, including the 3-3 tie decided by league position for Prato', () => {
  const exits = archive.groups.flatMap((g, i) => {
    const order = rebuild(g).table.map(r => r.club);
    const { play, verify } = replay(g.playouts);
    const result = legaSurvival(order, play)!;
    verify(result.ties);
    expect(result.ties.map(t => [t.stage, t.games.length, t.decision])).toEqual([
      ['Survival playoff', 2, g.group === 'B' ? 'seed' : 'score'], ['Survival playoff', 2, 'score'],
    ]);
    if (g.group === 'B') expect(result.ties[0]).toMatchObject({ winner: 'Prato', games: [
      { home: 'Lupa Roma', away: 'Prato', goals: [2, 0] }, { home: 'Prato', away: 'Lupa Roma', goals: [3, 1] },
    ] });
    expect(result.out).toContain(order[17]);
    // 191/DIV separates survivors and losers, preserving league order
    // within each set. Martina passed Melfi only after the two legs.
    const lastFive = order.slice(-5);
    const final = [...lastFive.filter(c => !result.out.includes(c)), ...lastFive.filter(c => result.out.includes(c))];
    expect(final).toEqual(bulletins.lastFive191DIV[i]);
    if (g.group === 'C') {
      expect(lastFive.slice(1, 3)).toEqual(['Melfi', 'Martina']);
      expect(final.slice(1, 3)).toEqual(['Martina', 'Melfi']);
    }
    return result.out;
  });
  expect(exits.sort()).toEqual([...archive.relegated].sort());
  expect(exits).toEqual(['AlbinoLeffe', 'Cuneo', 'Ischia Isolaverde', "L'Aquila", 'Lupa Castelli Romani',
    'Lupa Roma', 'Melfi', 'Pro Patria', 'Savona']);
});

it('reconciles the nine sporting exits with later readmissions and the 2016/17 list of 60', () => {
  const r = archive.registration2016;
  expect(r.nonRegistrations).toEqual(['Rimini', 'Pavia', 'Martina']);
  expect(r.otherNonRegistrations).toEqual(['Virtus Lanciano', 'Sporting Bellinzago']);
  expect(r.restored).toEqual(['Melfi', 'AlbinoLeffe', 'Lupa Roma', 'Lupa Castelli Romani']);
  expect(archive.relegated).toEqual(expect.arrayContaining(r.restored));
  expect(r.renamed).toEqual({ 'Lupa Castelli Romani': 'Racing Roma' });
  const outgoing = [...archive.promoted, ...archive.relegated, ...r.nonRegistrations];
  const retained = clubs.filter(c => !outgoing.includes(c));
  const incoming = [...r.fromSerieB, ...r.fromSerieDChampions, ...r.fromSerieDAdditional];
  expect([retained.length, r.fromSerieB.length, r.fromSerieDChampions.length, r.fromSerieDAdditional.length]).toEqual([38, 3, 8, 7]);
  const next = [...retained, ...r.restored.map(c => r.renamed[c] ?? c), ...incoming];
  expect(new Set(next).size).toBe(60);
  expect(next.sort()).toEqual(r.participants);
});
