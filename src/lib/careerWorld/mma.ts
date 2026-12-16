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
function rival(round: number) { return pairing(round)[0][1]; }

function bout(ctx: EventContext) {
  const { field, rng, job, tactic, round } = ctx;
  const results: ResultLine[] = [];
  const highlights: string[] = [];
  let headline = '', detail = '', performance = 0;
  let stats: { label: string; value: string }[] = [];
  for (const [i, j] of pairing(round)) {
    const a = field[i], b = field[j];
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
      const margin = (a.rating - b.rating) * 0.48 + (a.skills[r] - b.skills[r]) * 0.52
        + form(approach, i === 0 && job === 'manager') - form(other, false) + (rng() - 0.5) * 31;
      const finish = rng() < Math.min(0.4, 0.06 + Math.abs(margin) * 0.009);
      last = r + 1;
      edge += margin;
      if (finish) {
        winner = margin >= 0 ? i : j;
        ending = 'Stoppage';
        if (i === 0) highlights.push(`Round ${last} · Stoppage in favour of ${field[winner].name}.`);
        break;
      }
      let votes = 0;
      for (const k of rounds) {
        const given = margin + (rng() - 0.5) * 10 > 0;
        if (given) votes++;
        judges[k] += given ? 1 : -1;
      }
      if (i === 0) highlights.push(`Round ${last} · ${votes} of 3 judges scored it for ${a.name}.`);
    }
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
  return { headline, detail, performance, highlights, stats, results };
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
