// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { SerieBGame, SerieBPeriod } from '@/lib/clubManagerItalianPlayoffs';
import { completeLeagueFinish } from '@/lib/clubManagerLeagueFinish';
import { juventusReserve, lega2018Arrivals, lega2018Groups } from '@/lib/clubManagerLegaClubs';
import { legaCup2018 } from '@/lib/clubManagerLegaCup2018';
import { legaTable2015 } from '@/lib/clubManagerLegaPro';
import { legaPromotion2018, legaSurvival2018 } from '@/lib/clubManagerLegaPro2018';
import { primaSeason } from '@/lib/clubManagerPrimaDivisione';

type Score = [number, number];
type Scores = Record<string, Score>;
type Points = Record<string, number>;
type Source = { url: string; pdf?: string; sha256: string };
type Ledger = Record<Parameters<SerieBPeriod>[2], Scores>;
type Dates = Record<string, string>;
type Row = { club: string; points: number; record: number[] };
type Group = { group: 'A' | 'B' | 'C'; official: (Row & { deduction: number })[]; rounds: string[] };
type Previous = { openingGroups: string[][]; promoted: string[]; relegated: string[]; excluded: string[] };
interface Archive extends Omit<Previous, 'excluded'> {
  rawNames: string[][];
  registration2018: {
    nonRegistrations: string[]; retiredId: string; renamed: Record<string, string>;
    fromB: string[]; fromD: string[]; additional: string[]; reserve: string[];
  };
  sources: {
    league: Record<string, Source>; federation: Record<string, Source>; additional: Record<string, string[]>;
    matches: Source[]; pisa: Source; rollOfHonour: Source; cupWinners: Source;
  };
  groups: Group[];
  excluded: Record<string, string>;
  penalties: {
    rulings: Record<string, Partial<Source> & { date: string; url: string }>;
    changes: Record<string, Points>; february19: Points;
  };
  corrections: Record<string, { group: string; round: number; grid: Score; calendar: Score; sources: string[] }>;
  cup: Ledger & {
    groups: Record<string, { order: string[]; table: Row[] }>; direct: string[]; awarded: string[];
    order: Record<'preliminary' | 'r32' | 'r16' | 'quarters' | 'semis' | 'final', string[]>;
    dates: Dates;
  };
  postseason: Ledger & {
    dates: Dates; seeds: string[][]; draw: number[];
    games: Record<'r1' | 'r2' | 'national1' | 'national2' | 'finals' | 'playout' | 'cross', string[]>;
  };
}
type Notices = {
  sources: Record<string, Source>; schedules: Record<string, string[]>; results: Record<string, string[]>;
};
const read = (id: string) => JSON.parse(readFileSync('scripts/qa/fixtures/italy2010/lega-pro-' + id + '.json', 'utf8'));
const previous: Previous = read('2017');
const archive: Archive = read('2018');
const notices: Notices = read('2018-notices');
const { groups, openingGroups, sources, penalties, cup, postseason } = archive;
const clubs = openingGroups.flat();
const seed = 2018;
const name = (r: { club: string }) => r.club;
const keyOf = ({ home, away }: SerieBGame) => home + '|' + away;
const reverse = (key: string) => key.split('|').reverse().join('|');
const goals = (results: Scores) => Object.values(results).reduce((sum, [h, a]) => sum + h + a, 0);
const sum = (points: Points) => Object.values(points).reduce((s, n) => s + n, 0);
const sorted = (items: string[]) => [...items].sort();
const excluded = (club: string) => Object.prototype.hasOwnProperty.call(archive.excluded, club);

it('joins all 59 entries in 101/L to the opening draw and 43 continuing registrations', () => {
  const r = archive.registration2018;
  expect(openingGroups.map(g => g.length)).toEqual([20, 20, 19]);
  expect(new Set(clubs).size).toBe(59);
  const spellings: Record<string, string> = {
    Fano: 'A. J. FANO', 'Feralpisalò': "FERALPISALO'", 'Südtirol': 'SUDTIROL', Vicenza: 'L.R. VICENZA',
    Siena: 'ROBUR SIENA', 'Virtus Verona': 'VIRTUSVECOMP VERONA',
  };
  expect(lega2018Groups.map(g => g.map(c => spellings[c] ?? c.toUpperCase()))).toEqual(archive.rawNames);
  expect(lega2018Groups).toEqual(openingGroups);
  expect(sources.league['101L'].sha256).toBe('ddb301255c64f3f43c229e05b60ba2b24b65bd406d315ba149a533d2292b3395');
  expect(r.nonRegistrations).toEqual(['Fidelis Andria', 'Mestre', 'Reggiana']);
  expect(r.retiredId).toBe('Vicenza');
  expect(r.renamed).toEqual({ Bassano: 'Vicenza' });
  expect(previous.openingGroups[1]).toEqual(expect.arrayContaining(['Vicenza', 'Bassano']));
  // The 2018 archive's Vicenza label belongs to Bassano. Retire the
  // previous Vicenza registration before applying this archive-only alias.
  const exits = [...previous.promoted, ...previous.relegated, ...previous.excluded, ...r.nonRegistrations, r.retiredId];
  const retained = previous.openingGroups.flat().filter(c => !exits.includes(c));
  expect(retained).toHaveLength(43);
  expect(retained).toContain('Bassano');
  expect(retained).not.toContain('Vicenza');
  expect(r.fromB).toEqual(['Virtus Entella', 'Pro Vercelli', 'Novara', 'Ternana']);
  expect(r.fromD).toEqual(['Gozzano', 'Pro Patria', 'Virtus Verona', 'Rimini', 'Albissola',
    'Vis Pesaro', 'Rieti', 'Potenza', 'Vibonese']);
  expect(r.additional).toEqual(['Cavese', 'Imolese']);
  expect(r.reserve).toEqual(['Juventus U23']);
  expect(juventusReserve).toBe(r.reserve[0]);
  const incoming = [...r.fromB, ...r.fromD, ...r.additional, ...r.reserve];
  expect(sorted([...retained.map(c => r.renamed[c] ?? c), ...incoming])).toEqual(sorted(clubs));
  expect(clubs).not.toContain('Juventus');
  // Arezzo was in the archive, but outside the previous career intake.
  // Three D champions already have keys in the 2010 career.
  expect(retained).toContain('Arezzo');
  expect(sorted(lega2018Arrivals)).toEqual(sorted(['Arezzo', ...r.additional,
    ...r.fromD.filter(c => !['Pro Patria', 'Rimini', 'Vibonese'].includes(c))]));
  expect(openingGroups[1]).toEqual(expect.arrayContaining(['Giana Erminio', 'Monza']));
  expect(openingGroups[2]).toContain('Viterbese Castrense');
});

// A void is a scheduled game with no result in the league ledger.
// Keep it available for schedule comparisons without creating a 0-0 draw.
function parseRound(group: string, raw: string, index: number) {
  return raw.split(', ').map(s => {
    const m = /^([^|]+)\|([^|]+) (void|\d+-\d+)$/.exec(s);
    if (!m) throw new Error('Malformed match in ' + group + (index + 1) + ' ' + s);
    const [, home, away, text] = m;
    const score = text === 'void' ? null : text.split('-').map(Number) as Score;
    return { key: home + '|' + away, group, day: index + 1, home, away, score };
  });
}
const schedule = groups.map(g => g.rounds.map((day, i) => parseRound(g.group, day, i)));
const scheduled = schedule.flat(2);
const league = new Map(scheduled.map(g => [g.key, g]));
const reference = (line: string) => {
  const [group, day, home, away, value, status] = line.split('|');
  const key = home + '|' + away;
  const game = league.get(key);
  if (!game || game.group !== group || game.day !== Number(day)) throw new Error('Unknown published fixture ' + line);
  return { key, game, value, status };
};

it('checks the 38 matchdays and both venues for every pairing, including both byes per group C club', () => {
  expect(groups.map(g => g.group)).toEqual(['A', 'B', 'C']);
  expect(scheduled).toHaveLength(1102);
  expect(league.size).toBe(1102);
  for (const [i, rounds] of schedule.entries()) {
    const field = openingGroups[i];
    expect(rounds).toHaveLength(38);
    expect(rounds.flat()).toHaveLength(field.length * (field.length - 1));
    const idle = rounds.map(round => {
      const sides = round.flatMap(g => [g.home, g.away]);
      expect(round).toHaveLength(Math.floor(field.length / 2));
      expect(new Set(sides).size).toBe(sides.length);
      expect(sides.every(c => field.includes(c))).toBe(true);
      return field.filter(c => !sides.includes(c));
    });
    expect(sorted(idle.slice(0, 19).flat())).toEqual(i === 2 ? sorted(field) : []);
    expect(idle.slice(19)).toEqual(idle.slice(0, 19));
    for (const [n, day] of rounds.slice(0, 19).entries()) {
      expect(sorted(day.map(g => reverse(g.key)))).toEqual(sorted(rounds[n + 19].map(g => g.key)));
    }
  }
});

it('matches 982 explicit official schedule records and infers only the 120 opposite legs', () => {
  const cited = new Set([...Object.keys(notices.schedules), ...Object.keys(notices.results)]);
  expect(cited.size).toBe(43);
  expect(sorted([...cited])).toEqual(Object.keys(notices.sources).sort());
  for (const [id, file] of Object.entries(notices.sources)) {
    expect(file.url.startsWith('https://web.archive.org/web/')).toBe(true);
    expect(file.url.endsWith('/1819-' + id + 'DIV.pdf')).toBe(true);
    expect(file.sha256).toMatch(/^[a-f0-9]{64}$/);
  }
  for (const [id, file] of Object.entries(sources.league)) {
    expect(file.url.endsWith('/1819-' + id + '.pdf')).toBe(true);
    expect(file.sha256).toMatch(/^[a-f0-9]{64}$/);
  }
  for (const file of Object.values(sources.federation)) {
    expect(file.pdf).toMatch(/^https:\/\/files\.figc\.it\//);
    expect(file.sha256).toMatch(/^[a-f0-9]{64}$/);
  }
  const direct = Object.values(notices.schedules).flat().map(reference);
  const keys = new Set(direct.map(r => r.key));
  expect(direct).toHaveLength(982);
  expect(keys.size).toBe(982);
  expect(['schedule', 'amendment', 'result'].map(method => direct.filter(r => r.value === method).length))
    .toEqual([812, 30, 140]);
  const implied = scheduled.filter(g => !keys.has(g.key));
  expect(implied).toHaveLength(120);
  expect(implied.every(g => keys.has(reverse(g.key)))).toBe(true);
  expect(schedule.map(days => days.flat().filter(g => keys.has(g.key)).length)).toEqual([340, 337, 305]);
  expect(schedule.map(days => days.flat().filter(g => !keys.has(g.key)).length)).toEqual([40, 43, 37]);
});

const reported = Object.entries(notices.results).flatMap(([notice, rows]) => rows.map(line => ({ notice, ...reference(line) })));
it('distinguishes 794 reported finals from 12 voids and a match suspended before the 1-1 finish', () => {
  expect(Object.keys(notices.results)).toHaveLength(35);
  expect(reported).toHaveLength(807);
  expect(new Set(reported.map(r => r.key)).size).toBe(807);
  const shown = reported.filter(r => r.status === 'shown');
  expect(groups.map(g => shown.filter(r => r.game.group === g.group).length)).toEqual([258, 274, 262]);
  expect(shown.filter(r => r.game.score?.join('-') !== r.value)).toEqual([]);
  const voided = reported.filter(r => r.status === 'void');
  expect(voided).toHaveLength(12);
  expect(voided.every(r => r.game.score === null && r.game.day <= 19 && r.key.split('|').includes('Pro Piacenza'))).toBe(true);
  expect(reported.filter(r => r.status === 'suspended')).toMatchObject([
    { notice: '143', key: 'Rimini|Ternana', value: '0-0', game: { day: 20, score: [1, 1] } },
  ]);
  expect(sources.additional['Rimini|Ternana'].length).toBeGreaterThan(0);
  expect(league.get('Cuneo|Virtus Entella')).toMatchObject({ day: 4, score: [2, 0] });
  expect(league.get('Olbia|Siena')).toMatchObject({ day: 15, score: [0, 0] });
});

it('checks all five corrected grid scores against the calendar and the independent reports', () => {
  const cases: [string, string, number, Score, Score, string][] = [
    ['Olbia|Pro Patria', 'A', 2, [1, 1], [2, 1], '23'],
    ['Lucchese|Siena', 'A', 12, [1, 0], [2, 3], '97'],
    ['AlbinoLeffe|Renate', 'B', 12, [1, 1], [2, 0], '97'],
    ['Fano|Rimini', 'B', 14, [0, 0], [1, 0], ''],
    ['Südtirol|Pordenone', 'B', 14, [0, 0], [1, 1], '116'],
  ];
  expect(Object.keys(archive.corrections).sort()).toEqual(cases.map(c => c[0]).sort());
  for (const [key, group, round, grid, calendar, notice] of cases) {
    const correction = archive.corrections[key];
    expect(correction).toMatchObject({ group, round, grid, calendar });
    expect(league.get(key)).toMatchObject({ group, day: round, score: calendar });
    expect(correction.sources.length).toBeGreaterThanOrEqual(2);
    if (notice) {
      expect(correction.sources).toContain(notices.sources[notice].url);
      expect(reported.find(r => r.key === key)).toMatchObject({ notice, status: 'shown', value: calendar.join('-') });
    } else {
      // No numeric DIV result recovered here. Rimini and Fano both published the score.
      expect(reported.some(r => r.key === key)).toBe(false);
      expect(correction.sources.some(url => url.includes('news.riminifc.it') && url.endsWith('/2018/12/01/fano-rimini/'))).toBe(true);
      expect(correction.sources.some(url => url.includes('almajuventusfano1906.com'))).toBe(true);
    }
  }
});

// The signed decisions are deltas. Refunds reduce prior penalties without
// changing any game record, including forfeits and the two excluded clubs.
function deductions(date: string) {
  const net: Points = {};
  for (const [id, changes] of Object.entries(penalties.changes)) {
    if (penalties.rulings[id].date > date) continue;
    for (const [club, n] of Object.entries(changes)) net[club] = (net[club] ?? 0) + n;
  }
  return net;
}
const finalDeductions = deductions('2019-05-07');
it('reconciles 193/DIV on 19 February and 118 penalty points after the May appeals', () => {
  const { changes, rulings, february19 } = penalties;
  expect(Object.keys(changes)).toHaveLength(15);
  expect(Object.keys(rulings).filter(id => !changes[id]).sort()).toEqual(['C93', 'D187', 'D191', 'T49']);
  for (const [id, ruling] of Object.entries(rulings)) {
    expect(ruling.date).toMatch(/^201[89]-\d\d-\d\d$/);
    if (id.startsWith('D')) expect(ruling.url.endsWith('/1819-' + id.slice(1) + 'DIV.pdf')).toBe(true);
    else expect(ruling.url).toContain('www.figc.it/');
  }
  expect(changes.C60).toEqual({ Lucchese: -3, Matera: -3, Triestina: -1 });
  expect(deductions('2018-12-14').Triestina).toBe(0);
  expect(deductions('2019-01-31').Triestina).toBe(1);
  expect(changes.T42.Matera).toBe(14 + 12);
  // The later conditional Matera penalties did not apply to this season.
  expect(changes.T45.Matera).toBeUndefined();
  expect(changes.T49).toBeUndefined();
  const mid = Object.fromEntries(Object.entries(deductions('2019-02-19')).filter(([c]) => !excluded(c)));
  expect(sources.league['193DIV'].url).toContain('1819-193DIV.pdf');
  expect(mid).toEqual(february19);
  expect(mid).toEqual({ Cuneo: 15, Lucchese: 16, Arzachena: 1, Triestina: 1, 'Juve Stabia': 1,
    Trapani: 1, Monopoli: 2, Reggina: 2, Rende: 1, Siracusa: 1, Rieti: 2 });
  expect(sum(mid)).toBe(43);
  expect(changes.C85).toEqual({ Cuneo: -6, Reggina: -4 });
  expect(changes.C95).toEqual({ Lucchese: -2, Cuneo: -2, Siracusa: -1 });
  expect(finalDeductions).toEqual({ Arzachena: 1, Cuneo: 21, Lucchese: 23, 'Pro Piacenza': 16,
    Triestina: 1, 'Juve Stabia': 1, Trapani: 1, Reggina: 4, Monopoli: 2, Rende: 1,
    Rieti: 4, Siracusa: 6, Bisceglie: 3, Matera: 34 });
  expect(sum(finalDeductions)).toBe(118);
  expect(sum(finalDeductions) - finalDeductions.Matera - finalDeductions['Pro Piacenza']).toBe(68);
});

it('applies the different exclusion orders to Pro Piacenza and Matera without annulling cup results', () => {
  expect(archive.excluded).toEqual({ 'Pro Piacenza': 'D191', Matera: 'D187' });
  for (const [club, id] of Object.entries(archive.excluded)) {
    expect(penalties.rulings[id].date).toBe(club === 'Matera' ? '2019-02-14' : '2019-02-18');
    expect(penalties.rulings[id].sha256).toBe(sources.league[id.slice(1) + 'DIV'].sha256);
    expect(Object.keys(cup.regulation).filter(k => k.split('|').includes(club))).toHaveLength(2);
  }
  const involving = (club: string) => scheduled.filter(g => g.home === club || g.away === club);
  const pro = involving('Pro Piacenza');
  expect(pro).toHaveLength(38);
  expect(scheduled.filter(g => !g.score)).toEqual(pro.slice(0, 19));
  expect(pro.slice(19).map(g => g.home === 'Pro Piacenza' ? g.score : g.score?.slice().reverse()))
    .toEqual(Array.from({ length: 19 }, () => [0, 3]));
  expect(league.get('Cuneo|Pro Piacenza')).toMatchObject({ day: 27, score: [3, 0] });
  const matera = involving('Matera');
  expect(matera.filter(g => g.score)).toHaveLength(36);
  expect(matera.filter(g => g.day >= 22 && g.day <= 26).map(g => [g.key, g.score])).toEqual([
    ['Catania|Matera', [3, 0]], ['Matera|Vibonese', [1, 6]], ['Matera|Bisceglie', [0, 3]],
    ['Virtus Francavilla|Matera', [3, 0]], ['Matera|Cavese', [0, 3]],
  ]);
  expect(matera.filter(g => g.day > 26).every(g => g.score?.join('-') === (g.home === 'Matera' ? '0-3' : '3-0'))).toBe(true);
  expect(scheduled.filter(g => g.score)).toHaveLength(1083);
});

// Replay all complete pairs through the regular league engine. Group A
// additionally has one counted return against Pro Piacenza per opponent.
// No score is synthesized to fill the missing first leg of those pairs.
function rebuild(i: number) {
  const field = openingGroups[i];
  const results: Scores = {};
  for (const { key, score } of schedule[i].flat()) if (score) results[key] = score;
  const full = primaSeason(field.filter(c => c !== 'Pro Piacenza'), (h, a) => results[h + '|' + a]);
  const rows = full.table.map(row => ({ ...row }));
  if (i === 0) {
    const pro = { club: 'Pro Piacenza', pts: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 };
    for (const row of rows) {
      const home = results[row.club + '|' + pro.club];
      const away = results[pro.club + '|' + row.club];
      if (!!home === !!away) throw new Error('Expected one counted game for ' + row.club + ' against Pro Piacenza');
      const [gf, ga] = home ?? [away[1], away[0]];
      if (gf !== 3 || ga !== 0) throw new Error('Missing award for ' + row.club);
      row.w++; row.gf += gf; row.pts += 3;
      pro.l++; pro.ga += gf;
    }
    rows.push(pro);
  }
  const adjusted = rows.map(r => ({ ...r, pts: r.pts - (finalDeductions[r.club] ?? 0) }));
  const table = legaTable2015(adjusted.filter(r => !excluded(r.club)), results, seed);
  return { table, full, results, excludedRows: adjusted.filter(r => excluded(r.club)) };
}
const ledger = groups.map((_, i) => rebuild(i));
const tables = ledger.map(g => g.table);
type RecordFields = Pick<typeof tables[number][number], 'club' | 'pts' | 'w' | 'd' | 'l' | 'gf' | 'ga'>;
const asRecord = ({ club, pts, w, d, l, gf, ga }: RecordFields) =>
  ({ club, points: pts, record: [w, d, l, gf, ga] });

it.each(groups)('rebuilds every counted result and appeal-adjusted row in group $group', g => {
  const i = groups.indexOf(g);
  const { table, full, results, excludedRows } = ledger[i];
  expect(completeLeagueFinish(full, [19, 20, 19][i])).toBe(true);
  expect(table).toHaveLength([19, 20, 18][i]);
  expect(Object.keys(results)).toHaveLength([361, 380, 342][i]);
  expect(goals(results)).toBe([819, 764, 795][i]);
  const records = [...table, ...excludedRows];
  expect(records.reduce((n, r) => n + 3 * r.w + r.d, 0)).toBe([974, 995, 936][i]);
  expect(records.reduce((n, r) => n + (finalDeductions[r.club] ?? 0), 0)).toBe([61, 1, 56][i]);
  expect(records.map(r => ({ ...asRecord(r), deduction: 3 * r.w + r.d - r.pts }))).toEqual(g.official);
  expect(table.every(r => r.w + r.d + r.l === [37, 38, 36][i])).toBe(true);
  expect(table.filter((r, j) => j > 0 && r.pts === table[j - 1].pts)).toHaveLength([2, 7, 3][i]);
});

// Supply scores only when the competition requests the exact fixture and
// period. A wrong host, duplicate, skipped match or invented shootout fails.
function replay(ledger: Ledger, allowed: string[] = Object.keys(ledger.regulation)) {
  const periods = ['regulation', 'extra', 'penalties'] as const;
  const calls: Ledger = { regulation: {}, extra: {}, penalties: {} };
  const field = new Set(allowed);
  const play = (home: string, away: string, period: keyof Ledger, neutral?: boolean): Score => {
    const key = home + '|' + away;
    const score = ledger[period][key];
    if (neutral || !field.has(key) || !score || calls[period][key]) throw new Error('Unexpected ' + period + ' for ' + key);
    calls[period][key] = score;
    return [...score];
  };
  const check = () => {
    expect(Object.keys(calls.regulation).sort()).toEqual(sorted(allowed));
    for (const p of periods) {
      const expected = Object.fromEntries(Object.entries(ledger[p]).filter(([key]) => field.has(key)));
      expect(calls[p]).toEqual(expected);
    }
  };
  return { play, check };
}

function checkPeriods(games: SerieBGame[], ledger: Ledger) {
  for (const game of games) {
    const key = keyOf(game);
    expect([game.goals, game.extra, game.penalties], key)
      .toEqual([ledger.regulation[key], ledger.extra[key], ledger.penalties[key]]);
  }
}

function cupReplay() {
  // First hosts from the last 16 onwards, in bracket order. No winners
  // are supplied to the engine, including in the two-leg final.
  const firstHosts = ['Feralpisalò', 'Gozzano', 'Monza', 'Imolese', 'Viterbese Castrense', 'Pisa', 'Trapani', 'Potenza',
    'Vicenza', 'Monza', 'Viterbese Castrense', 'Trapani', 'Vicenza', 'Viterbese Castrense', 'Monza'];
  const reader = replay(cup);
  const result = legaCup2018(clubs, seed, reader.play, { lots: {}, awarded: true, firstHosts });
  expect(result).not.toBeNull();
  reader.check();
  return result!;
}

it('replays all 29 cup group fixtures, including a direct shootout, an award and the away-goals qualifier', () => {
  const result = cupReplay();
  expect(Object.keys(cup.groups).join('')).toBe('ABCDEFGHILM');
  expect(result.groups).toHaveLength(11);
  const entries = result.groups.flatMap(g => g.table.map(name));
  expect(entries).toHaveLength(29);
  expect(sorted(result.direct)).toEqual(cup.direct);
  expect(result.direct).toHaveLength(30);
  expect(sorted([...entries, ...result.direct])).toEqual(sorted(clubs));
  expect(result.groups[0].table.map(name)).toContain('Juventus U23');
  for (const [i, actual] of result.groups.entries()) {
    const expected = Object.values(cup.groups)[i];
    expect(Object.keys(actual.results)).toEqual(expected.order);
    expect(actual.table.map(asRecord)).toEqual(expected.table);
    expect(actual.results).toEqual(Object.fromEntries(expected.order.map(key => [key, cup.regulation[key]])));
  }
  expect(result.groups[1].awayGoals).toBe(true);
  expect(result.groups[1].table.map(name)).toEqual(['Gozzano', 'Pro Patria']);
  expect(result.groups[3].penalties).toEqual([3, 1]);
  expect(result.groups[3].table.map(name)).toEqual(['Lucchese', 'Arezzo']);
  expect(cup.extra['Lucchese|Arezzo']).toBeUndefined();
  expect(cup.penalties['Lucchese|Arezzo']).toEqual([3, 1]);
  expect(cup.awarded).toEqual(['Matera|Potenza']);
  expect(result.groups.filter(g => g.awarded).map(g => g.awarded)).toEqual(cup.awarded);
  expect(result.groups[9].results['Matera|Potenza']).toEqual([0, 3]);
  expect(cup.dates['Matera|Potenza']).toBe('2018-08-08');
  const entrants = [...result.direct, ...result.groups.map(g => g.table[0].club)];
  const first = result.rounds[0].ties.flatMap(t => t.games.flatMap(g => [g.home, g.away]));
  expect(result.byes).toHaveLength(23);
  expect(sorted([...first, ...result.byes])).toEqual(sorted(entrants));
});

it('replays the 43 cup knockout games through Viterbese’s away-goals win over Monza', () => {
  const { rounds, winner, runnerUp } = cupReplay();
  expect(rounds.map(r => r.ties.length)).toEqual([9, 16, 8, 4, 2, 1]);
  expect(rounds.map(r => r.ties.flatMap(t => t.games.map(keyOf)).sort()))
    .toEqual(Object.values(cup.order).map(sorted));
  const games = rounds.flatMap(r => r.ties.flatMap(t => t.games));
  expect(games).toHaveLength(43);
  checkPeriods(games, cup);
  expect(Object.keys(cup.regulation)).toHaveLength(72);
  expect(Object.keys(cup.dates).sort()).toEqual(Object.keys(cup.regulation).sort());
  expect(goals(cup.regulation) + goals(cup.extra)).toBe(177);
  expect(games.filter(g => g.extra)).toHaveLength(11);
  expect(games.filter(g => g.penalties)).toHaveLength(8);
  expect(Object.keys(cup.penalties)).toHaveLength(9);
  expect(games.find(g => keyOf(g) === 'Potenza|Monopoli')).toMatchObject({
    goals: [0, 0], extra: [0, 0], penalties: [4, 2],
  });
  expect(sources.additional['Potenza|Monopoli'].some(url => url.includes('monopolicalcio.it'))).toBe(true);
  const final = rounds[5].ties[0];
  expect(final.games.map(keyOf)).toEqual(cup.order.final);
  expect(final.games.map(g => [cup.dates[keyOf(g)], g.goals])).toEqual([
    ['2019-04-24', [2, 1]], ['2019-05-08', [1, 0]],
  ]);
  expect(final.awayGoals).toBe(true);
  expect([winner, runnerUp]).toEqual(['Viterbese Castrense', 'Monza']);
});

const { r1, r2, national1, national2, finals, playout, cross } = postseason.games;
const firstLegs = (games: string[]) => games.filter((_, i) => i % 2 === 0).flatMap(k => k.split('|'));
function promotion() {
  const reader = replay(postseason, [...r1, ...r2, ...national1, ...national2, ...finals]);
  const result = legaPromotion2018(tables, seed, reader.play, cupReplay(), {
    national1: firstLegs(national1), national2: firstLegs(national2), finals: postseason.draw,
  });
  expect(result).not.toBeNull();
  reader.check();
  return result!;
}

it('feeds the actual twelfth-place cup winner into the 28-team draw and replays 37 promotion games', () => {
  const result = promotion();
  expect(result.cupSource).toBe('winner');
  expect(result.cupBerth).toBe('Viterbese Castrense');
  expect(tables[2][11].club).toBe(result.cupBerth);
  expect(result.seeds).toHaveLength(28);
  expect(sorted(result.seeds)).toEqual(sorted([...tables.flatMap(t => t.slice(1, 10).map(name)), result.cupBerth]));
  expect(result.firstFields).toEqual(tables.map(t => t.slice(3, 10).map(name)));
  expect(result.byes).toEqual(['Piacenza', 'Triestina', 'Trapani', 'Pisa', 'Imolese', 'Catanzaro', 'Viterbese Castrense']);
  expect(result.ties).toHaveLength(26);
  const games = result.ties.flatMap(t => t.games);
  expect(games).toHaveLength(37);
  // The ledger lists Monza first on 15 May. Group B reseeds by league
  // finish, so fourth-placed Feralpisalò hosts the first bracket tie.
  expect(r2.slice(2, 4)).toEqual(['Monza|Südtirol', 'Feralpisalò|Ravenna']);
  expect(r2.slice(2, 4).map(k => postseason.dates[k])).toEqual(['2019-05-15', '2019-05-15']);
  const secondRound = [r2[0], r2[1], r2[3], r2[2], r2[4], r2[5]];
  expect(games.map(keyOf)).toEqual([...r1, ...secondRound, ...national1, ...national2, ...finals]);
  checkPeriods(games, postseason);
  expect(result.ties.slice(0, 15).map(t => t.winner)).toEqual([
    'Pro Vercelli', 'Novara', 'Carrarese', 'Monza', 'Südtirol', 'Ravenna', 'Potenza', 'Virtus Francavilla', 'Reggina',
    'Arezzo', 'Carrarese', 'Feralpisalò', 'Monza', 'Catania', 'Potenza',
  ]);
  expect(result.ties.filter(t => t.decision === 'seed').map(t => t.winner)).toEqual([
    'Ravenna', 'Potenza', 'Reggina', 'Arezzo', 'Feralpisalò', 'Monza', 'Imolese', 'Catania', 'Trapani',
  ]);
});

it('normalizes the national seeds by counted games and resolves both finals on their original paths', () => {
  const result = promotion();
  expect(result.nationalSeeds).toEqual(postseason.seeds);
  expect(result.nationalEdges).toEqual([
    { clubs: ['Catania', 'Arezzo'], reason: 'points', values: [65 * 38 / 36, 64 * 38 / 37] },
    { clubs: ['Pisa', 'Imolese'], reason: 'points', values: [69 * 38 / 37, 62] },
  ]);
  expect(result.finalEight).toEqual(['Imolese', 'Piacenza', 'Feralpisalò', 'Triestina', 'Catania', 'Trapani', 'Arezzo', 'Pisa']);
  expect(result.finals).toEqual([0, 2, 3, 1]);
  const last = result.ties.filter(t => t.stage === 'Final');
  expect(last.map(t => t.games.map(keyOf))).toEqual([['Piacenza|Trapani', 'Trapani|Piacenza'], ['Pisa|Triestina', 'Triestina|Pisa']]);
  expect(last[1].games[1]).toMatchObject({ goals: [1, 1], extra: [0, 2] });
  expect(last[1].games.map(g => postseason.dates[keyOf(g)])).toEqual(['2019-06-05', '2019-06-09']);
  expect(result.winners).toEqual(['Trapani', 'Pisa']);
  expect([...tables.map(t => t[0].club), ...result.winners]).toEqual(archive.promoted);
  expect(archive.promoted).toEqual(['Virtus Entella', 'Pordenone', 'Juve Stabia', 'Trapani', 'Pisa']);
});

it('replays the eight survival games under 78/A and 89/A, including the A against C shootout', () => {
  const reader = replay(postseason, [...playout, ...cross]);
  const result = legaSurvival2018(tables, seed, reader.play, 'Lucchese');
  expect(result).not.toBeNull();
  reader.check();
  const { groups: survival, cross: decider } = result!;
  expect(survival.map(g => g.direct)).toEqual([[], ['Fano'], []]);
  expect(survival.map(g => g.gaps)).toEqual([[4], [1], [6]]);
  const regional = survival.flatMap(g => g.ties);
  expect(regional.map(t => t.winner)).toEqual(['Lucchese', 'Rimini', 'Bisceglie']);
  expect(regional[2].decision).toBe('seed');
  const games = regional.flatMap(t => t.games);
  expect(games.map(keyOf)).toEqual(playout);
  expect(decider.games.map(keyOf)).toEqual(cross);
  checkPeriods([...games, ...decider.games], postseason);
  expect(decider.games.map(g => postseason.dates[keyOf(g)])).toEqual(['2019-06-01', '2019-06-08']);
  expect(decider.games[1]).toMatchObject({ goals: [1, 0], extra: [0, 0], penalties: [2, 3] });
  expect(decider).toMatchObject({ winner: 'Lucchese', decision: 'penalties' });
  expect(survival.map(g => g.out)).toEqual([['Cuneo'], ['Virtus Verona', 'Fano'], ['Bisceglie', 'Paganese']]);
  expect(sorted(survival.flatMap(g => g.out))).toEqual(sorted(archive.relegated));
  expect(new Set([...archive.relegated, ...Object.keys(archive.excluded)]).size).toBe(7);
  expect(Object.values(postseason.games).flat().sort()).toEqual(Object.keys(postseason.regulation).sort());
  expect(Object.keys(postseason.dates).sort()).toEqual(Object.keys(postseason.regulation).sort());
  expect(Object.keys(postseason.regulation)).toHaveLength(45);
  expect(goals(postseason.regulation) + goals(postseason.extra)).toBe(115);
});
