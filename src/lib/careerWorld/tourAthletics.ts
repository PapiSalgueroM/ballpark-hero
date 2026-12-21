import { stageTactic, type TourStage } from './tourRounds';
import { keyedRng } from '../keyedRng';
import type { Entrant, EventContext, EventResult, SportFormat } from './format';

const meets = [
  { name: 'Fenbridge Track Meet', wind: -0.7, heat: 0.1, wet: 0.15 },
  { name: 'Saltwood Stadium Cup', wind: 2.4, heat: 0.2, wet: 0 },
  { name: 'Sunfen Summer Meet', wind: 0.8, heat: 1.0, wet: 0 },
  { name: 'Linden Vale Track Meet', wind: 0.1, heat: 0.45, wet: 0.8 },
  { name: 'Ridgewater Invitational', wind: -1.2, heat: 0.3, wet: 0.1 },
  { name: 'Larkspur Circuit Final', wind: 1.1, heat: 0.5, wet: 0.05 },
];
type Meet = typeof meets[number];
type Event = '100 m sprint' | '1500 m middle distance' | 'Long jump';
type Discipline = 'sprint' | 'distance' | 'jump';
interface Preparation {
  acceleration: number;
  stamina: number;
  precision: number;
  risk: number;
  recovery: number;
}
interface Attempt {
  mark: number | null;
  wind: number;
}
interface Competitor {
  player: Entrant;
  preparation: Preparation;
  opening: Attempt[];
  final: Attempt[];
  place: number;
  points: number;
}

const meetPoints = [25, 18, 15, 12, 10, 8, 6, 4, 3, 2, 1, 0];
const disciplineOf = (role: string): Discipline => {
  if (role === '1500 m middle distance') return 'distance';
  if (role === 'Long jump') return 'jump';
  return 'sprint';
};
const eventNames: Record<Discipline, Event> = { sprint: '100 m sprint', distance: '1500 m middle distance', jump: 'Long jump' };

const athletePlans = [
  { acceleration: 6, stamina: -4, precision: -2, risk: 0.022, recovery: -0.1 },
  { acceleration: -2, stamina: 6, precision: 1, risk: -0.007, recovery: 0.65 },
  { acceleration: -2, stamina: -1, precision: 7, risk: -0.026, recovery: 0.1 },
];
const managerPlans = [
  { acceleration: -1, stamina: 3, precision: 0, risk: -0.005, recovery: 0.95 },
  { acceleration: 1, stamina: -2, precision: 5, risk: -0.018, recovery: 0.12 },
  { acceleration: 3, stamina: 0, precision: 2, risk: -0.004, recovery: 0.35 },
];

function preparation(player: Entrant, meet: Meet, ctx: EventContext): Preparation {
  const [acceleration, stamina, precision] = player.skills.map(skill => 0.65 * skill + 0.35 * player.rating);
  if (player.id !== 0) return { acceleration, stamina, precision, risk: 0, recovery: 0.25 + (player.id % 3) * 0.15 };
  const plan = (ctx.job === 'athlete' ? athletePlans : managerPlans)[ctx.tactic];
  const heatCamp = ctx.job === 'manager' && ctx.tactic === 0 ? meet.heat * 5 : 0;
  const scouting = ctx.job === 'manager' && ctx.tactic === 2 ? Math.abs(meet.wind) * 2 + meet.wet * 2 : 0;
  return {
    ...plan, acceleration: acceleration + plan.acceleration,
    stamina: stamina + plan.stamina + heatCamp, precision: precision + plan.precision + scouting,
  };
}

function measure(type: Discipline, p: Preparation, meet: Meet, final: boolean, rng: () => number): Attempt {
  const wind = Math.round(10 * (meet.wind + 0.7 * (rng() - 0.5))) / 10;
  const fluctuation = rng() + rng() + rng() - 1.5;
  const fatigue = Math.max(0.04, (final ? 1 : 0.35) * (1 + meet.heat) * (1 - p.recovery));
  if (type === 'jump') {
    const foul = Math.max(0.035, 0.17 + p.risk * 3 + (75 - p.precision) * 0.005 + Math.abs(wind) * 0.013 + meet.wet * 0.035);
    if (rng() < foul) return { mark: null, wind };
    const meters = 7.05 + 0.032 * (p.acceleration - 75) + 0.018 * (p.precision - 75) + 0.009 * (p.stamina - 75)
      + wind * 0.052 + fluctuation * 0.38 - meet.wet * 0.19 - fatigue * 0.095;
    return { mark: Math.floor(Math.max(5.8, Math.min(8.85, meters)) * 100), wind };
  }
  if (type === 'sprint') {
    const falseStart = Math.max(0.001, 0.009 + p.risk * 0.5 + (75 - p.precision) * 0.00035);
    if (rng() < falseStart) return { mark: null, wind };
    const seconds = 10.55 - 0.028 * (p.acceleration - 75) - 0.010 * (p.precision - 75) - 0.006 * (p.stamina - 75)
      - wind * 0.047 + fluctuation * 0.26 + meet.wet * 0.11 + fatigue * 0.055;
    return { mark: Math.round(Math.max(9.65, seconds) * 1000), wind };
  }
  const seconds = 225 - 0.38 * (p.stamina - 75) - 0.19 * (p.acceleration - 75) - 0.20 * (p.precision - 75)
    + Math.abs(wind) * 0.5 + fluctuation * 5 + meet.wet + fatigue * 1.35 + meet.heat * 2.1;
  return { mark: Math.round(Math.max(207, seconds) * 1000), wind };
}

function timeLabel(milliseconds: number): string {
  const centiseconds = Math.ceil(milliseconds / 10);
  const minutes = Math.floor(centiseconds / 6000);
  const seconds = ((centiseconds % 6000) / 100).toFixed(2);
  return minutes ? minutes + ':' + seconds.padStart(5, '0') : seconds + ' s';
}
const label = (type: Discipline, mark: number | null) => {
  if (mark === null) return type === 'jump' ? 'NM' : 'DQ';
  return type === 'jump' ? (mark / 100).toFixed(2) + ' m' : timeLabel(mark);
};
function windLabel(wind: number) {
  return (wind >= 0 ? '+' : '') + wind.toFixed(1) + ' m/s';
}
const bySeed = (a: Entrant, b: Entrant) => b.points - a.points || (b.drawRating ?? b.rating) - (a.drawRating ?? a.rating) || a.id - b.id;
const seedOrder = (a: Competitor, b: Competitor) => bySeed(a.player, b.player);
const heatIndex = (i: number) => i % 4 === 0 || i % 4 === 3 ? 0 : 1;
export function qualifyingField(field: readonly Entrant[]) {
  return [...field].sort(bySeed).map((player, i) => ({ player, heat: heatIndex(i) + 1 }));
}
const legal = (type: Discipline, attempt: Attempt) => attempt.mark !== null && (type === 'distance' || attempt.wind <= 2);
const finalWinner = (competitor: Competitor) => competitor.place === 1 && competitor.final.length > 0;

function marks(entry: Competitor, type: Discipline, final = false): number[] {
  const attempts = final ? entry.final : entry.opening;
  return (type === 'jump' && final ? [...entry.opening, ...attempts] : attempts)
    .flatMap(attempt => attempt.mark === null ? [] : [type === 'jump' ? attempt.mark : -attempt.mark]).sort((a, b) => b - a);
}

function compareMarks(a: number[], b: number[]) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (b[i] ?? -Infinity) - (a[i] ?? -Infinity);
    if (diff) return diff;
  }
  return 0;
}

function compare(a: Entrant, b: Entrant) {
  return b.points - a.points || b.wins - a.wins || (b.log[0] ?? 0) - (a.log[0] ?? 0)
    || (b.log[1] ?? -Infinity) - (a.log[1] ?? -Infinity) || a.id - b.id;
}

function play(ctx: EventContext): EventResult {
  const meet = meets[ctx.round];
  const type = disciplineOf(ctx.role);
  const seed = ctx.rng();
  const field: Competitor[] = ctx.field.map(player => ({
    player, preparation: preparation(player, meet, ctx), opening: [], final: [], place: 0, points: 0,
  })).sort(seedOrder);
  const finalTactic = stageTactic(ctx, 1);
  const attempt = (entry: Competitor, index: number, final: boolean) => {
    const opening = entry.preparation;
    let prep = opening;
    if (final && entry.player.id === 0 && finalTactic !== ctx.tactic) {
      const adjusted = preparation(entry.player, meet, { ...ctx, tactic: finalTactic });
      // Keep half the recovery effect of the qualifying effort.
      prep = { ...adjusted, recovery: (adjusted.recovery + opening.recovery) / 2 };
    }
    return measure(type, prep, meet, final, keyedRng('athletics/' + seed + '/' + entry.player.id + '/' + index));
  };
  const openingOrder = (a: Competitor, b: Competitor) => compareMarks(marks(a, type), marks(b, type)) || seedOrder(a, b);
  let finalists: Competitor[];
  const heat = new Map<number, number>();
  const direct = new Set<number>();
  if (type === 'jump') {
    for (const entry of field) entry.opening = [0, 1, 2].map(index => attempt(entry, index, false));
    finalists = field.filter(entry => marks(entry, type).length > 0).sort(openingOrder).slice(0, 8);
    for (const entry of finalists) entry.final = [3, 4, 5].map(index => attempt(entry, index, true));
  } else {
    const heats: [Competitor[], Competitor[]] = [[], []];
    field.forEach((entry, i) => heats[heatIndex(i)].push(entry));
    for (const entry of field) entry.opening = [attempt(entry, 0, false)];
    heats.forEach((group, i) => group.forEach(e => heat.set(e.player.id, i + 1)));
    const ranked = heats.map(heat => heat.filter(entry => entry.opening[0].mark !== null).sort(openingOrder));
    const automatic = ranked.flatMap(heat => heat.slice(0, 3));
    automatic.forEach(e => direct.add(e.player.id));
    const onTime = ranked.flatMap(heat => heat.slice(3)).sort(openingOrder).slice(0, 8 - automatic.length);
    finalists = [...automatic, ...onTime];
    for (const entry of finalists) entry.final = [attempt(entry, 1, true)];
  }
  const finalOrder = [...finalists]
    .filter(entry => marks(entry, type, true).length > 0)
    .sort((a, b) => compareMarks(marks(a, type, true), marks(b, type, true)) || seedOrder(a, b));
  const eliminated = field.filter(entry => !finalists.includes(entry) && marks(entry, type).length > 0).sort(openingOrder);
  const ordered = [...finalOrder, ...eliminated];
  let place = 1;
  for (let i = 0; i < ordered.length; i++) {
    const entry = ordered[i];
    const prev = ordered[i - 1];
    // Heats and finals are separate races, even if two times are identical.
    const finalStage = i < finalOrder.length;
    const tied = prev && i !== finalOrder.length
      && compareMarks(marks(prev, type, finalStage), marks(entry, type, finalStage)) === 0;
    if (!tied) place = i + 1;
    entry.place = place;
    entry.points = meetPoints[place - 1] ?? 0;
  }

  const user = field.find(entry => entry.player.id === 0)!;
  const getBest = (entry: Competitor): Attempt => {
    const candidates = type === 'jump' ? [...entry.opening, ...entry.final] : entry.final.length ? entry.final : entry.opening;
    return candidates.reduce((best, current) => {
      if (current.mark === null) return best;
      if (best.mark === null || (type === 'jump' ? current.mark > best.mark : current.mark < best.mark)) return current;
      return best;
    });
  };
  const best = getBest(user);
  const userQualified = finalists.includes(user);
  const marksText = (attempts: Attempt[]) => attempts.map(a => label(type, a.mark)).join(' / ');
  const describe = (a: Attempt) => label(type, a.mark) + (type === 'distance' ? '' : ' · ' + windLabel(a.wind));
  const board = (entries: Competitor[], final: boolean) => entries.map(entry => {
    const result = marks(entry, type, final)[0];
    const value = label(type, result === undefined ? null : Math.abs(result));
    const tag = final ? '' : direct.has(entry.player.id) ? ' · Auto' : finalists.includes(entry) ? type === 'jump' ? ' · Q' : ' · Time' : '';
    return (!final && type !== 'jump' ? 'H' + heat.get(entry.player.id) + ' · ' : '') + entry.player.name + ' · ' + value + tag;
  });
  const qualifying = [...field].sort(openingOrder);
  const qualifyBy = type === 'jump' ? 'Top eight' : direct.has(0) ? 'Automatic' : 'On time';
  const details = (attempts: Attempt[], offset: number) => attempts.map((a, i) => ({
    label: type === 'jump' ? 'Jump ' + (i + 1 + offset) : offset ? 'Final' : 'Heat ' + heat.get(0),
    value: describe(a) + (a.mark !== null && !legal(type, a) ? ' · Assisted' : ''),
  }));
  const leader = [...finalists].sort(openingOrder)[0];
  const stages: TourStage[] = [{
    title: type === 'jump' ? 'Opening jumps' : 'Heat ' + heat.get(0), tactic: ctx.tactic,
    summary: userQualified ? 'Qualified · ' + qualifyBy : 'Eliminated in qualifying',
    field: board(qualifying, false), stats: details(user.opening, 0),
    next: userQualified ? (type === 'jump' ? 'Leading qualifier' : 'Fastest qualifier')
      + ' · ' + leader.player.name + ' · ' + label(type, Math.abs(marks(leader, type)[0]))
      + (type === 'jump' ? '. Opening marks carry into the final.' : '. The final starts from scratch.') : undefined,
  }];
  if (userQualified) stages.push({
    title: type === 'jump' ? 'Final jumps' : 'Final', tactic: finalTactic,
    summary: user.place ? 'Place ' + user.place + ' · ' + label(type, best.mark) : 'No valid mark',
    stats: details(user.final, user.opening.length),
    field: board([...finalists].sort((a, b) => compareMarks(marks(a, type, true), marks(b, type, true)) || seedOrder(a, b)), true),
  });
  const recordText = best.mark === null ? 'No legal mark' : legal(type, best) ? 'Eligible mark' : 'Wind-assisted';
  return {
    stages,
    results: field.map(entry => {
      const bestLegal = [...entry.opening, ...entry.final].filter(a => legal(type, a)).map(a => a.mark! * (type === 'jump' ? 1 : -1));
      const best = Math.max(entry.player.log[1] ?? -Infinity, ...bestLegal);
      const podiums = (entry.player.log[0] ?? 0) + Number(entry.place > 0 && entry.place <= 3 && entry.final.length > 0);
      return {
        id: entry.player.id, points: entry.points, win: finalWinner(entry), mark: label(type, getBest(entry).mark),
        log: Number.isFinite(best) ? [podiums, best] : [podiums],
      };
    }),
    headline: finalWinner(user) ? meet.name + ' winner' : user.place ? 'Place ' + user.place + ' at ' + meet.name : 'No mark at ' + meet.name,
    detail: athletics.plans[ctx.job][ctx.tactic].name + ' in the ' + eventNames[type] + '. ' + (userQualified ? 'Reached the final.' : 'Eliminated in qualifying.'),
    stats: [
      { label: type === 'jump' ? 'Best jump' : 'Result', value: label(type, best.mark) },
      { label: 'Qualification', value: userQualified ? 'Finalist' : 'Eliminated' },
      { label: 'Opening marks', value: marksText(user.opening) },
      ...(type === 'distance' ? [] : [{ label: 'Wind at result', value: windLabel(best.wind) }, { label: 'Record eligibility', value: recordText }]),
    ],
    highlights: [
      ...(userQualified ? ['Final ' + (type === 'jump' ? 'attempts' : 'time') + ' · ' + marksText(user.final)] : ['Qualifying · ' + marksText(user.opening)]),
      ...(finalOrder.length ? [finalOrder[0].player.name + ' led the field with ' + label(type, getBest(finalOrder[0]).mark) + '.'] : []),
    ],
    performance: user.place ? Math.max(30, 100 - (user.place - 1) * 6) : 23,
  };
}

export const athletics: SportFormat = {
  id: 'athletics', name: 'Athletics', athlete: 'Track and field athlete', manager: 'Federation director',
  competition: 'Fictional Larkspur Athletics Circuit',
  rules: 'Choose one discipline for your career. The 100 m and 1500 m run two heats. The first three in each heat and fastest remaining runners fill the eight-place final. Long jump gives everyone three attempts, then three more to the best eight. Long jump ties compare the next-best attempts. A tie at a qualifying cutoff uses entry seed. Finalists with a mark rank first. First to eleventh earn 25, 18, 15, 12, 10, 8, 6, 4, 3, 2 and 1 point respectively. Exact ties earn the same placing points. Wind over +2.0 m/s counts for meet placing but is excluded from 100 m and long jump records. Season ties use meet wins, podiums, best eligible mark and entry order.',
  roles: ['100 m sprint', '1500 m middle distance', 'Long jump'],
  skills: ['Acceleration', 'Endurance', 'Technique'],
  traits: ['Fast first strides', 'Closing reserve', 'Precise execution'],
  plans: {
    athlete: [
      { name: 'Attack the opening', description: 'Commit to a fast opening or an aggressive run-up. Risk a false start or foul and leave less in reserve.' },
      { name: 'Save the finish', description: 'Start more conservatively and hold energy for later. A slower opening can make qualification harder.' },
      { name: 'Prioritise technique', description: 'Focus on timing and repeatability. Cut fouls and false starts, with a little less acceleration.' },
    ],
    manager: [
      { name: 'Book an acclimatisation camp', description: 'Give staff time for heat adaptation and recovery between rounds. Accept a lighter speed programme.' },
      { name: 'Send a technique coach', description: 'Use staff time on the start, stride or board. Cleaner execution costs some endurance preparation.' },
      { name: 'Scout venue conditions', description: 'Assign staff to test wind and wet surfaces. Adapt the warm-up and starting cues for the venue.' },
    ],
  },
  calendar: meets.map(meet => meet.name),
  field: [
    { name: 'Lina Fen', team: 'Larkspur Federation', rating: 77 },
    { name: 'Ayo Merrow', team: 'North Coast Federation', rating: 85 },
    { name: 'Nika Valev', team: 'Red Ridge Athletics', rating: 83 },
    { name: 'Soren Ibarra', team: 'Dales Federation', rating: 82 },
    { name: 'Zola Emmen', team: 'Silverplain Athletics', rating: 81 },
    { name: 'Alba Kiren', team: 'Pine Coast Federation', rating: 80 },
    { name: 'Daichi Sorel', team: 'West Valley Athletics', rating: 79 },
    { name: 'Mika Varela', team: 'Stonewater Federation', rating: 78 },
    { name: 'Tari Alder', team: 'Eastwood Federation', rating: 78 },
    { name: 'Reina Arcos', team: 'Greyland Athletics', rating: 77 },
    { name: 'Stefan Nael', team: 'Goldfen Federation', rating: 75 },
    { name: 'Ezra Qadir', team: 'Sunbrook Athletics', rating: 74 },
  ],
  pointsLabel: 'Meet points',
  preview: ctx => {
    const meet = meets[ctx.round];
    const type = disciplineOf(ctx.role);
    return eventNames[type] + ' · ' + (type === 'jump' ? 'Three qualifying attempts.' : 'Two heats and a final.') + ' '
      + (meet.heat >= 0.75 ? 'Heat makes recovery especially important. ' : meet.wet >= 0.5 ? 'A wet surface rewards cleaner execution. ' : '')
      + 'Forecast wind ' + windLabel(meet.wind) + (type !== 'distance' && meet.wind > 2 ? '. Marks above the wind limit are ineligible for records.' : '.');
  },
  play,
  compare,
};
