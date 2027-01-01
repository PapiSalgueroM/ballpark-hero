import type { SerieBGame, SerieBPeriod, SerieBTie } from './clubManagerItalianPlayoffs';
import type { PrimaTable } from './clubManagerPrimaDivisione';
import { lega2016Groups } from './clubManagerLegaClubs';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

export type LegaCupTie = SerieBTie & { awayGoals?: true };
export type LegaCup2016 = {
  winner: string;
  runnerUp: string;
  rounds: { label: string; ties: LegaCupTie[] }[];
  byes: string[];
  direct: string[];
  groups: PrimaTable[];
};

// Archive evidence only. A published lot can break a complete tie, never
// replace a qualifier. Hosts start at the last 16, in bracket order.
export type LegaCupDraw = {
  lots: Readonly<Record<string, readonly string[]>>;
  firstHosts: readonly string[];
};

// Preserve the actual places in the draw without imposing real winners.
// A, B, ..., I, L, M. Each group forms a cycle of three fixtures.
const letters = 'ABCDEFGHILM';
const pools = [
  ['Giana Erminio', 'Renate', 'Lumezzane'], ['Parma', 'Piacenza', 'Pro Piacenza'],
  ['Mantova', 'Santarcangelo', 'Venezia'], ['Lucchese', 'Pistoiese', 'Prato'],
  ['Gubbio', 'Sambenedettese', 'Viterbese Castrense'], ['Monopoli', 'Catanzaro', 'Virtus Francavilla'],
  ['Akragas', 'Siracusa', 'Catania'], ['Forlì', 'Fano', 'AlbinoLeffe'], ['Olbia', 'Racing Roma', 'Lupa Roma'],
  ['Taranto', 'Melfi', 'Fondi'], ['Paganese', 'Vibonese', 'Reggina'],
];
const qualifying = new Set(pools.flat());
const exempt = lega2016Groups.flat().filter(c => !qualifying.has(c));

// 22/CIT, 30 September 2016. Letters stand for group winners. The six
// numbered slots in the last 32 belong to the preliminary tie winners.
const preliminary = ['Pordenone', 'Südtirol', 'B', 'A', 'D', 'Arezzo', 'Foggia', 'Juve Stabia', 'F', 'Lecce', 'Messina', 'M'];
const main = [
  '2', 'Alessandria', 'Como', 'Cremonese', 'Modena', 'Reggiana', '1', 'C',
  'Padova', 'Bassano', 'Livorno', 'Carrarese', 'Pontedera', 'Feralpisalò', '3', 'Tuttocuoio',
  'Siena', 'E', 'Teramo', 'I', 'Ancona', 'H', 'Maceratese', 'Casertana',
  'Fidelis Andria', '4', 'Matera', '5', 'L', 'Cosenza', '6', 'G',
];

function validScore(score: [number, number]) {
  return Array.isArray(score) && score.length === 2
    && Number.isSafeInteger(score[0]) && score[0] >= 0 && Number.isSafeInteger(score[1]) && score[1] >= 0;
}

function groupTable(letter: string, clubs: string[], play: SerieBPeriod, seed: number, lot?: readonly string[]): PrimaTable | null {
  const results: PrimaTable['results'] = {};
  const rows = clubs.map(club => ({ club, pts: 0, gf: 0, ga: 0, w: 0, d: 0, l: 0 }));
  // 6-8, 10, 13 and 14/CIT. Racing's game was postponed to 31 August.
  // Reggina stayed the official host in Pagani (13/CIT, p. 23).
  for (const i of 'CDHIM'.includes(letter) ? [0, 2, 1] : [0, 1, 2]) {
    const row = rows[i];
    const other = rows[(i + 1) % 3];
    const goals = play(row.club, other.club, 'regulation');
    if (!validScore(goals)) return null;
    results[row.club + '|' + other.club] = goals;
    const [a, b] = goals;
    row.gf += a;
    row.ga += b;
    other.gf += b;
    other.ga += a;
    if (a === b) {
      row.d++;
      other.d++;
      row.pts++;
      other.pts++;
    } else {
      const [winner, loser] = a > b ? [row, other] : [other, row];
      winner.w++;
      winner.pts += 3;
      loser.l++;
    }
  }
  // The historical group L required lots (20/CIT). Use a stable draw
  // for a dead heat so that reopening the review cannot change the berth.
  const compare = (x: typeof rows[number], y: typeof rows[number]) => y.pts - x.pts || y.gf - y.ga - x.gf + x.ga || y.gf - x.gf;
  if (lot !== undefined && (!Array.isArray(lot) || lot.length !== 3
    || rows.some(row => !lot.includes(row.club) || compare(row, rows[0]) !== 0))) return null;
  const table = lot ? lot.map(name => rows.find(row => row.club === name)!)
    : shuffled(rows, keyedRng(JSON.stringify(['lega-cup-group', seed, clubs]))).sort(compare);
  return { table, results };
}

// 48/CIT, 13 March 2017. This is the third-tier cup, separate from the
// promotion route. Away goals also count during extra time in the return.
export function legaCupTie(home: string, away: string, stage: SerieBTie['stage'], play: SerieBPeriod): LegaCupTie | null {
  if (!home || !away || home === away || stage === 'Survival playoff') return null;
  const games: SerieBGame[] = [];
  const twoLegs = stage === 'Semifinal' || stage === 'Final';
  if (twoLegs) {
    const goals = play(away, home, 'regulation');
    if (!validScore(goals)) return null;
    games.push({ home: away, away: home, goals });
  }
  const last: SerieBGame = { home, away, goals: play(home, away, 'regulation') };
  if (!validScore(last.goals)) return null;
  games.push(last);
  const first = games[0];
  let diff = last.goals[0] - last.goals[1] + (twoLegs ? first.goals[1] - first.goals[0] : 0);
  let awayGoals = false;
  if (twoLegs && diff === 0) {
    diff = first.goals[1] - last.goals[1];
    awayGoals = diff !== 0;
  }
  if (diff === 0) {
    last.extra = play(home, away, 'extra');
    if (!validScore(last.extra)) return null;
    diff = last.extra[0] - last.extra[1];
    if (twoLegs && diff === 0 && last.extra[1] > 0) {
      diff = -1;
      awayGoals = true;
    }
    if (diff === 0) {
      last.penalties = play(home, away, 'penalties');
      if (!validScore(last.penalties) || last.penalties[0] === last.penalties[1]) return null;
      diff = last.penalties[0] - last.penalties[1];
    }
  }
  return { stage, games, winner: diff > 0 ? home : away, decision: last.penalties ? 'penalties' : 'score',
    ...(awayGoals && { awayGoals: true as const }) };
}

export function legaCup2016(field: readonly string[], seed: number, play: SerieBPeriod, archive?: LegaCupDraw): LegaCup2016 | null {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff
    || !Array.isArray(field) || field.length !== 60 || new Set(field).size !== 60
    || Array.from(field).some(c => typeof c !== 'string' || !c || c.trim() !== c || c.includes('|'))
    || field.includes('Lupa Castelli Romani') && field.includes('Racing Roma')) return null;
  if (archive !== undefined && (!Array.isArray(archive?.firstHosts) || archive.firstHosts.length !== 15
    || !archive.lots || Object.keys(archive.lots).some(key => key.length !== 1 || !letters.includes(key)))) return null;
  const draw = keyedRng(JSON.stringify(['lega-cup-2016', seed]));
  const slots = new Map<string, string>();
  const available = new Set(field);
  for (const name of lega2016Groups.flat()) {
    const club = name === 'Racing Roma' && available.has('Lupa Castelli Romani') ? 'Lupa Castelli Romani' : name;
    if (available.delete(club)) slots.set(name, club);
  }
  // Replace missing registrations once. Assign both the direct entries
  // and the preliminary groups before a ball is kicked.
  const replacements = shuffled([...available].sort(), draw);
  for (const name of lega2016Groups.flat()) if (!slots.has(name)) slots.set(name, replacements.pop()!);
  const club = (name: string) => slots.get(name)!;
  const direct = exempt.map(club);
  const groups: PrimaTable[] = [];
  for (const [i, names] of pools.entries()) {
    const letter = letters[i];
    const group = groupTable(letter, names.map(club), play, seed, archive?.lots[letter]);
    if (!group) return null;
    slots.set(letter, group.table[0].club);
    groups.push(group);
  }
  const rounds: LegaCup2016['rounds'] = [];
  let hostIndex = 0;
  function round(label: string, stage: SerieBTie['stage'], entrants: string[]) {
    const ties: LegaCupTie[] = [];
    for (let i = 0; i < entrants.length; i += 2) {
      const [a, b] = entrants.slice(i, i + 2);
      // 22/CIT drew the first two rounds together. Later rounds drew
      // the host separately, including the first leg of two-legged ties.
      const host = rounds.length < 2 ? a : archive ? archive.firstHosts[hostIndex++] : draw() < 0.5 ? a : b;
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
