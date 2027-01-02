import type { SerieBPeriod, SerieBTie } from './clubManagerItalianPlayoffs';
import { juventusReserve, lega2017Aliases, lega2018Groups } from './clubManagerLegaClubs';
import { legaCupTie, type LegaCup2016, type LegaCupDraw, type LegaCupTie } from './clubManagerLegaCup2016';
import { cupGroupAwayGoals } from './clubManagerLegaCup2017';
import type { PrimaTable } from './clubManagerPrimaDivisione';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

export type LegaCupGroup2018 = PrimaTable & {
  penalties?: [number, number]; // Return-leg host first. Kicks never enter goals or points.
  awayGoals?: true;
  awarded?: string;
};
export type LegaCup2018 = Omit<LegaCup2016, 'groups'> & { groups: LegaCupGroup2018[] };
export type LegaCupDraw2018 = LegaCupDraw & { awarded?: true };

// 4/CIt still had vacancies. These are the completed groups and bracket,
// with the opening host, visitor and (if applicable) resting side in order.
// https://it.wikipedia.org/wiki/Coppa_Italia_Serie_C_2018-2019
const letters = 'ABCDEFGHILM';
const pools = [
  ['Cuneo', 'Albissola', juventusReserve], ['Pro Patria', 'Gozzano'], ['Pro Piacenza', 'Virtus Verona'],
  ['Arezzo', 'Lucchese'], ['Ravenna', 'Rimini', 'Imolese'], ['Gubbio', 'Vis Pesaro', 'Fano'],
  ['Olbia', 'Arzachena'], ['Teramo', 'Fermana', 'Rieti'], ['Paganese', 'Catanzaro', 'Cavese'],
  ['Matera', 'Potenza', 'Bisceglie'], ['Vibonese', 'Siracusa', 'Reggina'],
];
const qualifying = new Set(pools.flat());
const registered = lega2018Groups.flat();
const aliases = new Map<string, string>([
  ...lega2017Aliases, ['Virtusvecomp Verona', 'Virtus Verona'], ['L.R. Vicenza', 'Bassano'],
]);

// Letters are group winners. Numbers are winners of the nine preliminary
// ties. The bracket stays fixed even when different clubs progress.
const preliminary = [
  'I', 'Rende', 'M', 'Sicula Leonzio', 'Casertana', 'Juve Stabia', 'Giana Erminio', 'AlbinoLeffe',
  'E', 'Pistoiese', 'Sambenedettese', 'F', 'Feralpisalò', 'C', 'Alessandria', 'A', 'Vicenza', 'Triestina',
];
const main = [
  '7', 'Südtirol', 'Pordenone', '9', 'Renate', 'B', 'Piacenza', '4',
  'Monza', 'Novara', 'Pro Vercelli', '8', '5', 'D', 'Virtus Entella', 'Carrarese',
  'Viterbese Castrense', 'Ternana', 'H', '6', 'Pisa', 'G', 'Pontedera', 'Siena',
  'Trapani', '2', 'Catania', '1', '3', 'L', 'Monopoli', 'Virtus Francavilla',
];

function validScore(goals: [number, number]) {
  return Array.isArray(goals) && goals.length === 2
    && Number.isSafeInteger(goals[0]) && goals[0] >= 0 && Number.isSafeInteger(goals[1]) && goals[1] >= 0
    && Number.isSafeInteger(goals[0] + goals[1]);
}

// Lega Pro 50/L, pp. 50/103 to 50/104.
// https://web.archive.org/web/20240705131056id_/https://www.lega-pro.com/com/1819-50L.pdf
function groupTable(clubs: string[], play: SerieBPeriod, seed: number, lot?: readonly string[]): LegaCupGroup2018 | null {
  const results: PrimaTable['results'] = {};
  const rows = clubs.map(club => ({ club, pts: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }));
  function fixture(a: number, b: number) {
    const home = rows[a], away = rows[b];
    const goals = play(home.club, away.club, 'regulation');
    if (!validScore(goals)) return null;
    results[home.club + '|' + away.club] = goals;
    for (const row of [home, away]) {
      const gf = row === home ? goals[0] : goals[1], ga = row === home ? goals[1] : goals[0];
      row.gf += gf;
      row.ga += ga;
      if (!Number.isSafeInteger(row.gf) || !Number.isSafeInteger(row.ga)) return null;
      row.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
      row[gf > ga ? 'w' : gf === ga ? 'd' : 'l']++;
    }
    return goals;
  }
  const first = fixture(0, 1);
  if (!first) return null;
  if (clubs.length === 2) {
    const last = fixture(1, 0);
    if (!last || lot !== undefined) return null;
    const [a, b] = rows;
    const score = a.pts - b.pts || a.gf - b.gf;
    const away = last[1] - first[1];
    if (score || away) {
      return { table: (score || away) > 0 ? [a, b] : [b, a], results, ...(!score && { awayGoals: true as const }) };
    }
    const penalties = play(b.club, a.club, 'penalties');
    if (!validScore(penalties) || penalties[0] === penalties[1]) return null;
    return { table: penalties[0] > penalties[1] ? [b, a] : [a, b], results, penalties };
  }

  // The winner rests in the second game. After a draw, the visitors rest.
  const restHome = first[0] > first[1];
  if (!(restHome ? fixture(1, 2) : fixture(2, 0))) return null;
  if (!(restHome ? fixture(2, 0) : fixture(1, 2))) return null;
  const compare = (a: typeof rows[number], b: typeof rows[number]) =>
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
  const rank = (a: typeof rows[number], b: typeof rows[number]) =>
    compare(a, b) || cupGroupAwayGoals(results, b.club) - cupGroupAwayGoals(results, a.club);
  const table = shuffled(rows, keyedRng(JSON.stringify(['serie-c-cup-2018-group', seed, clubs]))).sort(rank);
  if (lot !== undefined) {
    const tied = table.filter(row => rank(table[0], row) === 0);
    if (!Array.isArray(lot) || tied.length < 2 || lot.length !== tied.length || tied.some(row => !lot.includes(row.club))) return null;
    table.splice(0, tied.length, ...lot.map(name => tied.find(row => row.club === name)!));
  }
  const awayGoals = !compare(table[0], table[1]) && rank(table[0], table[1]) !== 0;
  return { table, results, ...(awayGoals && { awayGoals: true as const }) };
}

export function legaCup2018(field: readonly string[], seed: number, play: SerieBPeriod, archive?: LegaCupDraw2018): LegaCup2018 | null {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || typeof play !== 'function'
    || !Array.isArray(field) || field.length !== 59 || Array.from(field).some(c =>
      typeof c !== 'string' || !c || c.trim() !== c || c.includes('|'))) return null;
  if (archive !== undefined && (!Array.isArray(archive?.firstHosts) || archive.firstHosts.length !== 15
    || !archive.lots || typeof archive.lots !== 'object' || Array.isArray(archive.lots)
    || Object.keys(archive.lots).some(k => k.length !== 1 || !letters.includes(k) || !Array.isArray(archive.lots[k]))
    || archive.awarded !== undefined && archive.awarded !== true)) return null;
  const available = new Map(field.map(name => [aliases.get(name) ?? name, name]));
  if (available.size !== field.length) return null;
  const draw = keyedRng(JSON.stringify(['serie-c-cup-2018', seed]));
  const slots = new Map<string, string>();
  for (const name of registered) {
    // The archive uses Vicenza for L.R. Vicenza. Both original clubs may
    // still be active in a save. Never collapse or rename those two entries.
    const key = name === 'Vicenza' && !available.has(name) ? 'Bassano' : name;
    const entrant = available.get(key);
    if (entrant) {
      slots.set(name, entrant);
      available.delete(key);
    }
  }
  const replacements = shuffled([...available.values()].sort(), draw);
  for (const name of registered) if (!slots.has(name)) slots.set(name, replacements.pop()!);
  const club = (name: string) => slots.get(name)!;
  const direct = registered.filter(c => !qualifying.has(c)).map(club);
  const groups: LegaCupGroup2018[] = [];
  for (const [i, names] of pools.entries()) {
    const letter = letters[i];
    const group = groupTable(names.map(club), play, seed, archive?.lots[letter]);
    if (!group) return null;
    if (archive?.awarded && letter === 'L') {
      // The recorded decision can annotate the supplied score only.
      const goals = group.results['Matera|Potenza'];
      if (!goals || goals[0] !== 0 || goals[1] !== 3) return null;
      group.awarded = 'Matera|Potenza';
    }
    slots.set(letter, group.table[0].club);
    groups.push(group);
  }

  const rounds: LegaCup2018['rounds'] = [];
  let hostIndex = 0;
  function round(label: string, stage: SerieBTie['stage'], entrants: string[]) {
    const ties: LegaCupTie[] = [];
    for (let i = 0; i < entrants.length; i += 2) {
      const a = entrants[i], b = entrants[i + 1];
      // 50/L, pp. 50/105 to 50/106. From the last 16 only the hosts
      // are drawn. In a two-leg tie, legaCupTie takes the return host first.
      const host = rounds.length < 2 ? a : archive ? archive.firstHosts[hostIndex++] : draw() < .5 ? a : b;
      if (host !== a && host !== b) return null;
      const visitor = host === a ? b : a;
      const twoLegs = stage === 'Semifinal' || stage === 'Final';
      const tie = legaCupTie(twoLegs ? visitor : host, twoLegs ? host : visitor, stage, play);
      if (!tie) return null;
      ties.push(tie);
    }
    rounds.push({ label, ties });
    return ties.map(t => t.winner);
  }
  const early = preliminary.map(club);
  const opening = round('Preliminary round', 'First round', early);
  if (!opening) return null;
  opening.forEach((winner, i) => slots.set(String(i + 1), winner));
  const field32 = main.map(club);
  const byes = field32.filter(c => !early.includes(c));
  const last16 = round('Round of 32', 'First round', field32);
  if (!last16) return null;
  const last8 = round('Round of 16', 'First round', last16);
  if (!last8) return null;
  const last4 = round('Quarterfinals', 'Quarterfinal', last8);
  if (!last4) return null;
  const finalists = round('Semifinals', 'Semifinal', last4);
  if (!finalists) return null;
  const final = round('Final', 'Final', finalists);
  if (!final) return null;
  const [winner] = final;
  return { groups, direct, byes, rounds, winner, runnerUp: finalists.find(c => c !== winner)! };
}
