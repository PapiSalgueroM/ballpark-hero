import { keyedRng } from '../keyedRng';
import type { TourStage } from './tourRounds';
import type { EventContext, SportFormat, ResultLine } from './format';

const pool = ['Luca Vela', 'Arlo Tan', 'Ezra Park', 'Ivan Silva', 'Raul Soto', 'Mateo Carr', 'Kofi Hale', 'Nico Laurent'];
const divisionFields = [
  pool,
  ['Carlos Rey', 'Stefan Moss', 'Thiago Sato', 'Leon Weiss', 'Rene Sol', 'Isaac Reed', 'Kai Conway', 'Jose Flores'],
  ['Daniel Naylor', 'Filip Jovan', 'Theo Wilder', 'Mason Santos', 'Eli Cook', 'Ari Ellis', 'Caleb Ramos', 'Malik Cole'],
];
const teams = ['Quarry', 'Northgate', 'Breakwater', 'Oakridge', 'Central', 'Old Town', 'Wild Coast', 'Harbour'];
function division(role: string) {
  const index = role === 'Welterweight' ? 1 : role === 'Middleweight' ? 2 : 0;
  return divisionFields[index].map((name, i) => ({
    name, team: teams[i] + ' Gym', rating: [75, 71, 82, 75, 85, 74, 78, 80][(i + index * 3) % teams.length],
  }));
}
function pairing(round: number) {
  const ring = Array.from({ length: 7 }, (_, i) => 1 + (round + i) % 7);
  return [[0, ring[0]], [ring[1], ring[6]], [ring[2], ring[5]], [ring[3], ring[4]]];
}
export function rival(round: number) { return pairing(round)[0][1]; }

function bout(ctx: EventContext) {
  const { field, job, tactic, round } = ctx;
  const seed = ctx.rng();
  const stages: TourStage[] = [];
  const results: ResultLine[] = [];
  const highlights: string[] = [];
  let headline = '', detail = '', performance = 0;
  let stats: { label: string; value: string }[] = [];
  for (const [i, j] of pairing(round)) {
    // Isolate the bouts. A stoppage must not reroll the rest of the card.
    const rng = keyedRng('mma/' + seed + '/' + i + '/' + j);
    const a = field[i], b = field[j];
    let reserve = 100;
    const cardsByRound: string[] = [];
    const approach = i === 0 ? tactic : Math.floor(rng() * 3);
    const other = Math.floor(rng() * 3);
    const rounds = [0, 1, 2];
    const judges = [0, 0, 0];
    let winner = -1;
    let ending = '';
    let last = 0;
    let edge = 0;
    for (const r of rounds) {
      // A fictional points model. Each close round is judged independently.
      const form = (index: number, managed: boolean) => managed
        ? [[5, 2, -3], [-2, 3, 6], [1, 2, 2]][index][r]
        : [[8, 0, -6], [-5, 2, 8], [1, 1, 1]][index][r];
      const call = r === 0 ? approach : i === 0 ? ctx.stageTactics?.[r] ?? 2 : 2;
      const cost = r === 0 ? [36, 18, 28][approach] : [45, 15, 28][call];
      const surge = r > 0 && call === 0;
      const steady = r > 0 && call === 1;
      const shortfall = Math.max(0, cost - reserve);
      reserve = Math.max(0, reserve - cost);
      const change = (surge ? 4 : steady ? -2 : 0) - shortfall * 0.65;
      const spread = surge ? 43 : steady ? 19 : 31;
      const margin = (a.rating - b.rating) * 0.48 + (a.skills[r] - b.skills[r]) * 0.52
        + form(approach, i === 0 && job === 'manager') - form(other, false) + change + (rng() - 0.5) * spread;
      const risk = 0.06 + Math.abs(margin) * 0.009 + (surge ? 0.06 : steady ? -0.035 : 0);
      const finish = rng() < Math.min(0.4, risk);
      last = r + 1;
      edge += margin;
      if (i === 0) {
        const ahead = margin >= 0;
        const read = Math.abs(margin) < 4 ? 'Too close to call' : (ahead ? a.name : b.name) + ' had the edge';
        stages.push({
          title: 'Round ' + last, tactic: call,
          summary: finish ? 'Stoppage · ' + (ahead ? a.name : b.name) + ' wins' : 'Corner view · ' + read,
          stats: [
            { label: 'Reserve left', value: String(reserve) + '/100' },
            { label: 'Key skill', value: format.skills[r] },
            { label: 'Skill matchup', value: a.skills[r] + ' vs ' + b.skills[r] },
          ],
          field: [
            'Opponent · ' + b.name + ' · ' + b.team,
            'Observed pace · ' + ['Fast opening', 'Building late', 'Even'][other],
            shortfall ? 'Pace dropped. Your reserve fell short by ' + shortfall + '.' : 'Reserve used · ' + cost,
          ],
          next: !finish && r < 2 ? 'Next matchup · ' + format.skills[r + 1] + ' · ' + a.skills[r + 1] + ' vs ' + b.skills[r + 1]
            + '. Judges’ cards stay sealed until the bout ends.' : undefined,
        });
      }
      if (finish) {
        winner = margin >= 0 ? i : j;
        ending = 'Stoppage';
        if (i === 0) highlights.push(`Round ${last} · Stoppage in favour of ${field[winner].name}.`);
        break;
      }
      const roundCards: string[] = [];
      let votes = 0;
      for (const k of rounds) {
        const given = margin + (rng() - 0.5) * 10 > 0;
        roundCards.push(given ? '10-9' : '9-10');
        if (given) votes++;
        judges[k] += given ? 1 : -1;
      }
      if (i === 0) cardsByRound.push('Round ' + last + ' · ' + votes + ' of 3 for ' + a.name + ' · ' + roundCards.join(' / '));
    }
    if (i === 0) highlights.unshift(...cardsByRound);
    if (winner === -1) {
      const cards = judges.filter(n => n > 0).length;
      winner = cards >= 2 ? i : j;
      ending = cards === 0 || cards === 3 ? 'Unanimous decision' : 'Split decision';
      if (i === 0) highlights.push('Scorecards · ' + judges.map(d => `${30 - (3 - d) / 2}-${30 - (3 + d) / 2}`).join(', '));
    }
    for (const id of [i, j]) {
      const win = winner === id;
      const stoppages = (field[id].log[0] ?? 0) + Number(win && ending === 'Stoppage');
      results.push({ id, win, points: win ? 3 : 0, mark: `${win ? 'W' : 'L'} · ${ending === 'Stoppage' ? 'R' + last : 'Dec'}`, log: [stoppages] });
    }
    if (i === 0) {
      headline = `${a.name} ${winner === i ? 'beat' : 'lost to'} ${b.name}`;
      detail = `${ending} · ${b.name} ${['started fast', 'finished strongly', 'kept an even pace'][other]}. ${format.plans[job][tactic].name} put the emphasis on ${['the opening round', 'the last round', 'consistency'][tactic]}.`;
      performance = Math.min(100, Math.max(0, Math.round((winner === i ? 72 : 36) + edge / last)));
      stats = [{ label: 'Rounds', value: String(last) }, { label: 'Opponent rating', value: String(b.rating) },
        { label: 'Result', value: winner === i ? 'Win' : 'Loss' }];
    }
  }
  return { headline, detail, performance, highlights, stats, results, stages };
}
const format: SportFormat = {
  id: 'mma', name: 'Mixed martial arts', competition: 'Open Mat League', athlete: 'Fighter', manager: 'Head coach',
  roles: ['Lightweight', 'Welterweight', 'Middleweight'], skills: ['Tempo', 'Control', 'Stamina'],
  traits: ['Quick starter', 'Composure', 'Second wind'],
  field: division('Lightweight'), fieldForRole: division,
  plans: {
    athlete: [
      { name: 'Fast start', description: 'Make the first round count at the cost of late stamina.' },
      { name: 'Pace yourself', description: 'Trade early pressure for a stronger final round.' },
      { name: 'Even pace', description: 'A small boost to consistency in every round.' },
    ],
    manager: [
      { name: 'Short camp', description: 'Peak early, with less endurance late on.' },
      { name: 'Endurance block', description: 'Give up some opening tempo to finish stronger.' },
      { name: 'Balanced camp', description: 'Steady preparation for all three rounds.' },
    ],
  },
  rules: 'Choose a weight class to enter its own division of eight fighters. Seven bouts each, three rounds per bout. A stoppage ends the bout. Otherwise three judges score each round 10-9. A win earns three points. Stoppage wins break ties, then the original draw.',
  calendar: ['Quarry', 'Northgate', 'Breakwater', 'Oakridge', 'Central', 'Old Town', 'Harbour'].map(n => n + ' Fight Night'),
  preview: ({ field, round, role }) => {
    const foe = field[rival(round)];
    return `${role} · ${field[0].name} meets ${foe.name} of ${foe.team}. Rated ${foe.rating}, strongest in ${format.skills[foe.skills.indexOf(Math.max(...foe.skills))].toLowerCase()}.`;
  },
  pointsLabel: 'Pts', compare: (a, b) => b.points - a.points || (b.log[0] ?? 0) - (a.log[0] ?? 0),
  play: bout,
};
export const mma = format;
