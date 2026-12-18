import { venue } from './raceOrders';
import { carAttributes, secondCall, type CarReport } from './garage';
import type { Entrant, EventContext, EventResult, ResultLine, SportFormat } from './format';
import { grandPrixGrid, grandPrixTour, stockGrid, stockTour, type Track } from './racingCalendar';

const gpPoints = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const chaseSeeds = [2100, 2075, 2065, 2060, 2055, 2050, 2045, 2040, 2035, 2030, 2025, 2020, 2015, 2010, 2005, 2000];
const cutRound = 25; // 26 regular races, then ten with no eliminations
const gpRoles = ['One-lap specialist', 'Tyre whisperer', 'Wet-weather specialist'];
const stockRoles = ['Road racer', 'Short oval specialist', 'Draft specialist'];
type Preview = Parameters<SportFormat['preview']>[0];

function conditions(track: Track, ctx: Preview) {
  // Forecast is available before the choice, independent of the random race events.
  const climate = (ctx.season * 11 + ctx.round * 7 + Math.floor(ctx.round / 4)) % 17;
  const damp = climate < 3;
  const hot = climate >= 12;
  const rain = damp && (!track.stages || track.kind === 'road course');
  const weather = rain ? 'showers mid-race' : damp ? 'dry after rain delay' : hot ? 'hot' : 'cool and dry';
  const wear = Math.min(3, track.wear + Number(hot));
  const traffic = track.kind === 'street' || track.kind === 'short oval';
  const pack = track.kind === 'superspeedway';
  const brief = `${track.kind} · ${track.laps} laps · ${weather} · ${['', 'low', 'medium', 'high'][wear]} wear`;
  return { rain, wear, pack, traffic, brief };
}

function preview(track: Track, ctx: Preview) {
  const c = conditions(track, ctx);
  const hint = track.stages
    ? c.pack ? 'Stay together in the draft.' : c.wear === 3 ? 'Four fresh tyres help on long runs.' : 'A quick stop can buy track position.'
    : c.rain ? 'Watch the crossover to intermediates.' : c.traffic ? 'Passing is hard here.' : 'Fresh tyres open up passing chances.';
  const teammate = ctx.field[1];
  let target = `${teammate.name} has ${teammate.points} points.`;
  if (track.stages && ctx.round > cutRound) {
    target = ctx.field[0].log[0] ? `Chase seed ${ctx.field[0].log[0]}.` : 'Racing for 17th or lower.';
  } else if (track.stages && ctx.round >= 20) {
    const cutoff = [...ctx.field].sort(compare)[15];
    const margin = ctx.field[0].points - cutoff.points;
    target = margin ? `${Math.abs(margin)} points ${margin > 0 ? 'above' : 'below'} the Chase cut before race ${ctx.round + 1}.`
      : 'Level on points with 16th. Race finishes break ties.';
  }
  return `${c.brief}. ${hint} ${target}`;
}

// log[0] stores the Chase seed (zero outside the Chase). The remaining counters
// are race finishes by place. A Sprint win or stage win is never a race win.
function compare(a: Entrant, b: Entrant) {
  const gap = Number(!!b.log[0]) - Number(!!a.log[0]) || b.points - a.points || b.wins - a.wins;
  if (gap) return gap;
  for (let place = 2; place < Math.max(a.log.length, b.log.length); place++) {
    const difference = (b.log[place] ?? 0) - (a.log[place] ?? 0);
    if (difference) return difference;
  }
  return a.id - b.id;
}

interface Car {
  driver: Entrant;
  grid: number;
  time: number; // relative seconds, lower is faster
  out: number; // retirement lap, zero if running
  finish: number;
  bonus: number;
  base: number;
  splits: number[];
  stop: string;
  call: number;
  pitLap: number;
  wait: number;
  pace: number;
  care: number;
  craft: number;
}

function order(cars: Car[]) {
  return [...cars].sort((a, b) => (b.out || Number.MAX_SAFE_INTEGER) - (a.out || Number.MAX_SAFE_INTEGER)
    || a.time - b.time || a.driver.id - b.driver.id);
}

function carPace(driver: Entrant, ctx: Preview, track: Track, c: ReturnType<typeof conditions>) {
  const stock = !!track.stages;
  const speciality = driver.id === 0 && ctx.job === 'athlete' ? (stock ? stockRoles : gpRoles).indexOf(ctx.role) : -1;
  const fits = stock && (speciality === 0 && track.kind === 'road course'
    || speciality === 1 && c.traffic || speciality === 2 && c.pack);
  const attribute = (i: number) => driver.rating * 0.45 + driver.skills[i] * 0.55 + (fits ? 4 : 0);
  const [pace, care, craft] = carAttributes([
    attribute(0), attribute(1) + Number(!stock && speciality === 1) * 5,
    attribute(2) + Number(!stock && speciality === 2 && c.rain) * 12,
  ], ctx.garage, driver.id);
  return { pace, care, craft, qualifyingBonus: Number(!stock && speciality === 0) * 6 };
}

export function garagePreview(f: SportFormat, ctx: Preview) {
  const track = (f.id === 'f1' ? grandPrixTour : stockTour)[ctx.round];
  const c = conditions(track, ctx);
  const cars = ctx.field.slice(0, 2).map(driver => carPace(driver, ctx, track, c));
  return { cars, brief: c.brief };
}

function startGrid(track: Track, ctx: EventContext, c: ReturnType<typeof conditions>): Car[] {
  const { rng, job, tactic } = ctx;
  const stock = !!track.stages;
  const expected = stock
    ? (c.pack ? 2 : c.wear === 3 ? 0 : 1)
    : (c.rain ? 1 : c.traffic && c.wear < 3 ? 0 : 2);
  const cut = stock && ctx.round >= 20 && ctx.round <= cutRound ? [...ctx.field].sort(compare)[15].points : null;
  const cars = ctx.field.map((driver): Car => {
    const { id, rating } = driver;
    const human = id === 0 && job === 'athlete';
    const team = id < 2 && job === 'manager';
    const pick = rng();
    // Stronger crews more often read the tyre window correctly. A forecast
    // shower is the clearest signal to hold off fitting a second dry compound.
    const read = c.rain ? .87 : Math.min(.79, .54 + (rating - 75) * .012);
    let call = pick < read ? expected : (expected + (pick < (1 + read) / 2 ? 1 : 2)) % 3;
    // A car near the cutoff is more likely to take the stage points it can
    // secure now, even if that means sacrificing late track position.
    if (cut !== null && Math.abs(driver.points - cut) <= 25 && pick < .72) call = 0;
    if (team || human) call = tactic;
    if (team && id === 1) call = secondCall(stock ? 'nascar' : 'f1', tactic, ctx.garage);
    const { pace, care, craft, qualifyingBonus } = carPace(driver, ctx, track, c);
    const qualifying = pace * .75 + craft * .25 + (rng() + rng() - 1) * (stock ? 23 : 14)
      + qualifyingBonus;
    return { driver, call, pace, care, craft, time: -qualifying, grid: 0, out: 0, base: 0, bonus: 0,
      finish: 0, splits: [], stop: '', pitLap: 0, wait: 0 };
  });
  order(cars).forEach((car, i) => { car.grid = i + 1; });
  return cars;
}

function applyOrders(cars: Car[], ctx: EventContext, step: number) {
  const next = ctx.raceOrders?.[step];
  if (!next) return;
  if (!cars[0].out) cars[0].call = next.lead;
  if (ctx.job === 'manager' && !cars[1].out && next.second !== undefined) cars[1].call = next.second;
}

function grandPrix(cars: Car[], track: Track, ctx: EventContext, c: ReturnType<typeof conditions>, atWindow = false) {
  applyOrders(cars, ctx, 0);
  const { rng } = ctx;
  if (track.sprint) {
    // Separate Sprint shootout and short run. GP grid remains the independent
    // qualifying order recorded in startGrid.
    cars.forEach(car => {
      const shootout = car.pace + (rng() + rng() - 1) * 18;
      car.time = -shootout * .4 - car.craft * .4 - car.pace * .2 + (rng() - .5) * 17;
    });
    order(cars).forEach((car, i) => {
      car.splits.push(i + 1);
      car.bonus = Math.max(0, 8 - i);
    });
  }

  const yellow = rng() < (c.traffic || c.rain ? .55 : .23);
  const windowLap = Math.round(track.laps * (.4 + rng() * .1));
  const neutral = c.rain || yellow;
  for (const car of cars) {
    const early = car.call === 0;
    const long = car.call === 2;
    const push = early ? 1 : long ? -1 : 0;
    const driving = ctx.job === 'athlete' && car.driver.id === 0;
    const risk = .065 + .022 * push + (c.rain ? .042 : 0) + (82 - car.craft) * .001
      + (driving ? (early ? .018 : long ? 0 : -.016) : 0);
    const trouble = rng();
    const failureLap = Math.ceil(track.laps * (.06 + .80 * rng()));
    car.out = trouble < risk ? failureLap : 0;
    // Treat a race as two timed stints with separate grid, traffic and wear costs.
    // The cover call reacts to a neutralisation. An early stop leaves the car
    // exposed to a second stop if rain arrives after switching to hard tyres.
    car.pitLap = Math.round(track.laps * (early ? .33 : long ? .58 : .45));
    if (neutral && !early) car.pitLap = windowLap + Number(long);
    const rebox = c.rain && early;
    const pitLoss = yellow && !early ? 12 : 20;
    const open = early ? 'soft' : long ? 'hard' : 'medium';
    const close = c.rain ? 'intermediate' : long ? 'medium' : 'hard';
    const madeStop = !car.out || car.out > car.pitLap;
    car.stop = !madeStop ? 'Out before the first stop'
      : `Lap ${car.pitLap} · ${open} to ${rebox ? 'hard' : close}`;
    if (rebox && (!car.out || car.out > windowLap)) car.stop += `, lap ${windowLap} to intermediate`;
    const charge = c.traffic ? (early ? -8 : long ? 5 : 0) : (early ? -2 : long ? -3 : 0);
    // Drivers can commit all their charge to the chosen phase. Automated
    // drivers keep some in reserve in case they have to defend a position.
    const deployment = early ? (c.traffic ? -4 : -1) : long ? (c.traffic ? 1 : -3) : 0;
    if (driving && !car.out) {
      car.stop += early ? ', battery used at the start' : long ? ', battery saved for the finish' : ', steady pace';
    }
    const degradation = (c.wear - 1) * (early ? 7 : long ? 0 : 3) * Math.max(.4, (115 - car.care) / 35);
    const weatherCost = c.rain ? (long ? 4 : 0) + (86 - car.craft) * .6 : 0;
    const speed = car.pace * .38 + car.craft * .35 + car.care * .27;
    const gap = (car.grid - 1) * (c.traffic ? .78 : .32);
    const opening = rng(), closing = rng();
    const noise = (opening + closing - 1) * 24;
    const radio = ctx.raceOrders?.[1];
    const instruction = car.driver.id === 0 ? radio?.lead : car.driver.id === 1 ? radio?.second : undefined;
    const attack = instruction === 0;
    const save = instruction === 2;
    const penalty = rng() < (attack ? .21 : .04) ? 5 : 0;
    const serviceTime = rng() * 1.8;
    // Time at the radio call includes the first noise draw only. No later
    // failures, stops or penalties are visible in the timing tower.
    if (atWindow) {
      if (car.out > Math.floor(track.laps * .30)) car.out = 0;
      car.time = gap + (90 - speed) * .525 + charge * .5 + degradation * .25 + (opening - .5) * 24;
      continue;
    }
    if (attack && madeStop) car.stop += ', hot out-lap';
    if (save && madeStop) car.stop += ', managed tyre wear';
    const adjustment = !madeStop ? 0 : attack ? (c.traffic ? -4 : -2) + (c.wear - 1) * 1.4
      : save ? 3 - degradation * .55 : 0;
    if (penalty && !car.out) car.stop += ', 5s track limits penalty';
    car.time = gap + (90 - speed) * 1.75 + charge + degradation + weatherCost + noise + deployment * (driving ? 1 : .65)
      + pitLoss + (rebox ? (yellow ? 12 : 20) : 0) + serviceTime + penalty + adjustment;
  }

  if (atWindow) return '';
  // One pit box per constructor. The second car can lose time in a double stack.
  for (let i = 0; i < cars.length; i += 2) {
    const [first, second] = [cars[i], cars[i + 1]].sort((a, b) => a.grid - b.grid);
    const sameLap = first.pitLap === second.pitLap;
    if (!sameLap || first.out && first.out <= first.pitLap || second.out && second.out <= second.pitLap) continue;
    const separation = (second.grid - first.grid) * (yellow ? .28 : .72);
    second.wait = Math.max(0, 3.2 - separation);
    second.time += second.wait;
  }
  return `${yellow ? `Safety car on lap ${windowLap}.` : 'No safety car.'} ${c.rain
    ? `Showers reached the circuit on lap ${windowLap}.` : 'Dry to the flag.'}`;
}

function stockRace(cars: Car[], track: Track, ctx: EventContext, c: ReturnType<typeof conditions>, stopAfter?: number) {
  const { rng } = ctx;
  const stages = track.stages!;
  const road = track.kind === 'road course';
  const yellow = rng() < (c.pack ? .68 : c.traffic ? .52 : .32);
  const stopLap = Math.round(track.laps * (1 - .54 / stages));
  const incident = Math.floor((.45 + rng() * .41) * track.laps);
  const response = cars.map(() => rng()); // same incident draw for a replay with a different tactic
  for (const car of cars) car.time = car.grid * .17;
  for (let stage = 1; stage <= stages; stage++) {
    applyOrders(cars, ctx, stage - 1);
    const last = stage === stages;
    const endLap = Math.round(track.laps * stage / stages);
    const previousLap = Math.round(track.laps * (stage - 1) / stages);
    // Decide draft pairs from the same timing line, before advancing either car.
    const pair = cars.map((car, i) => {
      const mate = cars[i ^ 1];
      return car.call === 2 && mate.call === 2 && !mate.out && !car.out && Math.abs(car.time - mate.time) < 5;
    });
    for (const car of cars) {
      const { call, craft, care, pace } = car;
      const bank = call === 0, short = call === 1;
      const outRoll = rng(), loss = rng(), noise = rng() + rng() - 1, fuel = rng();
      if (car.out) continue;
      const risk = (c.pack ? .19 : c.traffic ? .115 : .085) + (bank ? .025 : short ? 0 : -.01);
      if (outRoll < risk / stages) car.out = previousLap + 1 + Math.floor((endLap - previousLap) * loss);
      const paired = pair[car.driver.id];
      const wreck = paired && c.pack && previousLap < incident && incident <= endLap
        && response[car.driver.id & ~1] < .085;
      if (wreck) car.out = Math.min(car.out || incident, incident);
      if (car.out) {
        car.stop = wreck && car.out === incident ? 'Caught in a drafting collision' : 'Out before final service';
        if (!last) continue;
      }
      const ability = pace * .32 + care * .28 + craft * .4;
      car.time += (86 - ability) * (c.pack ? .19 : .38) + noise * (c.pack ? 14 : 12);
      if (c.rain && endLap >= track.laps / 2) car.time += (86 - craft) * .2;
      if (paired) car.time -= c.pack ? 3.5 : .9;
      const driving = ctx.job === 'athlete' && car.driver.id === 0;
      if (driving) {
        // An inside line helps on tight restarts. Lifting in the draft cuts
        // fuel use in a pack but loses pace when the field spreads out.
        if (short) car.time += c.traffic ? -2.5 : 0;
        if (call === 2) car.time += c.pack ? -1.5 : .5;
      }
      if (!last) {
        car.time += bank ? -3 : short ? 2.1 : .6;
        continue;
      }

      // Final green-flag service. A late caution compresses the field, removing
      // part of a short stop's advantage and rewarding fresh tyres on restart.
      const rubber = bank ? 'four tyres' : short ? 'two tyres' : 'fuel only';
      const serviceLap = stopLap - (short ? Math.ceil(track.laps * .035) : 0);
      if (!car.out || car.out > serviceLap) {
        car.stop = `Lap ${serviceLap} · ${rubber}${paired ? ', teammate tow' : ''}`;
        if (driving) car.stop += bank ? ', pushed for stages' : short ? ', held the inside' : ', saved fuel';
        if (wreck && car.out === incident) car.stop += ', drafting collision';
      }
      const stopLoss = bank ? 12 : short ? 7 : 5;
      const fade = (c.wear - 1) * (bank ? 0 : short ? 4 : 7) * Math.max(.45, (119 - care) / 38);
      if (yellow) car.time *= .55;
      car.time += stopLoss * (yellow ? .5 : 1) + fade + (short ? (road ? -5 : -2) : 0);
      if (!yellow && !car.out && fuel < (bank ? .15 : short ? .06 : driving ? 0 : .01)) {
        car.time += 17;
        car.stop += ', late fuel splash';
      }
      if (yellow) car.time += (82 - craft) * .15 - Number(bank) * 3;
    }
    if (last) break;
    order(cars).forEach((car, i) => {
      if (car.out) return;
      car.bonus += Math.max(0, 10 - i);
      car.splits.push(i + 1);
      // Oval stage caution regroups the pack. Road courses stay green.
      if (stage !== stopAfter) car.time = (road ? .55 : .18) * i;
    });
    if (stage === stopAfter) return '';
  }
  const crossover = c.rain ? 'The field changed to wet tyres at halfway. ' : '';
  return crossover + (yellow ? `Late caution with ${Math.ceil(track.laps * .04)} laps left. The field bunched for the restart.`
    : 'The last run stayed green. Fuel mileage mattered.');
}

// Checkpoints store only the calls. Rebuild timing from the contest seed so
// replaying a race cannot produce a different grid or award stage points twice.
export function timingTower(sport: 'f1' | 'nascar', ctx: EventContext) {
  const track = venue(sport, ctx.round);
  const step = ctx.raceOrders!.length;
  const c = conditions(track, ctx);
  const cars = startGrid(track, ctx, c);
  if (step && track.stages) stockRace(cars, track, ctx, c, step);
  else if (step) grandPrix(cars, track, ctx, c, true);
  const sorted = order(cars);
  const lap = !step ? 0 : track.stages ? Math.round(track.laps * step / track.stages) : Math.floor(track.laps * .30);
  const rows = sorted.map((car, i) => ({
    id: car.driver.id, name: car.driver.name, team: car.driver.team, position: i + 1, grid: car.grid,
    out: car.out, gap: step && !car.out ? car.time - sorted[0].time : 0, points: car.bonus,
    startCall: car.call,
  }));
  return { rows, lap, step, track, brief: c.brief };
}

function classify(cars: Car[], stock: boolean, round: number): ResultLine[] {
  const classified = order(cars);
  classified.forEach((car, i) => {
    car.finish = i + 1;
    car.base = stock ? (i === 0 ? 55 : Math.max(1, 36 - i)) : car.out ? 0 : gpPoints[i] ?? 0;
  });
  const results: ResultLine[] = cars.map(({ driver, base, bonus, finish, out }) => {
    const log: number[] = driver.log.length ? driver.log.slice() : Array(cars.length + 1).fill(0);
    if (!out || stock) log[finish] = (log[finish] ?? 0) + 1;
    return { id: driver.id, points: base + bonus, win: finish === 1 && !out,
      mark: out ? `DNF P${finish}` : `P${finish}`, log };
  });
  if (stock && round === cutRound) {
    // Add race 26 including stage points before deciding the 16th seat.
    // Return only the net change so the common ledger cannot add the race twice.
    const regular = cars.map(({ driver }, i) => ({
      ...driver, points: driver.points + results[i].points,
      wins: driver.wins + Number(results[i].win), log: results[i].log,
    })).sort(compare);
    chaseSeeds.forEach((points, i) => {
      const id = regular[i].id;
      results[id].eventPoints = results[id].points;
      results[id].points = points - cars[id].driver.points;
      results[id].log[0] = i + 1;
    });
  }
  return results;
}

function play(track: Track, ctx: EventContext): EventResult {
  const c = conditions(track, ctx);
  const stock = !!track.stages;
  const cars = startGrid(track, ctx, c);
  const control = stock ? stockRace(cars, track, ctx, c) : grandPrix(cars, track, ctx, c);
  const results = classify(cars, stock, ctx.round);
  const [car, mate] = cars;
  const points = (r: Car) => r.base + r.bonus;
  const mark = (r: Car) => results[r.driver.id].mark;
  const stops = (r: Car) => r.stop + (r.wait ? `, queued ${r.wait.toFixed(1)}s` : '');
  const report = (r: Car): CarReport => ({
    grid: r.grid, out: r.out, call: r.call, setup: ctx.garage?.setup[r.driver.id] ?? 0,
    service: stops(r), base: r.base, bonus: r.bonus,
    attributes: [Math.round(r.pace), Math.round(r.care), Math.round(r.craft)],
  });
  const winner = cars.find(r => r.finish === 1)!;
  const splits = car.splits.map(p => 'P' + p).join(' / ');
  const status = car.out ? `Retired on lap ${car.out}.`
    : car.finish === 1 ? `Won by ${Math.max(.01, cars.find(r => r.finish === 2)!.time - car.time).toFixed(2)}s.`
    : `${(car.time - winner.time).toFixed(2)}s behind ${winner.driver.name}.`;
  const highlights = [
    control,
    `${stops(car)}. ${status}`,
    `${mate.driver.name} started P${mate.grid} and scored ${points(mate)} points (${mark(mate)}). ${stops(mate)}.`,
  ];
  if (track.sprint) highlights.unshift(`Sprint ${splits} earned ${car.bonus} points before Grand Prix qualifying.`);
  if (stock && ctx.round === cutRound) {
    const seed = results[0].log![0];
    const total = car.driver.points + points(car);
    highlights.push(seed ? `${total} regular points. Chase seed ${seed} starts on ${chaseSeeds[seed - 1]}.`
      : `${total} regular points. Outside the 16-car Chase. Best possible finish is 17th.`);
  }
  const stats = [
    { label: 'Grid', value: 'P' + car.grid },
    { label: 'Finish', value: mark(car) },
    { label: 'Race points', value: String(car.base) },
    { label: 'Teammate', value: mark(mate) },
    { label: 'Both cars', value: `${points(car) + points(mate)} pts` },
  ];
  if (stock || track.sprint) stats.push({ label: stock ? 'Stage points' : 'Sprint points', value: String(car.bonus) });
  const score = (r: Car) => r.out ? 0 : 100 * (cars.length - r.finish) / (cars.length - 1);
  const performance = ctx.job === 'manager' ? .6 * score(car) + .4 * score(mate) : score(car);
  const stageText = stock ? ` Stages ${splits || 'incomplete'} earned ${car.bonus} points.` : '';
  return {
    results, stats, highlights, cars: [report(car), report(mate)], performance: Math.round(performance),
    headline: `${track.name} · ${mark(car)} · ${points(car)} pts`,
    detail: `${c.brief}. ${car.driver.name} started P${car.grid}.${stageText} ${winner.driver.name} won.`,
  };
}

export const racing: SportFormat[] = [
  {
    id: 'f1', name: 'Formula 1', athlete: 'Grand Prix Driver', manager: 'Team Principal',
    competition: 'Meridian Grand Prix · Fictional series',
    field: grandPrixGrid, calendar: grandPrixTour.map(t => t.name + (t.sprint ? ' + Sprint' : '')),
    roles: gpRoles, skills: ['Qualifying pace', 'Tyre care', 'Racecraft'],
    traits: ['Flying lap', 'Long stint', 'Late braking'],
    pointsLabel: 'Points',
    rules: '22 drivers, 11 teams, 24 Grands Prix and 10 Sprints. The top ten in each GP earn 25/18/15/12/10/8/6/4/2/1. Sprints pay 8 down to 1 and have separate grids. A GP third and Sprint second earn 22 points. Teams add both scores. Managers follow the lead driver in the title race and earn performance credit for both cars. Ties use GP wins, then seconds, thirds and so on, then entry order.',
    plans: {
      athlete: [
        { name: 'Push on softs', description: 'Use the battery at the start and pit early. Gain track position at higher risk.' },
        { name: 'Protect the tyres', description: 'Use a safer pace on mediums and react to a safety car or rain. Give up early pace.' },
        { name: 'Save for the finish', description: 'Start on hards and save battery for a late charge on mediums. Traffic can block you.' },
      ],
      manager: [
        { name: 'Undercut the leader', description: 'Pit the lead car early on softs. Keep the other car out to cover a later caution.' },
        { name: 'Double stack', description: 'Bring both cars in together for rain or a safety car. The second may have to queue.' },
        { name: 'Reverse the split', description: 'Give the lead car the long first stint. Send its teammate in early to gain clean air.' },
      ],
    },
    preview: ctx => preview(grandPrixTour[ctx.round], ctx),
    play: ctx => play(grandPrixTour[ctx.round], ctx),
    compare,
  },
  {
    id: 'nascar', name: 'NASCAR', athlete: 'Stock Car Driver', manager: 'Team Owner',
    competition: 'Southern Crown Cup · Fictional series',
    field: stockGrid, calendar: stockTour.map((t, i) => i > cutRound ? 'Chase · ' + t.name : t.name),
    roles: stockRoles, skills: ['Line choice', 'Tyre and fuel care', 'Restarts'],
    traits: ['Racing groove', 'Fuel saver', 'Draft master'],
    pointsLabel: 'Points',
    rules: '36 cars, 36 races. First earns 55, second 35 and each place drops one to 1. Each of two early stages pays 10 down to 1 for the top ten. Hickory Lake 600 has three early stages. Two stage wins plus a win earn 75. After race 26 the top 16 by points reset to 2100, 2075, 2065 and then five less per seed to 2000. Only those cars contend over the final ten, with no eliminations. Ties use wins, seconds and so on, then entry order. Both cars affect owner performance. The lead car sets your rank.',
    plans: {
      athlete: [
        { name: 'Chase stage wins', description: 'Fight for stage points and take four tyres. Hard racing raises incident and fuel risks.' },
        { name: 'Hold the inside', description: 'Gain on tight ovals with a quick two-tyre stop. Give up stage points and watch the wear.' },
        { name: 'Ride the draft', description: 'Save fuel behind a partner. A fuel-only stop helps on fast ovals but leaves worn tyres.' },
      ],
      manager: [
        { name: 'Four tyres for both', description: 'Race both cars for the stages. Pay for longer stops to protect the final restart.' },
        { name: 'Split the crews', description: 'Short-pit the lead car for two tyres. Leave the second car out to claim stage points.' },
        { name: 'Pair the cars', description: 'Run together for a tow and stop for fuel only. Both cars can get caught in the same wreck.' },
      ],
    },
    preview: ctx => preview(stockTour[ctx.round], ctx),
    play: ctx => play(stockTour[ctx.round], ctx),
    compare,
  },
];
