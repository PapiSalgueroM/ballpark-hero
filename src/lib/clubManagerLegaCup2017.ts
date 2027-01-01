import type { SerieBPeriod, SerieBTie } from './clubManagerItalianPlayoffs';
import { lega2017Aliases as aliases, lega2017Groups } from './clubManagerLegaClubs';
import { legaCupTie, type LegaCup2016, type LegaCupDraw, type LegaCupTie } from './clubManagerLegaCup2016';
import type { PrimaTable } from './clubManagerPrimaDivisione';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

type Tie = LegaCupTie & { awarded?: true };
export type LegaCup2017 = Omit<LegaCup2016, 'rounds'> & { rounds: { label: string; ties: Tie[] }[] };
// An award annotates the recorded 3-0. It cannot set the result of a match.
export type LegaCupDraw2017 = LegaCupDraw & { awarded?: true };

// https://it.wikipedia.org/wiki/Coppa_Italia_Serie_C_2017-2018
// Modena played in August, before its league exclusion in November.
// https://www.uspontedera.it/pontedera-modena-4-0/
const letters = 'ABCDEFGHIL';
const pools = [
  ['Monza', 'Carrarese', 'Cuneo'], ['Mestre', 'Südtirol', 'Triestina'],
  ['Ravenna', 'Santarcangelo', 'Fano'], ['Pontedera', 'Modena', 'Pistoiese'],
  ['Siena', 'Gavorrano', 'Prato'], ['Olbia', 'Arzachena', 'Viterbese Castrense'],
  ['Fermana', 'Teramo', 'Fondi'], ['Fidelis Andria', 'Bisceglie', 'Monopoli'],
  ['Reggina', 'Catanzaro', 'Rende'], ['Catania', 'Sicula Leonzio', 'Akragas'],
];
const registered = lega2017Groups.flat();
const qualifying = new Set(pools.flat());

// Letters are group winners. The first five ties feed numbered places
// in the last 32. Keep the hosts and paths, even when different clubs advance.
const preliminary = ['H', 'Virtus Francavilla', 'AlbinoLeffe', 'A', 'C', 'Reggiana', 'Pisa', 'D', 'Gubbio', 'Sambenedettese'];
const main = [
  'Piacenza', 'Alessandria', '2', 'Pro Piacenza', 'Renate', 'Giana Erminio', 'Bassano', 'Feralpisalò',
  '4', 'Lucchese', '3', 'E', 'Padova', 'B', 'Vicenza', 'Pordenone',
  'F', 'G', 'Livorno', 'Arezzo', 'Casertana', '5', 'Paganese', 'Juve Stabia',
  'Lecce', '1', 'Matera', 'I', 'L', 'Cosenza', 'Trapani', 'Siracusa',
];

// Lega Pro 31/L, p. 31/96. Count every away goal, including when the
// venue was reversed in L. Use the very same scores in the review.
// https://web.archive.org/web/20221130162646id_/https://www.lega-pro.com/com/1718-31L.pdf
export function cupGroupAwayGoals(results: PrimaTable['results'], club: string): number {
  return Object.entries(results).reduce((total, [pair, score]) =>
    pair.endsWith('|' + club) ? total + score[1] : total, 0);
}

function groupTable(letter: string, clubs: string[], play: SerieBPeriod, seed: number, lot?: readonly string[]): PrimaTable | null {
  const results: PrimaTable['results'] = {};
  const rows = clubs.map(club => ({ club, pts: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }));
  function fixture(a: number, b: number) {
    const home = rows[a], away = rows[b];
    const score = play(home.club, away.club, 'regulation');
    if (!Array.isArray(score) || score.length !== 2 || !Array.from(score).every(n => Number.isSafeInteger(n) && n >= 0)) return null;
    results[home.club + '|' + away.club] = score;
    for (const row of [home, away]) {
      const gf = row === home ? score[0] : score[1], ga = row === home ? score[1] : score[0];
      row.gf += gf;
      row.ga += ga;
      if (!Number.isSafeInteger(row.gf) || !Number.isSafeInteger(row.ga)) return null;
      row.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
      row[gf > ga ? 'w' : gf === ga ? 'd' : 'l']++;
    }
    return score;
  }
  const first = fixture(0, 1);
  if (!first) return null;
  // The winner rests on matchday two. On a draw the visitors rest.
  // Two venue changes in L left Catania at home twice and Sicula Leonzio away twice.
  const hostNext = () => letter === 'L' ? fixture(0, 2) : fixture(2, 0);
  const visitorNext = () => letter === 'L' ? fixture(2, 1) : fixture(1, 2);
  const remaining = first[0] > first[1] ? [visitorNext, hostNext] : [hostNext, visitorNext];
  if (!remaining[0]() || !remaining[1]()) return null;
  const compare = (x: typeof rows[number], y: typeof rows[number]) =>
    y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf
    || cupGroupAwayGoals(results, y.club) - cupGroupAwayGoals(results, x.club);
  if (lot !== undefined && (!Array.isArray(lot) || lot.length !== 3
    || rows.some(row => !lot.includes(row.club) || compare(row, rows[0]) !== 0))) return null;
  const table = lot ? lot.map(name => rows.find(row => row.club === name)!)
    : shuffled(rows, keyedRng(JSON.stringify(['serie-c-cup-group', seed, clubs]))).sort(compare);
  return { table, results };
}

export function legaCup2017(field: readonly string[], seed: number, play: SerieBPeriod, archive?: LegaCupDraw2017): LegaCup2017 | null {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || typeof play !== 'function'
    || !Array.isArray(field) || field.length !== 57 || Array.from(field).some(c =>
      typeof c !== 'string' || !c || c.trim() !== c || c.includes('|'))) return null;
  if (archive !== undefined && (!Array.isArray(archive?.firstHosts) || archive.firstHosts.length !== 15
    || !archive.lots || typeof archive.lots !== 'object' || Array.isArray(archive.lots)
    || Object.keys(archive.lots).some(k => k.length !== 1 || !letters.includes(k) || !Array.isArray(archive.lots[k]))
    || archive.awarded !== undefined && archive.awarded !== true)) return null;
  const available = new Map(field.map(name => [aliases.get(name) ?? name, name]));
  if (available.size !== field.length) return null;
  const draw = keyedRng(JSON.stringify(['serie-c-cup-2017', seed]));
  const slots = new Map<string, string>();
  for (const name of registered) {
    const entrant = available.get(name);
    if (entrant) {
      slots.set(name, entrant);
      available.delete(name);
    }
  }
  const replacements = shuffled([...available.values()].sort(), draw);
  for (const name of registered) if (!slots.has(name)) slots.set(name, replacements.pop()!);
  const club = (name: string) => slots.get(name)!;
  const direct = registered.filter(c => !qualifying.has(c)).map(club);
  const groups: PrimaTable[] = [];
  for (const [i, names] of pools.entries()) {
    const letter = letters[i];
    const group = groupTable(letter, names.map(club), play, seed, archive?.lots[letter]);
    if (!group) return null;
    slots.set(letter, group.table[0].club);
    groups.push(group);
  }
  const rounds: LegaCup2017['rounds'] = [];
  let hostIndex = 0;
  function round(label: string, stage: SerieBTie['stage'], entrants: string[]) {
    const ties: Tie[] = [];
    for (let i = 0; i < entrants.length; i += 2) {
      const a = entrants[i], b = entrants[i + 1];
      const host = rounds.length < 2 ? a : archive ? archive.firstHosts[hostIndex++] : draw() < .5 ? a : b;
      if (host !== a && host !== b) return null;
      const visitor = host === a ? b : a;
      const twoLegs = stage === 'Semifinal' || stage === 'Final';
      // 31/L, pp. 31/98 to 31/99, retains away goals after extra time.
      // https://www.uspontedera.it/pontedera-alessandria-0-3-rigori/
      const tie: Tie | null = legaCupTie(twoLegs ? visitor : host, twoLegs ? host : visitor, stage, play);
      if (!tie) return null;
      if (archive?.awarded && entrants.length === 16 && ties.length === 3) {
        const game = tie.games[0];
        if (host !== 'Padova' || visitor !== 'Vicenza' || game.goals[0] !== 3 || game.goals[1] !== 0) return null;
        tie.awarded = true;
      }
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
