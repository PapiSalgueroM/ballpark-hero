import type { World } from './engine';
import type { Discipline, Job, SportFormat, Triple } from './format';

export interface Garage {
  setup: [number, number];
  secondCall: number | null;
  levels: Triple<number>;
  project: { index: number; ready: number } | null;
}

export type GarageAction =
  | { type: 'setup'; car: number; index: number }
  | { type: 'pit'; index: number | null }
  | { type: 'project'; index: number };

export interface CarReport {
  grid: number;
  out: number;
  call: number;
  setup: number;
  base: number;
  bonus: number;
  service: string;
  attributes: Triple<number>;
}

export const isRace = (sport: Discipline) => sport === 'f1' || sport === 'nascar';
export const emptyGarage = (): Garage => ({ setup: [0, 0], secondCall: null, levels: [0, 0, 0], project: null });
const option = (n: number) => Number.isInteger(n) && n >= 0 && n <= 2;
const triple = (a: number[]) => Array.isArray(a) && a.length === 3 && a.every(option);

export const setups = [
  { name: 'Balanced', effects: [0, 0, 0] },
  { name: 'Qualifying trim', effects: [5, -5, -2] },
  { name: 'Long run', effects: [-4, 5, 1] },
];
export const calls = (sport: Discipline) => sport === 'f1'
  ? ['Softs · early stop', 'Mediums · react to conditions', 'Hards · long first stint']
  : ['Fight for stages · four tyres', 'Short pit · two tyres', 'Draft · fuel only'];
export function leadStrategies(sport: Discipline) {
  const descriptions = sport === 'f1' ? [
    'Attack traffic early. High wear hurts and showers can force another stop.',
    'Keep a flexible pit window for rain or a safety car.',
    'Limit tyre wear and attack late. Harder to pass on street circuits.',
  ] : [
    'Prioritise stage points and fresh tyres at the cost of a longer stop.',
    'Trade stage points for a faster stop and track position.',
    'Skip tyres for a quick stop. Running with a teammate can help in the draft.',
  ];
  return calls(sport).map((name, i) => ({ name, description: descriptions[i] }));
}

export function secondCall(sport: Discipline, tactic: number, garage?: Garage) {
  return garage?.secondCall ?? (sport === 'f1' ? 2 - tactic : tactic === 1 ? 0 : tactic);
}

export function projects(sport: Discipline) {
  return sport === 'f1' ? ['Low-drag floor', 'Suspension geometry', 'Brake balance']
    : ['Aero balance', 'Spring package', 'Restart gearing'];
}

export function projectQuote(w: World, f: SportFormat, index: number) {
  const garage = w.garage ?? emptyGarage();
  const rank = garage.levels[index];
  const cash = w.job === 'manager' ? 2500 + 1500 * rank : 0;
  const xp = w.job === 'athlete' ? 65 + 50 * rank : 0;
  const ready = w.events.length + 2; // zero-based first weekend using the new parts
  const reason = rank >= 2 ? 'Fully developed' : garage.project ? 'Workshop occupied'
    : ready >= f.calendar.length ? 'Too late this season'
    : w.resources < cash ? 'Insufficient funds' : w.xp < xp ? 'Need more XP' : null;
  return { rank, cash, xp, ready, reason };
}

export function garageAction(w: World, f: SportFormat, action: GarageAction): World {
  if (!isRace(w.sport)) return w;
  const garage = w.garage ?? emptyGarage();
  if (action.type === 'pit') {
    if (w.job !== 'manager' || (action.index !== null && !option(action.index)) || garage.secondCall === action.index) return w;
    return { ...w, garage: { ...garage, secondCall: action.index } };
  }
  const index = action.index;
  if (!option(index)) return w;
  if (action.type === 'setup') {
    const car = action.car;
    if ((car !== 0 && !(car === 1 && w.job === 'manager')) || garage.setup[car] === index) return w;
    const setup: Garage['setup'] = [...garage.setup];
    setup[car] = index;
    return { ...w, garage: { ...garage, setup } };
  }
  const { cash, xp, ready, reason } = projectQuote(w, f, index);
  if (reason) return w;
  const cost = xp ? xp + ' XP' : '$' + cash.toLocaleString('en-US');
  const note = 'S' + w.season + ' · ' + projects(w.sport)[index] + ' ordered for ' + f.calendar[ready] + ' · -' + cost;
  return { ...w, resources: w.resources - cash, xp: w.xp - xp, ledger: [note, ...w.ledger].slice(0, 60),
    garage: { ...garage, project: { index, ready } } };
}

export function finishProject(garage: Garage, played: number): Garage {
  if (!garage.project || garage.project.ready !== played) return garage;
  const levels: Garage['levels'] = [...garage.levels];
  levels[garage.project.index]++;
  return { ...garage, levels, project: null };
}

export function nextGarage(garage: Garage): Garage {
  const [a, b, c] = garage.levels;
  return { ...emptyGarage(), levels: [Math.floor(a / 2), Math.floor(b / 2), Math.floor(c / 2)] };
}

export function carAttributes(base: Triple<number>, garage: Garage | undefined, car: number): Triple<number> {
  if (!garage || car > 1) return base;
  const effects = setups[garage.setup[car]].effects;
  const tune = (i: number) => base[i] + effects[i] + garage.levels[i] * 3;
  return [tune(0), tune(1), tune(2)];
}

export function validGarage(g: Garage, f: SportFormat, job: Job, played: number) {
  if (!isRace(f.id) || !g || !Array.isArray(g.setup) || g.setup.length !== 2 || !g.setup.every(option)
    || !triple(g.levels) || (g.secondCall !== null && !option(g.secondCall))
    || (job === 'athlete' && (g.secondCall !== null || g.setup[1] !== 0))) return false;
  const p = g.project;
  return p === null || (option(p.index) && g.levels[p.index] < 2 && Number.isInteger(p.ready)
    && p.ready >= 2 && p.ready > played && p.ready <= played + 2 && p.ready < f.calendar.length);
}

export function validRaceReport(pair: CarReport[], f: SportFormat) {
  const within = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
  return isRace(f.id) && Array.isArray(pair) && pair.length === 2 && pair[0].grid !== pair[1].grid
    && pair.every(p => within(p.grid, f.field.length) && p.grid > 0 && within(p.out, 1000)
      && option(p.call) && option(p.setup) && within(p.base, 55) && within(p.bonus, 30)
      && typeof p.service === 'string' && !!p.service && Array.isArray(p.attributes) && p.attributes.length === 3
      && p.attributes.every(n => within(n, 130)));
}

// Race points stay separate from the stock series' late-season reseeding.
export function teammateRecord(events: World['events']) {
  const reports = events.flatMap(e => e.cars ? [{ cars: e.cars, marks: e.marks }] : []);
  const driver = (i: number) => {
    let poles = 0, qualifiedAhead = 0, classifiedAhead = 0, wins = 0, topFive = 0, retirements = 0, points = 0, gain = 0;
    for (const { cars, marks } of reports) {
      const c = cars[i];
      const finish = Number(marks[i].split('P')[1]);
      poles += Number(c.grid === 1);
      qualifiedAhead += Number(c.grid < cars[1 - i].grid);
      classifiedAhead += Number(finish < Number(marks[1 - i].split('P')[1]));
      wins += Number(!c.out && finish === 1);
      topFive += Number(!c.out && finish <= 5);
      retirements += Number(!!c.out);
      points += c.base + c.bonus;
      if (!c.out) gain += c.grid - finish;
    }
    return { poles, qualifiedAhead, classifiedAhead, wins, topFive, retirements, points, gain };
  };
  return { count: reports.length, drivers: [driver(0), driver(1)] };
}
