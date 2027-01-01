// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { sortItalianGroup } from '@/lib/clubManagerItalianMovement';
import type { SerieBGame } from '@/lib/clubManagerItalianPlayoffs';
import { lega2016Arrivals, lega2016Groups } from '@/lib/clubManagerLegaClubs';
import { legaDraw, legaTable2015 } from '@/lib/clubManagerLegaPro';
import { legaPromotion2016, legaSurvival2016, type Lega2016Period } from '@/lib/clubManagerLegaPro2016';
import { primaSeason } from '@/lib/clubManagerPrimaDivisione';

type Score = [number, number];
type Scores = Record<string, Score>;
type Names = Record<string, string>;
type Points = Record<string, number>;
type Clubs = { group: 'A' | 'B' | 'C'; clubs: string[] };
type Group = Clubs & {
  homeScores: Names;
  firstHalf: string[];
  official: { club: string; deduction: number; points: number; record: number[] }[];
  publishedOrder?: string[];
  playouts: Scores;
};
type Changes = {
  nonRegistrations: string[]; otherNonRegistrations: string[];
  fromSerieB: string[]; fromSerieDChampions: string[]; fromSerieDAdditional: string[];
};
type Entry = Changes & { renamed: Names; restored: string[] };
type Exits = { promoted: string[]; relegated: string[] };
type MatchRecord = { group: string; date: string; score: string; source: string };
type Coverage = { both: number; one: number; neither: string[] };
interface Archive extends Exits {
  groups: Group[];
  origins: Record<string, string[]>;
  registration2016: Entry & {
    groupChanges: Names; previousSerieD: Record<string, { group: string; rank: number; points: number }>;
  };
  registration2017: Changes & { participants: string[]; openingNames: Names };
  rulings: { date: string; changes: Points; source: string }[];
  leagueBulletins: {
    sources: Names;
    schedules: { firstDay: number; report: string; rounds: string[] }[];
    matchdays: { matchday: number; report: string; results: Names }[];
    postseason: { date: string; report: string; results: Names }[];
    final231DIV: { group: string; top: string[]; bottom: string[]; points: number[] }[];
  };
  clubReports: Names;
  soccerway: {
    league: Record<string, MatchRecord & { matchday: number }>;
    survival: Record<string, MatchRecord & { stage: string }>;
  };
  clubCoverage: { league: Coverage; postseason: Coverage; cup: Coverage };
  rawSummaries: { itLeagueGoals: number; enGoalsWithPostseason: number; enFanoGF: number; enPoints: Points };
  corrections: Record<string, { matrix: Score; calendar: Score; date: string }>;
  cupFinal: { winner: string; runnerUp: string; games: Scores; dates: Names };
  seeds: string[];
  byes: string[];
  firstFields: string[][];
  secondLegs: string[][];
  quarterfinalLegs: string[][];
  neutralVenue: string;
  playoffs: Scores;
  extra: Scores;
  penalties: Scores;
  attempts: Record<string, string[]>;
  postseasonDates: Names;
  postseasonCorrections: Record<string, { overview: Score; confirmed: Score }>;
  dateCorrections: Record<string, { overview: string; confirmed: string }>;
}

const path = 'scripts/qa/fixtures/italy2010/lega-pro-';
const previous: Exits & { groups: Clubs[]; registration2016: Entry & { participants: string[] } } =
  JSON.parse(readFileSync(path + '2015.json', 'utf8'));
const archive: Archive = JSON.parse(readFileSync(path + '2016.json', 'utf8'));
const { groups, leagueBulletins: notices, cupFinal, postseasonDates } = archive;
const clubs = groups.flatMap(g => g.clubs);
const seed = 2016;
const match = ({ home, away }: SerieBGame) => home + '|' + away;
const names = (row: { club: string }) => row.club;
const goals = (scores: Scores) => Object.values(scores).reduce((n, [a, b]) => n + a + b, 0);

it('reconciles 54 previous clubs to 60 starters, including a rename and four readmissions', () => {
  const r = archive.registration2016;
  const { participants, ...admissions } = previous.registration2016;
  expect(r).toMatchObject(admissions);
  expect([...clubs].sort()).toEqual([...participants].sort());
  const departed = [...previous.promoted, ...previous.relegated, ...r.nonRegistrations];
  const retained = previous.groups.flatMap(g => g.clubs).filter(c => !departed.includes(c));
  expect(retained).toHaveLength(38);
  expect(retained.sort()).toEqual([...archive.origins['Lega Pro']].sort());
  expect(r.nonRegistrations).toEqual(['Rimini', 'Pavia', 'Martina']);
  expect(r.restored).toEqual(['Melfi', 'AlbinoLeffe', 'Lupa Roma', 'Lupa Castelli Romani']);
  expect(previous.relegated).toEqual(expect.arrayContaining(r.restored));
  expect(r.renamed).toEqual({ 'Lupa Castelli Romani': 'Racing Roma' });
  expect(r.restored.map(c => r.renamed[c] ?? c)).toEqual(archive.origins.restored);
  const changes: Names = {};
  for (const club of [...retained, ...r.restored]) {
    const current = r.renamed[club] ?? club;
    const from = previous.groups.find(g => g.clubs.includes(club))!.group;
    const to = groups.find(g => g.clubs.includes(current))!.group;
    if (from !== to) changes[current] = from + '>' + to;
  }
  expect(changes).toEqual(r.groupChanges);
  expect(Object.keys(changes)).toHaveLength(19);
  expect(changes).toMatchObject({ 'Lupa Roma': 'B>A', 'Racing Roma': 'C>A' });
  expect(Object.values(archive.origins).flat().sort()).toEqual([...clubs].sort());
  expect(new Set(clubs).size).toBe(60);
  expect(groups.map(g => g.group)).toEqual(['A', 'B', 'C']);
  const regional = groups.map(g => [...g.clubs].sort());
  expect(lega2016Groups.map(g => [...g].sort())).toEqual(regional);
  expect(legaDraw([...clubs].reverse(), 20, true)).toEqual(regional);
});

it('distinguishes returning identities, new entrants and failed applications from other divisions', () => {
  const r = archive.registration2016;
  expect(r.fromSerieB).toEqual(['Como', 'Livorno', 'Modena']);
  expect(r.fromSerieB).toEqual(archive.origins['Serie B']);
  expect(r.otherNonRegistrations).toEqual(['Virtus Lanciano', 'Sporting Bellinzago']);
  const champions = Object.entries(r.previousSerieD).filter(([, row]) => row.rank === 1);
  expect(champions.map(([, row]) => row.group)).toEqual('ABCDEFGHI'.split(''));
  expect(champions.map(([club]) => club)).toEqual(['Sporting Bellinzago', ...r.fromSerieDChampions]);
  expect(r.fromSerieDChampions).toEqual(archive.origins['Serie D']);
  expect(r.fromSerieDAdditional).toEqual(archive.origins.additionalSerieD);
  expect(r.fromSerieDAdditional.map(c => r.previousSerieD[c].rank)).toEqual([5, 3, 5, 2, 4, 5, 2]);
  const returning = ['Piacenza', 'Venezia', 'Parma', 'Gubbio', 'Siracusa', 'Forlì', 'Taranto', 'Reggina'];
  const arrivals = [...r.fromSerieDChampions, ...r.fromSerieDAdditional].filter(c => !returning.includes(c));
  expect(arrivals.sort()).toEqual([...lega2016Arrivals].sort());
  expect(arrivals).toHaveLength(7);
});

function rebuild(g: Group, asOf = '2017-06-27') {
  const ledger = primaSeason(g.clubs, (home, away) =>
    g.homeScores[home].split(' ')[g.clubs.indexOf(away)].split('-').map(Number) as Score);
  const adjusted = ledger.table.map(row => ({
    ...row, pts: archive.rulings.reduce((pts, r) => r.date <= asOf ? pts + (r.changes[row.club] ?? 0) : pts, row.pts),
  }));
  return { ledger, table: legaTable2015(adjusted, ledger.results, seed) };
}

const completed = groups.map(g => rebuild(g));
const tables = completed.map(g => g.table);
const close = groups.map(g => rebuild(g, '2017-05-07').table);
const league: Scores = Object.assign({}, ...completed.map(g => g.ledger.results));

it.each(groups)('replays all 380 games and reconstructs all 20 records in $group', g => {
  expect(g.clubs).toHaveLength(20);
  expect(g.firstHalf).toHaveLength(19);
  for (const club of g.clubs) {
    const row = g.homeScores[club].split(' ');
    expect(row).toHaveLength(20);
    expect(row[g.clubs.indexOf(club)]).toBe('-');
  }
  const { ledger, table } = rebuild(g);
  expect(Object.keys(ledger.results)).toHaveLength(380);
  expect(legaTable2015(ledger.table, ledger.results, seed)).toEqual(sortItalianGroup(ledger, 20, seed));
  expect(table.map(({ club, pts, w, d, l, gf, ga }) => ({
    club, points: pts, record: [w, d, l, gf, ga], deduction: 3 * w + d - pts,
  }))).toEqual(g.official);
  expect(goals(ledger.results)).toBe(({ A: 916, B: 836, C: 907 })[g.group]);
});

it('checks both venues on all 38 matchdays against the four independent programme circulars', () => {
  expect(notices.schedules.map(n => [n.report, n.firstDay, n.rounds.length])).toEqual([
    ['2/DIV', 1, 3], ['12/DIV', 4, 12], ['67/DIV', 16, 12], ['144/DIV', 28, 11],
  ]);
  const scheduled: string[] = [];
  for (const { report, firstDay, rounds } of notices.schedules) {
    expect(notices.sources[report]).toContain('/com/1617-' + report.replace('/', '') + '.pdf');
    for (const [offset, printed] of rounds.entries()) {
      const day = firstDay + offset;
      const pairs = groups.flatMap(g => g.firstHalf[(day - 1) % 19].split('|'))
        .map(pair => day <= 19 ? pair : pair.split('>').reverse().join('>'));
      expect(pairs.sort(), 'Day ' + day).toEqual(printed.split('|').sort());
      expect(pairs.flatMap(p => p.split('>')).sort()).toEqual([...clubs].sort());
      scheduled.push(...pairs.map(p => p.replace('>', '|')));
    }
  }
  expect(new Set(scheduled).size).toBe(1140);
  expect(scheduled.sort()).toEqual(Object.keys(league).sort());
});

it('retains every printed score, including the reversed Como result in 188/DIV', () => {
  expect(notices.matchdays.map(n => [n.report, n.matchday, Object.keys(n.results).length])).toEqual([
    ['16/DIV', 2, 29], ['38/DIV', 6, 30], ['90/DIV', 16, 29], ['149/DIV', 27, 30],
    ['158/DIV', 29, 30], ['160/DIV', 30, 30], ['186/DIV', 35, 30], ['188/DIV', 36, 27], ['200/DIV', 38, 30],
  ]);
  const seen = new Set<string>();
  const conflicts: string[][] = [];
  const rounds = notices.schedules.flatMap(s => s.rounds);
  for (const { report, matchday, results } of notices.matchdays) {
    const scheduled = rounds[matchday - 1].split('|');
    for (const [id, raw] of Object.entries(results)) {
      expect(scheduled).toContain(id.replace('|', '>'));
      const score = league[id].join('-');
      if (score !== raw) conflicts.push([report, id, raw, score]);
      seen.add(id);
    }
  }
  expect(seen.size).toBe(265);
  expect(conflicts).toEqual([['188/DIV', 'Como|Lupa Roma', '1-2', '2-1']]);
  expect(Object.keys(archive.clubReports)).toHaveLength(53);
  const coverage = archive.clubCoverage.league;
  expect([coverage.both, coverage.one, coverage.neither.length]).toEqual([856, 266, 18]);
  expect(coverage.neither.filter(id => seen.has(id))).toEqual([
    'Giana Erminio|Pontedera', 'Pontedera|Giana Erminio', 'Forlì|Sambenedettese',
  ]);
});

it('checks all 15 other league scores and both Forlì vs Fano legs against separate Soccerway records', () => {
  const { league: games, survival: legs } = archive.soccerway;
  const printed = new Set(notices.matchdays.flatMap(r => Object.keys(r.results)));
  const gaps = archive.clubCoverage.league.neither.filter(id => !printed.has(id));
  expect(gaps).toHaveLength(15);
  expect(Object.keys(games).sort()).toEqual(gaps.sort());
  const rounds = notices.schedules.flatMap(s => s.rounds);
  for (const [id, game] of Object.entries(games)) {
    expect(rounds[game.matchday - 1].split('|')).toContain(id.replace('|', '>'));
    expect(groups.find(g => g.group === game.group)!.clubs).toEqual(expect.arrayContaining(id.split('|')));
    expect(league[id].join('-'), id).toBe(game.score);
  }
  expect(Object.keys(legs).sort()).toEqual([...archive.clubCoverage.postseason.neither].sort());
  for (const [id, leg] of Object.entries(legs)) {
    expect(leg).toMatchObject({ group: 'B', stage: 'Play Out - Final', date: postseasonDates[id] });
    expect(groups[1].playouts[id].join('-')).toBe(leg.score);
  }
  const records = [...Object.values(games), ...Object.values(legs)];
  expect(records.every(r => r.source.startsWith('https://www.soccerway.com/match/'))).toBe(true);
  expect(new Set(records.map(r => new URL(r.source).searchParams.get('mid')).filter(Boolean)).size).toBe(17);
});

it('applies 26 net penalty points once, on the relevant side of the May 7 league close', () => {
  expect(archive.rulings).toHaveLength(12);
  expect(archive.rulings.every(r => r.source.includes('figc.it/') || r.source === notices.sources['4/DIV'])).toBe(true);
  expect(archive.rulings.filter(r => r.date > '2017-05-07').map(r => [r.date, r.changes])).toEqual([
    ['2017-05-17', { Santarcangelo: 1 }], ['2017-05-24', { Sambenedettese: -1 }], ['2017-06-07', { Messina: -2 }],
  ]);
  const totals = tables.flat().map(r => [r.club, 3 * r.w + r.d - r.pts] as const).filter(([, n]) => n > 0);
  expect(Object.fromEntries(totals)).toEqual({
    Lucchese: 2, Pistoiese: 1, Sambenedettese: 1, Santarcangelo: 1, Maceratese: 4, Ancona: 1,
    Paganese: 1, Casertana: 2, Fondi: 1, Catania: 7, Messina: 4, Melfi: 1,
  });
  expect(totals.reduce((n, [, p]) => n + p, 0)).toBe(26);
  const points = (table: typeof tables) => Object.keys(archive.rawSummaries.enPoints)
    .map(c => table.flat().find(r => r.club === c)!.pts);
  expect(archive.rawSummaries.enPoints).toEqual({ Sambenedettese: 56, Santarcangelo: 50, Maceratese: 45, Messina: 44 });
  expect(points(close)).toEqual([56, 50, 46, 44]);
  expect(points(tables)).toEqual([55, 51, 46, 42]);
});

it('uses direct results for the title and final playoff berth and preserves the Messina ranking discrepancy', () => {
  expect([league['Cremonese|Alessandria'], league['Alessandria|Cremonese']]).toEqual([[1, 0], [1, 1]]);
  expect(tables[0].slice(0, 2).map(r => [r.club, r.pts])).toEqual([['Cremonese', 78], ['Alessandria', 78]]);
  expect([league['Bassano|Santarcangelo'], league['Santarcangelo|Bassano']]).toEqual([[4, 0], [3, 0]]);
  expect(tables[1].slice(9, 11).map(r => [r.club, r.pts])).toEqual([['Bassano', 51], ['Santarcangelo', 51]]);
  expect(close[2].map(names)).toEqual(groups[2].publishedOrder);
  expect(close[2].slice(13, 15).map(names)).toEqual(['Messina', 'Monopoli']);
  expect([league['Monopoli|Messina'], league['Messina|Monopoli']]).toEqual([[2, 1], [1, 0]]);
  expect(tables[2].slice(13, 15).map(r => [r.club, r.pts, r.gf - r.ga]))
    .toEqual([['Monopoli', 42, -12], ['Messina', 42, -14]]);
});

it('preserves the erroneous grid and aggregate values while rebuilding goals from the corrected matches', () => {
  expect(archive.corrections).toEqual({ 'Teramo|Padova': { matrix: [1, 2], calendar: [0, 0], date: '2016-10-08' } });
  expect(league['Teramo|Padova']).toEqual(archive.corrections['Teramo|Padova'].calendar);
  expect(archive.rawSummaries.enFanoGF).toBe(32);
  expect(tables[1].find(r => r.club === 'Fano')!.gf).toBe(28);
  expect(archive.rawSummaries.itLeagueGoals).toBe(2666);
  expect(goals(league)).toBe(2659);
  const post = goals(archive.playoffs) + goals(archive.extra) + groups.reduce((n, g) => n + goals(g.playouts), 0);
  expect(post).toBe(102);
  expect(goals(league) + post).toBe(archive.rawSummaries.enGoalsWithPostseason);
});

const neutral = ['Parma|Pordenone', 'Alessandria|Reggiana', 'Parma|Alessandria'];
const draw = archive.quarterfinalLegs.flatMap(([first]) => first.split('|'));

function promotion(ranks: typeof tables) {
  const play: Lega2016Period = (home, away, period, isNeutral) => {
    const id = home + '|' + away;
    expect(Boolean(isNeutral), id).toBe(neutral.includes(id));
    const book = { regulation: archive.playoffs, extra: archive.extra, penalties: archive.penalties }[period];
    expect(book, id + ' ' + period).toHaveProperty(id);
    return book[id];
  };
  return legaPromotion2016(ranks, seed, play, cupFinal, {}, draw)!;
}

it('uses the cup runner-up for the fourth bye and expands C to include eleventh place', () => {
  expect(cupFinal).toEqual({
    winner: 'Venezia', runnerUp: 'Matera', games: { 'Matera|Venezia': [1, 0], 'Venezia|Matera': [3, 1] },
    dates: { 'Matera|Venezia': '2017-03-29', 'Venezia|Matera': '2017-04-26' },
  });
  expect(close[1][0].club).toBe(cupFinal.winner);
  expect(close[2][2].club).toBe(cupFinal.runnerUp);
  const result = promotion(close);
  expect([result.cupBerth, result.cupSource]).toEqual(['Matera', 'runnerUp']);
  expect(result.byes).toEqual(['Alessandria', 'Parma', 'Lecce', 'Matera']);
  expect(result.byes).toEqual(archive.byes);
  expect(result.firstFields).toEqual(archive.firstFields);
  expect(result.firstFields[2]).toEqual(close[2].slice(3, 11).map(names));
  expect(result.firstFields[2][7]).toBe('Catania');
  expect(result.seeds).toEqual(archive.seeds);
  expect(new Set(result.seeds).size).toBe(28);
  expect(promotion(tables).seeds).toEqual(result.seeds);
});

it('replays all 39 promotion games in the actual draw, checking each leg, venue and round winner', () => {
  const result = promotion(close);
  const { ties } = result;
  expect(ties).toHaveLength(27);
  const stages = ['First round', 'Second round', 'Quarterfinal', 'Semifinal', 'Final'];
  expect(stages.map(stage => ties.filter(t => t.stage === stage).length)).toEqual([12, 8, 4, 2, 1]);
  const games = ties.flatMap(t => t.games);
  expect(games).toHaveLength(39);
  expect(games.map(match).sort()).toEqual(Object.keys(archive.playoffs).sort());
  expect(ties.slice(0, 12).map(t => t.winner)).toEqual([
    'Livorno', 'Lucchese', 'Giana Erminio', 'Piacenza', 'Pordenone', 'AlbinoLeffe', 'Reggiana',
    'Sambenedettese', 'Juve Stabia', 'Virtus Francavilla', 'Casertana', 'Cosenza',
  ]);
  expect(ties.slice(12, 20).map(t => t.games.map(match))).toEqual(archive.secondLegs);
  expect(ties.slice(12, 20).map(t => t.winner)).toEqual([
    'Alessandria', 'Parma', 'Lecce', 'Cosenza', 'Livorno', 'Pordenone', 'Reggiana', 'Lucchese',
  ]);
  expect(ties.filter(t => t.decision === 'seed').map(t => t.winner))
    .toEqual(['Giana Erminio', 'Reggiana', 'Juve Stabia', 'Virtus Francavilla', 'Lecce', 'Livorno']);
  expect(result.finalEight).toEqual(draw);
  expect(ties.slice(20, 24).map(t => t.games.map(match))).toEqual(archive.quarterfinalLegs);
  expect(ties.slice(20).map(t => t.winner))
    .toEqual(['Parma', 'Pordenone', 'Alessandria', 'Reggiana', 'Parma', 'Alessandria', 'Parma']);
  expect(archive.neutralVenue).toBe('Stadio Artemio Franchi, Florence');
  expect(ties.filter(t => t.neutral).flatMap(t => t.games.map(match))).toEqual(neutral);
  expect(neutral.map(k => postseasonDates[k])).toEqual(['2017-06-13', '2017-06-14', '2017-06-17']);
  expect(ties[26].games[0].goals).toEqual([2, 0]);
  expect([...tables.map(t => t[0].club), result.winner]).toEqual(archive.promoted);
  expect(archive.promoted).toEqual(['Cremonese', 'Venezia', 'Foggia', 'Parma']);
});

it('reproduces the two 5-4 shootouts and isolates Reggiana’s extra-time goal', () => {
  const { ties } = promotion(close);
  const games = ties.flatMap(t => t.games);
  expect(games.filter(g => g.extra).map(match).sort()).toEqual(Object.keys(archive.extra).sort());
  expect(games.find(g => match(g) === 'Reggiana|Livorno')).toMatchObject({ goals: [1, 2], extra: [1, 0] });
  expect(ties.filter(t => t.decision === 'penalties').map(t => t.winner)).toEqual(['Alessandria', 'Parma']);
  const kicks = games.filter(g => g.penalties);
  expect(kicks.map(match)).toEqual(['Alessandria|Lecce', 'Parma|Pordenone']);
  expect(archive.attempts).toEqual({ 'Alessandria|Lecce': ['111101', '011110'], 'Parma|Pordenone': ['110111', '101110'] });
  for (const game of kicks) {
    expect(game.extra).toEqual([0, 0]);
    const attempts = archive.attempts[match(game)];
    expect(attempts.map(s => s.slice(0, 5).split('1').length - 1)).toEqual([4, 4]);
    expect(attempts.map(s => s.split('1').length - 1)).toEqual(game.penalties);
    expect(game.penalties).toEqual([5, 4]);
  }
});

it('checks the 12 archived postseason bulletin results and keeps conflicting results and dates visible', () => {
  expect(notices.postseason.map(n => [n.report, n.date, Object.keys(n.results).length])).toEqual([
    ['215/DIV', '2017-05-24', 8], ['220/DIV', '2017-05-31', 4],
  ]);
  for (const { results, date } of notices.postseason) {
    const onDate = Object.fromEntries(Object.entries(archive.playoffs)
      .filter(([id]) => postseasonDates[id] === date).map(([id, score]) => [id, score.join('-')]));
    expect(onDate).toEqual(results);
  }
  expect(archive.postseasonCorrections).toEqual({
    'Pordenone|Bassano': { overview: [2, 1], confirmed: [2, 0] },
    'Melfi|Akragas': { overview: [1, 1], confirmed: [0, 0] },
  });
  expect(archive.playoffs['Pordenone|Bassano']).toEqual(archive.postseasonCorrections['Pordenone|Bassano'].confirmed);
  expect(groups[2].playouts['Melfi|Akragas']).toEqual(archive.postseasonCorrections['Melfi|Akragas'].confirmed);
  expect(archive.dateCorrections).toEqual({ 'Virtus Francavilla|Fondi': { overview: '2017-05-13', confirmed: '2017-05-14' } });
  expect(postseasonDates['Virtus Francavilla|Fondi']).toBe('2017-05-14');
  expect(archive.clubCoverage.postseason).toEqual({ both: 38, one: 11, neither: ['Forlì|Fano', 'Fano|Forlì'] });
  expect(archive.clubCoverage.cup).toEqual({ both: 2, one: 0, neither: [] });
  expect(Object.keys(postseasonDates).sort()).toEqual([
    ...Object.keys(archive.playoffs), ...groups.flatMap(g => Object.keys(g.playouts)),
  ].sort());
});

function survival() {
  return groups.map((g, i) => legaSurvival2016(close[i], (home, away, period) => {
    expect(period).toBe('regulation');
    return g.playouts[home + '|' + away];
  })!);
}

it('replays the six relegation ties and all 12 legs, with the higher side at home second', () => {
  const results = survival();
  expect(results.map(r => r.direct)).toEqual([['Racing Roma'], ['Ancona'], ['Taranto']]);
  expect(results.map(r => r.gaps)).toEqual([[6, 1], [6, 2], [5, 1]]);
  for (const [i, { ties }] of results.entries()) {
    expect(ties.flatMap(t => t.games.map(match)).sort()).toEqual(Object.keys(groups[i].playouts).sort());
    expect(ties.map(t => t.games.map(game => postseasonDates[match(game)])))
      .toEqual([['2017-05-21', '2017-05-28'], ['2017-05-21', '2017-05-28']]);
    expect(ties.map(t => t.games.map(game => game.home)))
      .toEqual([[close[i][18].club, close[i][15].club], [close[i][17].club, close[i][16].club]]);
  }
  const all = results.flatMap(r => r.ties);
  expect(all.map(t => t.winner)).toEqual(['Carrarese', 'Prato', 'Teramo', 'Fano', 'Akragas', 'Catanzaro']);
  expect(all.filter(t => t.decision === 'seed').map(t => t.winner)).toEqual(['Prato', 'Teramo', 'Akragas']);
  expect(results.flatMap(r => r.out)).toEqual(archive.relegated);
});

it('checks the 27 published final positions and points in 231/DIV after the playouts', () => {
  const exits = survival();
  const decisions = tables.map((table, i) => {
    const final = [...table.filter(r => !exits[i].out.includes(r.club)), ...table.filter(r => exits[i].out.includes(r.club))];
    return { group: groups[i].group, top: final.slice(0, 4).map(names), bottom: final.slice(15).map(names),
      points: [...final.slice(0, 4), ...final.slice(15)].map(r => r.pts) };
  });
  expect(decisions).toEqual(notices.final231DIV);
  expect(decisions.flatMap(d => d.bottom.slice(2))).toEqual(archive.relegated);
  expect(tables[2].slice(16, 18).map(names)).toEqual(['Vibonese', 'Catanzaro']);
  expect(decisions[2].bottom.slice(1, 3)).toEqual(['Catanzaro', 'Vibonese']);
});

it('keeps the next admission list distinct from sporting exits and subsequent rulings', () => {
  const r = archive.registration2017;
  expect(r.nonRegistrations).toEqual(['Mantova', 'Como', 'Maceratese', 'Messina']);
  expect(r.otherNonRegistrations).toEqual(['Latina']);
  const leaving = [...archive.promoted, ...archive.relegated, ...r.nonRegistrations];
  const remaining = clubs.filter(c => !leaving.includes(c));
  expect(remaining).toHaveLength(43);
  expect(r.fromSerieB).toEqual(['Pisa', 'Vicenza', 'Trapani']);
  expect(r.fromSerieDChampions).toHaveLength(9);
  expect(r.fromSerieDAdditional).toEqual(['Triestina', 'Rende']);
  expect([...remaining, ...r.fromSerieB, ...r.fromSerieDChampions, ...r.fromSerieDAdditional].sort())
    .toEqual([...r.participants].sort());
  expect(new Set(r.participants).size).toBe(57);
  expect(r.openingNames).toEqual({ Fondi: 'Racing Fondi' });
  expect(r.participants).toContain('Modena');
  expect(r.participants).not.toContain('Vibonese');
});
