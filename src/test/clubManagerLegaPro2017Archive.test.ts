// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { SerieBGame, SerieBPeriod } from '@/lib/clubManagerItalianPlayoffs';
import { completeLeagueFinish } from '@/lib/clubManagerLeagueFinish';
import { lega2017Arrivals, lega2017Groups } from '@/lib/clubManagerLegaClubs';
import { legaCup2017 } from '@/lib/clubManagerLegaCup2017';
import { legaDraw, legaTable2015 } from '@/lib/clubManagerLegaPro';
import { legaPromotion2017, legaSurvival2017 } from '@/lib/clubManagerLegaPro2017';
import { primaSeason } from '@/lib/clubManagerPrimaDivisione';

type Score = [number, number];
type Scores = Record<string, Score>;
type Names = Record<string, string>;
type Points = Record<string, number>;
type Row = { club: string; points: number; record: number[] };
type Group = {
  group: 'A' | 'B' | 'C'; clubs: string[]; official: (Row & { deduction: number })[];
  homeScores: Names; firstHalf: string[]; calendar: string[]; playouts: Scores;
};
type Admissions = {
  nonRegistrations: string[]; otherNonRegistrations: string[]; openingNames: Names;
  fromSerieB: string[]; fromSerieDChampions: string[]; fromSerieDAdditional: string[];
};
type Exits = { promoted: string[]; relegated: string[] };
type Ledger = { regulation: Scores; extra: Scores; penalties: Scores };
interface Archive extends Exits {
  registration2017: Admissions; excluded: string[]; openingGroups: string[][]; groups: Group[];
  rulings: { date: string; changes: Points; source: string; judgment?: string }[];
  additionalAppeals: { date: string; case: string; original: string; revisedDeductions: Points; source: string }[];
  rawSummaries: { itMatches: number; itGoals: number; enMatchesWithPostseason: number;
    enGoalsWithPostseason: number; enPoints: Points };
  corrections: Record<string, { matrix: Score; calendar: Score; matchday: number; date: string; source: string }>;
  firstFields: string[][]; nationalSeeds: string[][];
  draw: { national1: string[]; national2: string[]; semifinals: number[] };
  playoffs: Scores; extra: Scores; penalties: Scores; neutralVenue: string;
  postseasonDates: Names; clubReports: Names;
  cup: Ledger & {
    winner: string; runnerUp: string; groups: Record<string, Row[]>; direct: string[];
    firstHosts: string[]; knockout: Record<string, string[]>; awarded: string[]; dates: Names;
    clubReports: Names; finalReports: Names;
  };
}

const path = 'scripts/qa/fixtures/italy2010/lega-pro-';
const previous: Exits & { groups: { clubs: string[] }[]; registration2017: Admissions & { participants: string[] } } =
  JSON.parse(readFileSync(path + '2016.json', 'utf8'));
const archive: Archive = JSON.parse(readFileSync(path + '2017.json', 'utf8'));
const { groups, openingGroups, cup, postseasonDates, draw } = archive;
const seed = 2017;
const clubs = openingGroups.flat();
const match = ({ home, away }: SerieBGame) => home + '|' + away;
const name = (r: { club: string }) => r.club;
const goals = (games: Scores) => Object.values(games).reduce((sum, [a, b]) => sum + a + b, 0);
const byClub = ({ club, pts, w, d, l, gf, ga }: ReturnType<typeof primaSeason>['table'][number]) =>
  ({ club, points: pts, record: [w, d, l, gf, ga] });

it('links 43 retained clubs and 14 entrants to the three opening groups before the exclusion', () => {
  const r = archive.registration2017;
  expect(previous.registration2017).toMatchObject(r);
  const leaving = [...previous.promoted, ...previous.relegated, ...r.nonRegistrations];
  const retained = previous.groups.flatMap(g => g.clubs).filter(c => !leaving.includes(c));
  expect(retained).toHaveLength(43);
  const intake = [...r.fromSerieDChampions, ...r.fromSerieDAdditional];
  expect([...retained, ...r.fromSerieB, ...intake].sort()).toEqual([...clubs].sort());
  expect([...clubs].sort()).toEqual([...previous.registration2017.participants].sort());
  expect(r.fromSerieDAdditional).toEqual(['Triestina', 'Rende']);
  expect(intake.filter(c => !['Cuneo', 'Monza', 'Triestina'].includes(c)).sort()).toEqual([...lega2017Arrivals].sort());
  expect(lega2017Arrivals).toHaveLength(8);
  expect(r.openingNames).toEqual({ Fondi: 'Racing Fondi' });
  expect(clubs).toEqual(expect.arrayContaining(['Fondi', 'Siena', 'Bassano', 'Viterbese Castrense']));
  expect(new Set(clubs).size).toBe(57);
  expect(lega2017Groups).toEqual(openingGroups);
  expect(legaDraw([...clubs].reverse(), 19)).toEqual(openingGroups);
  expect(openingGroups[1]).toEqual(expect.arrayContaining(['Renate', 'Modena']));
  expect(archive.excluded).toEqual(['Modena']);
  expect(groups.map(g => g.clubs)).toEqual(openingGroups.map(g => g.filter(c => !archive.excluded.includes(c))));
});

// Calendar return scores are already in the return host's perspective.
// Keep the grid separate so a corrected score can't hide a disagreement.
function schedule(g: Group) {
  const rounds = g.calendar.map((day, i) => {
    const scores = day.split(' ');
    const pairs = g.firstHalf[i % 19].split('|');
    if (pairs.length !== scores.length) throw new Error('Incomplete matchday ' + (i + 1));
    return pairs.map((pair, j) => {
      const sides = pair.split('>');
      const key = (i < 19 ? sides : sides.reverse()).join('|');
      return { key, day: i + 1, score: scores[j].split('-').map(Number) as Score };
    });
  });
  return { rounds, scores: Object.fromEntries(rounds.flat().map(r => [r.key, r.score])) };
}

// Recalculate each refund against the exact decision under appeal.
// Arezzo and Matera both had separate decisions affecting their totals.
const appealChanges: Points = {};
for (const appeal of archive.additionalAppeals) {
  const ruling = archive.rulings.find(r => r.date === appeal.original)!;
  for (const [club, deduction] of Object.entries(appeal.revisedDeductions)) {
    appealChanges[club] = (appealChanges[club] ?? 0) - ruling.changes[club] - deduction;
  }
}

// The sporting ledger stays unadjusted. Only the archive includes rulings.
function adjustment(club: string) {
  return archive.rulings.reduce((sum, r) => sum + (r.changes[club] ?? 0), appealChanges[club] ?? 0);
}

const completed = groups.map(g => {
  const { rounds, scores } = schedule(g);
  const ledger = primaSeason(g.clubs, (home, away) => scores[home + '|' + away]);
  const adjusted = ledger.table.map(row => ({ ...row, pts: row.pts + adjustment(row.club) }));
  return { rounds, ledger, table: legaTable2015(adjusted, ledger.results, seed) };
});
const tables = completed.map(c => c.table);
const league: Scores = Object.assign({}, ...completed.map(c => c.ledger.results));

it.each(groups)('checks all 38 dates, home and away records and every ranked row in group $group', g => {
  const { rounds, ledger, table } = completed[groups.findIndex(c => c.group === g.group)];
  const size = g.group === 'B' ? 18 : 19;
  expect(g.clubs).toHaveLength(size);
  expect(g.firstHalf).toHaveLength(19);
  expect(rounds).toHaveLength(38);
  for (const [i, games] of rounds.entries()) {
    const count = g.group === 'B' && i !== 8 && i !== 27 ? 8 : 9;
    expect(games).toHaveLength(count);
    const teams = new Set(games.flatMap(game => game.key.split('|')));
    expect(teams.size).toBe(count * 2);
    expect([...teams].every(c => g.clubs.includes(c))).toBe(true);
  }
  expect(rounds.flat()).toHaveLength(size * (size - 1));
  expect(new Set(rounds.flat().map(r => r.key)).size).toBe(size * (size - 1));
  expect(completeLeagueFinish(ledger, size)).toBe(true);
  expect(goals(ledger.results)).toBe(({ A: 821, B: 656, C: 757 })[g.group]);
  expect(table.map(row => ({ ...byClub(row), deduction: row.w * 3 + row.d - row.pts }))).toEqual(g.official);
});

it('retains 989 agreements and the one conflicting grid cell, resolved by the visiting club', () => {
  const differences = [];
  for (const [i, g] of groups.entries()) {
    expect(Object.keys(g.homeScores)).toEqual(g.clubs);
    for (const [j, club] of g.clubs.entries()) {
      const row = g.homeScores[club].split(' ');
      expect(row).toHaveLength(g.clubs.length);
      expect(row[j]).toBe('-');
    }
    for (const { day, key, score } of completed[i].rounds.flat()) {
      const [home, away] = key.split('|');
      const raw = g.homeScores[home].split(' ')[g.clubs.indexOf(away)];
      if (score.join('-') !== raw) differences.push([key, day, raw, score]);
    }
  }
  const id = 'Catania|Virtus Francavilla';
  expect(Object.keys(league)).toHaveLength(990);
  expect(differences).toEqual([[id, 23, '2-0', [1, 0]]]);
  expect(Object.keys(archive.corrections)).toEqual([id]);
  expect(archive.corrections[id]).toMatchObject({ matchday: 23, matrix: [2, 0], calendar: [1, 0], date: '2018-01-29' });
  expect(archive.corrections[id].source).toContain('virtusfrancavillacalcio.it/2018/01/29/catania-virtus-francavilla-calcio-1-0');
  expect(league[id]).toEqual(archive.corrections[id].calendar);
  expect(tables[2][1]).toMatchObject({ club: 'Catania', gf: 65 });
  expect(tables[2][8]).toMatchObject({ club: 'Virtus Francavilla', ga: 43 });
});

it('reconciles the six restored points without counting an appeal against the wrong sanction', () => {
  expect(archive.additionalAppeals.map(a => [a.case, a.date, a.original, a.revisedDeductions])).toEqual([
    ['110/CFA', '2018-05-03', '2018-04-18', { Siracusa: 0 }],
    ['113/CFA', '2018-05-09', '2018-04-18', { Arezzo: 6 }],
    ['114/CFA', '2018-05-09', '2018-03-27', { Vicenza: 3, Arezzo: 4 }],
    ['115/CFA', '2018-05-09', '2018-04-18', { Matera: 4 }],
  ]);
  for (const a of archive.additionalAppeals) {
    expect(a.source).toContain('figc.it/it/federazione/giustizia-sportiva/provvedimenti/corte-federale-appello/comunicato-n-'
      + a.case.split('/')[0] + 'cfa-');
  }
  expect(archive.rulings.find(r => r.date === '2018-05-11')?.judgment).toContain('comunicato-n-119cfa-');
  expect(archive.rulings.flatMap(r => Object.values(r.changes)).reduce((sum, n) => sum + n, 0)).toBe(-74);
  expect(appealChanges).toEqual({ Arezzo: 2, Vicenza: 1, Matera: 2, Siracusa: 1 });
  expect(Object.values(appealChanges).reduce((sum, n) => sum + n, 0)).toBe(6);
  expect(['Arezzo', 'Vicenza', 'Matera', 'Siracusa'].map(adjustment)).toEqual([-13, -3, -13, -10]);
});

it('accounts for 68 penalty points and distinguishes Akragas on zero from an excluded club', () => {
  expect(archive.rulings).toHaveLength(9);
  expect(archive.rulings.every(r => r.source.startsWith('https://www.figc.it/'))).toBe(true);
  expect(archive.rulings.filter(r => r.changes.Akragas).map(r => [r.date, r.changes.Akragas])).toEqual([
    ['2017-11-27', -3], ['2018-03-27', -2], ['2018-04-18', -4], ['2018-05-02', -6],
  ]);
  expect(clubs.reduce((sum, c) => sum - adjustment(c), 0)).toBe(68);
  expect(completed[2].ledger.table.find(r => r.club === 'Akragas')).toMatchObject({ pts: 15, w: 3, d: 6, l: 27 });
  expect(tables[2][18]).toMatchObject({ club: 'Akragas', pts: 0, gf: 18, ga: 66 });
  expect(Object.keys(league).some(k => k.includes('Modena'))).toBe(false);
  expect(archive.rawSummaries.enPoints).toEqual({ 'Pro Piacenza': 41 });
  expect(archive.rulings.find(r => r.date === '2018-05-11')?.changes)
    .toEqual({ Matera: 4, 'Pro Piacenza': -2, Santarcangelo: -2 });
  expect(tables[0].slice(13, 16).map(r => [r.club, r.pts])).toEqual([['Pro Piacenza', 39], ['Arzachena', 39], ['Arezzo', 39]]);
  expect(tables[1].slice(15, 17).map(r => [r.club, r.pts])).toEqual([['Teramo', 35], ['Santarcangelo', 35]]);
  expect(tables[2].slice(11, 14).map(name)).toEqual(['Matera', 'Siracusa', 'Catanzaro']);
});

// Matchups, venues and periods must all come from the simulator. Do not
// supply a default score for a missing leg or a spurious extra period.
function replay(scores: Ledger) {
  const calls: Ledger = { regulation: {}, extra: {}, penalties: {} };
  const play: SerieBPeriod = (home, away, period) => {
    const key = home + '|' + away;
    const result = scores[period][key];
    if (!result || calls[period][key]) throw new Error('Unexpected ' + period + ' for ' + key);
    calls[period][key] = result;
    return [...result];
  };
  return { play, check: () => expect(calls).toEqual(scores) };
}

function cupReplay() {
  const { regulation, extra, penalties, firstHosts } = cup;
  const reader = replay({ regulation, extra, penalties });
  const result = legaCup2017(clubs, seed, reader.play, { lots: {}, firstHosts, awarded: true });
  reader.check();
  expect(result).not.toBeNull();
  return result!;
}

it('checks 30 cup group fixtures and all ten standings before deciding the 37 knockout entrants', () => {
  const result = cupReplay();
  expect(result.groups).toHaveLength(10);
  expect(result.direct).toHaveLength(27);
  expect([...result.direct].sort()).toEqual(cup.direct);
  const pools = result.groups.map(g => g.table.map(byClub));
  expect(pools).toEqual(Object.values(cup.groups));
  expect([...result.direct, ...pools.flat().map(name)].sort()).toEqual([...clubs].sort());
  expect(pools.map(g => g[0].club)).toEqual([
    'Monza', 'Triestina', 'Ravenna', 'Pontedera', 'Prato', 'Viterbese Castrense', 'Teramo', 'Bisceglie', 'Reggina', 'Catania',
  ]);
  expect(result.groups[3].results).toMatchObject({ 'Pontedera|Modena': [4, 0], 'Modena|Pistoiese': [1, 1] });
  expect(result.groups[9].results).toEqual({
    'Catania|Sicula Leonzio': [3, 2], 'Akragas|Sicula Leonzio': [1, 3], 'Catania|Akragas': [6, 0],
  });
  const groupKeys = result.groups.flatMap(g => Object.keys(g.results));
  expect(groupKeys).toHaveLength(30);
  expect([...groupKeys, ...Object.values(cup.knockout).flat()].sort()).toEqual(Object.keys(cup.regulation).sort());
  const entrants = [...result.direct, ...pools.map(g => g[0].club)];
  const early = result.rounds[0].ties.flatMap(t => [t.games[0].home, t.games[0].away]);
  expect([...result.byes, ...early].sort()).toEqual(entrants.sort());
});

it('replays all 39 knockout cup games including an awarded match, 11 extra periods and seven shootouts', () => {
  const { rounds, winner, runnerUp } = cupReplay();
  expect(rounds.map(r => r.ties.length)).toEqual([5, 16, 8, 4, 2, 1]);
  expect(rounds.map(r => r.ties.flatMap(t => t.games.map(match)).sort()))
    .toEqual(Object.values(cup.knockout).map(r => [...r].sort()));
  const ties = rounds.flatMap(r => r.ties);
  const games = ties.flatMap(t => t.games);
  expect(games).toHaveLength(39);
  expect(games.filter(g => g.extra).map(match).sort()).toEqual(Object.keys(cup.extra).sort());
  expect(games.filter(g => g.penalties).map(match).sort()).toEqual(Object.keys(cup.penalties).sort());
  expect(Object.keys(cup.extra)).toHaveLength(11);
  expect(Object.keys(cup.penalties)).toHaveLength(7);
  expect(goals(cup.regulation) + goals(cup.extra)).toBe(171);
  expect(ties.filter(t => t.awarded).flatMap(t => t.games.map(match))).toEqual(cup.awarded);
  expect(cup.awarded).toEqual(['Padova|Vicenza']);
  expect(cup.regulation['Padova|Vicenza']).toEqual([3, 0]);
  expect(games.find(g => match(g) === 'Casertana|Sambenedettese')).toMatchObject({ goals: [1, 1], extra: [2, 0] });
  expect(games.find(g => match(g) === 'Pontedera|Alessandria')).toMatchObject({
    goals: [0, 0], extra: [0, 0], penalties: [0, 3],
  });
  expect(rounds[4].ties.map(t => t.winner)).toEqual(['Alessandria', 'Viterbese Castrense']);
  expect(Object.keys(cup.clubReports).sort()).toEqual(['Pontedera|Modena', ...cup.knockout.semifinal].sort());
  expect(Object.keys(cup.dates).sort()).toEqual(Object.keys(cup.regulation).sort());
  const final = rounds[5].ties[0].games;
  expect(final.map(match)).toEqual(Object.keys(cup.finalReports));
  expect(final.map(g => [cup.dates[match(g)], g.goals])).toEqual([['2018-04-11', [0, 1]], ['2018-04-25', [3, 1]]]);
  expect([winner, runnerUp]).toEqual([cup.winner, cup.runnerUp]);
  expect([winner, runnerUp]).toEqual(['Alessandria', 'Viterbese Castrense']);
});

function promotion() {
  const reader = replay({ regulation: archive.playoffs, extra: archive.extra, penalties: archive.penalties });
  const result = legaPromotion2017(tables, seed, reader.play, cupReplay(), undefined, draw);
  reader.check();
  expect(result).not.toBeNull();
  return result!;
}

it('passes the cup result into the actual 28-club draw and reseeds the two group rounds', () => {
  const result = promotion();
  expect(result.seeds).toHaveLength(28);
  expect(new Set(result.seeds).size).toBe(28);
  expect(result.firstFields).toEqual(archive.firstFields);
  expect(result.cupSource).toBe('winner');
  expect(result.cupBerth).toBe('Alessandria');
  expect(tables[0][5].club).toBe(result.cupBerth);
  expect(tables[0].slice(8, 11).map(name)).toEqual(['Giana Erminio', 'Pistoiese', 'Pontedera']);
  expect(result.byes).toEqual(['Siena', 'Südtirol', 'Catania', 'Pisa', 'Sambenedettese', 'Trapani', 'Alessandria']);
  expect(result.ties[0].games.map(match)).toEqual(['Viterbese Castrense|Pontedera']);
  expect(result.ties.slice(0, 15).map(t => t.winner)).toEqual([
    'Viterbese Castrense', 'Carrarese', 'Piacenza', 'AlbinoLeffe', 'Feralpisalò', 'Bassano',
    'Cosenza', 'Virtus Francavilla', 'Casertana', 'Piacenza', 'Viterbese Castrense', 'Reggiana',
    'Feralpisalò', 'Juve Stabia', 'Cosenza',
  ]);
  expect(result.ties.slice(0, 15).filter(t => t.decision === 'seed').map(t => t.winner)).toEqual(['AlbinoLeffe', 'Cosenza']);
});

it('reproduces the national pairings, weighted Reggiana comparison and the pre-drawn semifinal paths', () => {
  const result = promotion();
  expect(result.nationalSeeds).toEqual(archive.nationalSeeds);
  expect(result.nationalEdges[0]).toEqual({
    clubs: ['Reggiana', 'Juve Stabia'], values: [53 * 36 / 34, 55], reason: 'points',
  });
  const national = result.ties.slice(15, 24);
  expect(national.map(t => t.winner)).toEqual([
    'Viterbese Castrense', 'Feralpisalò', 'Cosenza', 'Reggiana', 'Sambenedettese',
    'Siena', 'Südtirol', 'Catania', 'Cosenza',
  ]);
  expect(national.map(t => t.games[0]).flatMap(g => [g.home, g.away])).toEqual([...draw.national1, ...draw.national2]);
  expect(national.every(t => t.games[0].home === t.games[1].away && t.games[0].away === t.games[1].home)).toBe(true);
  expect(national.filter(t => t.decision === 'seed').map(t => t.winner)).toEqual(['Reggiana', 'Siena']);
  expect(national[3].games.map(g => g.goals)).toEqual([[0, 0], [1, 1]]);
  expect(national[3].edge).toEqual(result.nationalEdges[0]);
  expect(result.finalEight).toEqual(draw.national2);
  expect(result.semifinals).toEqual([0, 2, 1, 3]);
  expect(result.ties.slice(24, 26).map(t => t.games.map(match))).toEqual([
    ['Siena|Catania', 'Catania|Siena'], ['Südtirol|Cosenza', 'Cosenza|Südtirol'],
  ]);
});

it('replays 38 promotion games with a single shootout and a neutral final in Pescara', () => {
  const { ties, winner } = promotion();
  const games = ties.flatMap(t => t.games);
  expect(ties).toHaveLength(27);
  expect(games).toHaveLength(38);
  expect(games.map(match).sort()).toEqual(Object.keys(archive.playoffs).sort());
  expect(ties.filter(t => t.neutral).flatMap(t => t.games.map(match))).toEqual(['Siena|Cosenza']);
  expect(games.filter(g => g.extra || g.penalties)).toEqual([
    { home: 'Catania', away: 'Siena', goals: [2, 1], extra: [0, 0], penalties: [3, 4] },
  ]);
  expect(ties[24]).toMatchObject({ decision: 'penalties', winner: 'Siena' });
  expect(archive.neutralVenue).toBe('Pescara');
  expect(ties[26].games[0].goals).toEqual([1, 3]);
  expect([...tables.map(t => t[0].club), winner]).toEqual(archive.promoted);
  expect(archive.promoted).toEqual(['Livorno', 'Padova', 'Lecce', 'Cosenza']);
  const dates = games.map(g => postseasonDates[match(g)]);
  for (const [day, count] of Object.entries({
    '2018-05-11': 9, '2018-05-15': 6, '2018-05-20': 5, '2018-05-23': 5, '2018-05-30': 4,
    '2018-06-03': 4, '2018-06-06': 2, '2018-06-10': 2, '2018-06-16': 1,
  })) expect(dates.filter(d => d === day)).toHaveLength(count);
  expect(Object.keys(archive.clubReports)).toHaveLength(11);
  for (const [key, report] of Object.entries(archive.clubReports)) {
    expect(report).toContain(postseasonDates[key].replace(/-/g, '/'));
    expect(archive.playoffs[key]).toBeDefined();
    expect(key.split('|')).toContain(report.includes('ilcosenza.it') ? 'Cosenza' : 'Virtus Francavilla');
  }
});

it('checks the three survival ties and two direct drops after the Group B amendment', () => {
  const results = groups.map((g, i) => {
    const reader = replay({ regulation: g.playouts, extra: {}, penalties: {} });
    const result = legaSurvival2017(tables[i], reader.play);
    reader.check();
    expect(result).not.toBeNull();
    return result!;
  });
  expect(results.map(r => r.direct)).toEqual([['Prato'], [], ['Akragas']]);
  expect(results.map(r => r.gaps)).toEqual([[13, 2], [3], [38, 3]]);
  const ties = results.flatMap(r => r.ties);
  expect(ties.map(t => t.winner)).toEqual(['Cuneo', 'Vicenza', 'Paganese']);
  for (const [i, t] of ties.entries()) {
    expect(t.games.map(match)).toEqual(Object.keys(groups[i].playouts));
    expect(t.games.map(g => postseasonDates[match(g)])).toEqual(['2018-05-19', '2018-05-26']);
    expect(t.games.map(g => g.home)).toEqual([tables[i][17].club, tables[i][16].club]);
  }
  expect(results.flatMap(r => r.out)).toEqual(archive.relegated);
  expect(archive.relegated).toEqual(['Gavorrano', 'Prato', 'Santarcangelo', 'Fondi', 'Akragas']);
  expect(archive.relegated).not.toContain('Modena');
});

it('separates the unreconciled headline from totals rebuilt across all league and postseason games', () => {
  const raw = archive.rawSummaries;
  expect([raw.itMatches, raw.itGoals]).toEqual([994, 2259]);
  const postseason = { ...archive.playoffs, ...groups[0].playouts, ...groups[1].playouts, ...groups[2].playouts };
  expect(Object.keys(postseason).sort()).toEqual(Object.keys(postseasonDates).sort());
  expect([goals(league), goals(postseason) + goals(archive.extra)]).toEqual([2234, 120]);
  expect(Object.keys(league).length + Object.keys(postseason).length).toBe(raw.enMatchesWithPostseason);
  expect(goals(league) + goals(postseason) + goals(archive.extra)).toBe(raw.enGoalsWithPostseason);
  expect([raw.enMatchesWithPostseason, raw.enGoalsWithPostseason]).toEqual([1034, 2354]);
});

type Letter = Group['group'];
type Source = { url: string; sha256: string };
type Standing = [position: number, points: number, deduction: number];
interface LeagueNotices {
  div: Record<string, Source & { title: string }>;
  cfa: Record<string, Source & { page: string }>;
  fixtures: Record<Letter, { day: number; draw: number[]; pairs: string[] }[]>;
  matchdayScores: Record<string, Scores>;
  headToHead216: Record<string, [Score, Score]>;
  miniTable216: Points;
  modena: { day: number; key: string; draw: number; listedBy75: boolean; notice?: number; score?: Score }[];
  published: Record<number, [Letter, number, string, number, number][]>;
  reconstructed: [Letter, string, number, number, Standing, Standing, Standing][];
}

// Independent transcriptions of the draws and published results. Keep the
// dated calculations separate from the rows actually printed by the league.
const notices: LeagueNotices = JSON.parse(readFileSync(path + '2017-notices.json', 'utf8'));

it('links each cited league bulletin and appeal to its archived PDF and content checksum', () => {
  const { div, cfa, fixtures, published, modena, matchdayScores } = notices;
  const cited = new Set([
    ...Object.values(fixtures).flatMap(rounds => rounds.flatMap(r => r.draw)),
    ...Object.keys(matchdayScores).map(Number), ...Object.keys(published).map(Number),
    ...modena.flatMap(m => m.notice ? [m.draw, m.notice] : [m.draw]),
  ]);
  expect(cited.size).toBe(21);
  expect(Object.keys(div).map(Number)).toEqual([...cited].sort((a, b) => a - b));
  for (const [id, pdf] of Object.entries(div)) {
    expect(pdf.title).toContain(id + '/DIV');
    expect(pdf.url.startsWith('https://web.archive.org/web/')).toBe(true);
    expect(pdf.url.endsWith('/com/1718-' + id + 'DIV.pdf')).toBe(true);
  }
  expect(Object.keys(cfa)).toEqual(['110', '113', '114', '115', '119']);
  for (const a of archive.additionalAppeals) expect(cfa[a.case.split('/')[0]].page).toBe(a.source);
  expect(cfa[119].page).toBe(archive.rulings.find(r => r.date === '2018-05-11')?.judgment);
  for (const pdf of Object.values(cfa)) expect(pdf.url).toMatch(/^https:\/\/files\.figc\.it\/.+\.pdf$/);
  const hashes = [...Object.values(div), ...Object.values(cfa)].map(pdf => pdf.sha256);
  expect(new Set(hashes).size).toBe(26);
  for (const hash of hashes) expect(hash).toMatch(/^[a-f0-9]{64}$/);
});

it('matches all 990 home and away fixtures by round against the six official draws', () => {
  const counts: Points = {};
  let total = 0;
  for (const [i, { group }] of groups.entries()) {
    const draws = notices.fixtures[group];
    expect(draws).toHaveLength(38);
    for (const [j, { day, draw, pairs }] of draws.entries()) {
      expect(day).toBe(j + 1);
      expect(completed[i].rounds[j].map(m => m.key).sort(), group + day).toEqual(pairs);
      total += pairs.length;
      for (const id of draw) counts[id] = (counts[id] ?? 0) + pairs.length;
      // The revised group B schedule overlaps two regular bulletins.
      expect(draw.includes(75)).toBe(group === 'B' && day >= 13 && day <= 19);
      const principal = day <= 3 ? 1 : day <= 6 ? 16 : day <= 16 ? 40 : day <= 27 ? 90 : 139;
      expect(draw.filter(id => id !== 75)).toEqual([principal]);
    }
  }
  expect(total).toBe(990);
  expect(counts).toEqual({ 1: 78, 16: 78, 40: 261, 75: 56, 90: 286, 139: 287 });
});

it('corroborates 268 distinct scores without counting three head-to-head overlaps twice', () => {
  const checked = new Set<string>();
  const counts: Points = {};
  for (const [id, results] of Object.entries(notices.matchdayScores)) {
    counts[id] = Object.keys(results).length;
    for (const [key, score] of Object.entries(results)) {
      expect(league[key], id + '/DIV ' + key).toEqual(score);
      checked.add(key);
    }
  }
  expect(counts).toEqual({ 23: 25, 45: 24, 85: 26, 92: 26, 105: 26, 112: 25,
    155: 16, 169: 24, 173: 9, 179: 26, 185: 6, 207: 26 });
  expect(checked.size).toBe(259);
  const ties = Object.entries(notices.headToHead216);
  expect(ties).toHaveLength(6);
  for (const [pair, [first, [a, b]]] of ties) {
    // 216/DIV prints both results from the first named club's perspective.
    const reverse = pair.split('|').reverse().join('|');
    expect(league[pair], pair).toEqual(first);
    expect(league[reverse], reverse).toEqual([b, a]);
    checked.add(pair);
    checked.add(reverse);
  }
  expect(checked.size).toBe(268);
  expect(completed.map(c => c.rounds.flat().filter(m => checked.has(m.key)).length)).toEqual([100, 78, 90]);
  expect(Object.keys(league).filter(key => !checked.has(key))).toHaveLength(722);
  expect(checked.has('Catania|Virtus Francavilla')).toBe(false);
  expect(checked.has('Fermana|Sambenedettese')).toBe(false);

  // 216/DIV also gives totals for a three-way tie, without six individual scores.
  const mini = Object.keys(notices.miniTable216);
  const rows = primaSeason(mini, (home, away) => league[home + '|' + away]).table;
  expect(Object.fromEntries(rows.map(r => [r.club, r.pts]))).toEqual(notices.miniTable216);
});

it('keeps the ten annulments out of the round 12 table and the revised group B calendar', () => {
  const { modena } = notices;
  expect(modena.filter(m => m.listedBy75).map(m => m.day)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 11, 12]);
  // Fano was scheduled but absent from 75/DIV's list of annulled games.
  expect(modena.filter(m => !m.listedBy75).map(m => m.day)).toEqual([10, 13, 14, 15, 16]);
  expect(modena.find(m => m.day === 10)?.key).toBe('Fano|Modena');
  expect(modena.filter(m => m.score).map(m => [m.notice, m.key, m.score])).toEqual([
    [23, 'Reggiana|Modena', [1, 0]], [45, 'Modena|Mestre', [0, 3]], [74, 'Santarcangelo|Modena', [3, 0]],
  ]);
  const { rounds } = completed[1];
  for (const { day, key, draw } of modena) {
    expect(draw).toBe(day <= 3 ? 1 : day <= 6 ? 16 : 40);
    const sides = key.split('|');
    expect(sides).toContain('Modena');
    expect(league[key]).toBeUndefined();
    expect(league[sides.reverse().join('|')]).toBeUndefined();
    expect(rounds[day - 1].flatMap(m => m.key.split('|'))).not.toContain(sides.find(c => c !== 'Modena'));
  }
  const interim = groups[1].clubs.map(club => {
    let points = 0, gd = 0;
    for (const { key, score: [h, a] } of rounds.slice(0, 12).flat()) {
      const [home, away] = key.split('|');
      if (club !== home && club !== away) continue;
      const diff = home === club ? h - a : a - h;
      gd += diff;
      points += diff > 0 ? 3 : diff === 0 ? 1 : 0;
    }
    return { club, points, gd };
  }).sort((a, b) => b.points - a.points || b.gd - a.gd);
  expect(interim.map((r, i) => ['B', i + 1, r.club, r.points, 0])).toEqual(notices.published[75]);
});

// Apply each appeal to its original sanction before adding the remaining
// decisions. A later refund must never leak into an earlier table.
function standingsAt(date: string) {
  const changes: Points = {};
  for (const ruling of archive.rulings) {
    if (ruling.date > date) continue;
    const effective = { ...ruling.changes };
    for (const appeal of archive.additionalAppeals) {
      if (appeal.original !== ruling.date || appeal.date > date) continue;
      for (const [club, deduction] of Object.entries(appeal.revisedDeductions)) effective[club] = -deduction;
    }
    for (const [club, delta] of Object.entries(effective)) changes[club] = (changes[club] ?? 0) + delta;
  }
  return completed.map(({ ledger }) => legaTable2015(
    ledger.table.map(row => ({ ...row, pts: row.pts + (changes[row.club] ?? 0) })), ledger.results, seed));
}

function checkPublished(id: 216 | 253, ranked: typeof tables) {
  const rows = notices.published[id];
  expect(rows).toHaveLength(id === 216 ? 41 : 26);
  expect(new Set(rows.map(([, , club]) => club)).size).toBe(rows.length);
  for (const [group, place, club, points, deduction] of rows) {
    const row = ranked[groups.findIndex(g => g.group === group)][place - 1];
    expect([row.club, row.pts, row.w * 3 + row.d - row.pts], id + '/DIV ' + club).toEqual([club, points, deduction]);
  }
}

it('rebuilds the 7, 9 and 11 May standings and the switch from Teramo to Santarcangelo', () => {
  const dated = ['2018-05-07', '2018-05-09', '2018-05-11'].map(standingsAt);
  checkPublished(216, dated[0]);
  expect(notices.reconstructed.map(r => r[1]).sort()).toEqual(groups.flatMap(g => g.clubs).sort());
  for (const [group, club, earned, gd, ...expected] of notices.reconstructed) {
    const i = groups.findIndex(g => g.group === group);
    const original = completed[i].ledger.table.find(row => row.club === club)!;
    expect([original.pts, original.gf - original.ga], club).toEqual([earned, gd]);
    const history = dated.map(list => {
      const at = list[i].findIndex(r => r.club === club);
      const { pts } = list[i][at];
      return [at + 1, pts, earned - pts];
    });
    expect(history, club).toEqual(expected);
  }
  expect(dated.map(t => t[1].slice(16).map(name))).toEqual([
    ['Teramo', 'Vicenza'], ['Teramo', 'Vicenza'], ['Santarcangelo', 'Vicenza'],
  ]);
  expect(dated[2]).toEqual(tables);
  expect(Object.keys(groups[1].playouts)).toEqual(['Vicenza|Santarcangelo', 'Santarcangelo|Vicenza']);
});

it('reconciles the 26 places published after survival without rewriting regular season points', () => {
  const placed = tables.map((table, i) => {
    const reader = replay({ regulation: groups[i].playouts, extra: {}, penalties: {} });
    const { out } = legaSurvival2017(table, reader.play)!;
    reader.check();
    return [...table.filter(r => !out.includes(r.club)), ...table.filter(r => out.includes(r.club))];
  });
  checkPublished(253, placed);
  expect(placed[1].slice(15).map(r => [r.club, r.pts])).toEqual([
    ['Teramo', 35], ['Vicenza', 32], ['Santarcangelo', 35],
  ]);
});
