import { afterEach, expect, it, vi } from 'vitest';
import {
  effectiveXIWithSlots, fixtureFor, lastShortTurnaroundRecovery, loadCareer, nextFixture, playNextEntry, resumeMatch,
  setShortTurnaroundRecovery, setTrainingPlan, SHORT_TURNAROUND_MAX_DAYS, startCareer, starterFitnessPreview, type CareerState,
} from '@/lib/clubManager';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { keyedRng } from '@/lib/keyedRng';
import originalCity from './fixtures/clubManagerCity4b66afb8d.json?raw';

afterEach(() => vi.restoreAllMocks());

function playOne(c: CareerState) {
  const result = playNextEntry(c, { skipHalftime: true, noCoach: true, untilWeek: c.week + 1 });
  expect(result.kind).toBe('match');
  expect(result.state.week).toBe(c.week + 1);
  return result.state;
}

function beforeGame(team: string, week: number) {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('starter-load-' + team));
  let c = startCareer(team);
  while (c.week < week) c = playOne(c);
  return c;
}

it.each([['Everton', 1, 7], ['Manchester City', 3, 4]] as const)(
  'quotes the active %s XI against the real calendar and settles a rotated keeper at kickoff', (team, week, days) => {
    const c = beforeGame(team, week);
    const xi = effectiveXIWithSlots(c);
    const keeper = xi.find(line => line.slot.label === 'GK')!.p;
    const understudy = c.squad.find(p => p.position === 'GK' && p.id !== keeper.id && !p.injuryWeeks && !p.suspendedMatches)!;
    expect(understudy).toBeDefined();
    const before = JSON.stringify(c);
    const rng = vi.mocked(Math.random);
    const calls = rng.mock.calls.length;
    const preview = starterFitnessPreview(c);
    expect(rng.mock.calls).toHaveLength(calls);
    expect(JSON.stringify(c)).toBe(before);
    expect(preview.rows.map(r => [r.id, r.now])).toEqual(xi.map(({ p }) => [p.id, p.fitness]));
    const forecast = preview.forecast!;
    expect(forecast.days).toBe(days);
    const row = forecast.values.find(r => r.id === keeper.id)!;
    expect(row.low).toBeLessThanOrEqual(row.high);
    expect(row.high).toBeLessThan(row.rest);

    const rotated = { ...c, xiIds: xi.map(line => line.p.id === keeper.id ? understudy.id : line.p.id) };
    expect(starterFitnessPreview(rotated).rows.some(p => p.id === keeper.id)).toBe(false);
    const saved = loadCareer(JSON.stringify(rotated))!;
    expect(starterFitnessPreview(saved)).toEqual(starterFitnessPreview(rotated));
    let after = playOne(saved);
    for (let index = 0; index < forecast.carrierCount; index++) {
      const advance = playNextEntry(after, { skipHalftime: true, noCoach: true, untilWeek: after.week + 1 });
      expect(advance.kind).toBe('reached');
      after = advance.state;
    }
    expect(nextFixture(after)).toMatchObject({ opponent: forecast.opponent, compLabel: forecast.competition });
    expect(after.squad.find(p => p.id === keeper.id)).toMatchObject({ apps: keeper.apps, fitness: row.rest });
    for (const r of forecast.values.filter(r => r.id !== keeper.id)) {
      const old = c.squad.find(p => p.id === r.id)!;
      const player = after.squad.find(p => p.id === r.id)!;
      expect(player.apps).toBe(old.apps + 1);
      expect(player.fitness).toBeGreaterThanOrEqual(r.low);
      expect(player.fitness).toBeLessThanOrEqual(r.high);
    }
  }, 20000);

it('credits an individual training order only on a training week, and omits a projection over a window', () => {
  const c = beforeGame('Manchester City', 2);
  const followed = startCareer('Everton').worldComps!.dsc!;
  expect(followed.clubs).toContain(c.clubName);
  // Use the game's settled field for a playable Super Cup night between league fixtures.
  const night: CareerState = { ...c, worldComps: { ...c.worldComps, dsc: followed }, calendar: [
    ...c.calendar.slice(0, c.week), { type: 'oneOff', round: 0, night: { k: 'dsc', n: 0 } },
    ...c.calendar.slice(c.week),
  ] };
  expect(nextFixture(night)).toMatchObject({ kind: 'match', competition: 'oneOff' });
  expect(c.calendar[c.week].night).toBeUndefined();
  expect(night.calendar[night.week].night).toBeTruthy();
  for (const current of [c, night]) {
    const base = starterFitnessPreview(current).forecast!;
    const row = base.values.find(r => r.now < 90)!;
    const light = setTrainingPlan(current, { intensity: 'normal', focus: 'balanced', recoveryWeek: {
      v: 1, club: current.clubName, season: current.season, playerId: row.id,
    } });
    const double = setTrainingPlan(current, { intensity: 'normal', focus: 'balanced', recoveryWeek: {
      v: 2, club: current.clubName, season: current.season, playerId: row.id, intensity: 'double',
    } });
    const reading = (s: CareerState) => starterFitnessPreview(s).forecast!.values.find(r => r.id === row.id)!.high;
    if (current === night) {
      expect(reading(light)).toBe(row.high);
      expect(reading(double)).toBe(row.high);
    } else {
      expect(reading(light)).toBeGreaterThan(row.high);
      expect(reading(double)).toBeLessThan(row.high);
    }
  }
  const window = c.calendar.find(e => e.type === 'window')!;
  const blocked = { ...c, calendar: [...c.calendar.slice(0, c.week + 1), window] };
  expect(starterFitnessPreview(blocked)).toMatchObject({ forecast: null });
  expect(starterFitnessPreview(blocked).rows).toHaveLength(11);
}, 20000);

function withCityRolls<T>(seed: number, run: () => T) {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  try { return { result: run(), draws: random.mock.calls.length }; }
  finally { random.mockRestore(); }
}

function stepCity(career: CareerState) {
  return withCityRolls(20371 + career.week, () => playNextEntry(career, {
    skipHalftime: true, noCoach: true, untilWeek: career.week + 1,
  }));
}

function cityAt(week: number) {
  // The original age data yields the Dortmund night and is captured with no
  // edits by scripts/qa/clubManagerFitnessHistory.mjs. Keep every step and
  // assertion against it. The current roster has its own comparison below.
  let career = loadCareer(originalCity)!;
  expect(career.worldSeed).toBe(3179626790);
  expect(career.worldComps!.ucl!.seed).toBe(2349677659);
  for (let index = 0; index < week; index++) {
    career = stepCity(career).result.state;
    expect(career.week).toBe(index + 1);
  }
  return career;
}

const cityKeeperId = 'p-gianluigi-donnarumma';
const cityKeeper = (career: CareerState) => career.squad.find(player => player.id === cityKeeperId)!;
const freshSave = (career: CareerState) => loadCareer(JSON.stringify(career))!;

it('keeps recovery, wages and match costs on the current Manchester City draw against Lille', () => {
  const fresh = withCityRolls(12207, () => startCareer('Manchester City'));
  let city = fresh.result;
  expect(fresh.draws).toBe(780);
  expect(city.worldSeed).toBe(1165368292);
  expect(city.worldComps!.ucl!.seed).toBe(2412328432);
  for (const [draws, fitness] of [[1334, 77], [1165, 71], [1292, 64]]) {
    const tick = stepCity(city);
    expect(tick.draws).toBe(draws);
    city = tick.result.state;
    expect(cityKeeper(city).fitness).toBe(fitness);
  }
  expect(fixtureFor(city, city.calendar[3])).toMatchObject({ opponent: 'Lille', competition: 'uclGroup' });
  const light = freshSave(setShortTurnaroundRecovery(city, true));
  expect(starterFitnessPreview(light).forecast).toMatchObject({
    days: 4, carrierCount: 1, usesShortTurnaround: true, opponent: 'Manchester United',
  });
  for (const [input, nightFitness, beforeDerby] of [[city, 47, 71], [light, 50, 81]] as const) {
    const night = stepCity(input);
    expect(night.draws).toBe(266);
    expect(night.result.report).toMatchObject({ home: 'Lille', away: 'Manchester City', homeGoals: 3, awayGoals: 1 });
    expect(cityKeeper(night.result.state).fitness).toBe(nightFitness);
    expect(night.result.state.books!.season.playerWages).toBe(city.books!.season.playerWages);
    const between = stepCity(freshSave(night.result.state));
    expect(between.draws).toBe(0);
    expect(between.result.report).toBeUndefined();
    const next = between.result.state;
    expect(cityKeeper(next).fitness).toBe(beforeDerby);
    expect(nextFixture(next)).toMatchObject({ opponent: 'Manchester United' });
    expect(next.books!.season.weeks).toBe(city.books!.season.weeks + 1);
    if (input === light) {
      expect(lastShortTurnaroundRecovery(next)).toMatchObject({ fromOpponent: 'Lille', opponent: 'Manchester United', days: 4, active: false });
    } else {
      expect(lastShortTurnaroundRecovery(next)).toBeNull();
    }
  }
});

function withoutMessageIds(career: CareerState) {
  return { ...career, inbox: career.inbox?.map(({ id: _id, ...message }) => message) };
}

it('projects the actual Dortmund night through the August bookkeeping entry to the Manchester derby', () => {
  const city = cityAt(3);
  expect(city.calendar.slice(3, 6).map(entry => entry.type)).toEqual(['uclNight', 'uclGroup', 'league']);
  expect(entryDatesOf(city).slice(3, 6).map(({ m, d }) => [m, d])).toEqual([[8, 25], [8, 26], [8, 29]]);
  expect(fixtureFor(city, city.calendar[3])).toMatchObject({ opponent: 'Borussia Dortmund', competition: 'uclGroup' });
  expect(fixtureFor(city, city.calendar[4])).toBeNull();
  expect(fixtureFor(city, city.calendar[5])).toMatchObject({ opponent: 'Manchester United', competition: 'league' });
  const keeper = effectiveXIWithSlots(city).find(({ slot }) => slot.label === 'GK')!.p;
  expect(keeper).toMatchObject({ name: 'Gianluigi Donnarumma', fitness: 64 });
  const before = JSON.stringify(city);
  const preview = withCityRolls(99, () => starterFitnessPreview(city));
  expect(preview.draws).toBe(0);
  expect(JSON.stringify(city)).toBe(before);
  expect(SHORT_TURNAROUND_MAX_DAYS).toBe(4);
  expect(preview.result.forecast).toMatchObject({ days: 4, carrierCount: 1, usesShortTurnaround: false,
    start: { y: 2026, m: 8, d: 25 }, finish: { y: 2026, m: 8, d: 29 }, opponent: 'Manchester United', competition: 'Premier League · Round 4' });
  const forecast = preview.result.forecast!.values.find(row => row.id === keeper.id)!;
  expect(forecast.low).toBeLessThanOrEqual(71);
  expect(forecast.high).toBeGreaterThanOrEqual(71);
}, 20000);

it('applies the same option after a played league match with three days and no carrier', () => {
  const city = cityAt(2);
  const armed = setShortTurnaroundRecovery(city, true);
  expect(starterFitnessPreview(armed).forecast).toMatchObject({ days: 3, carrierCount: 0,
    usesShortTurnaround: true, opponent: 'Borussia Dortmund' });
  const normal = stepCity(city);
  const light = stepCity(armed);
  expect(light.draws).toBe(normal.draws);
  expect(light.result.report?.shortTurnaroundRecovery).toMatchObject({ days: 3, fromWeek: 2, nextWeek: 3,
    fromOpponent: 'Coventry City', opponent: 'Borussia Dortmund', lastAppliedWeek: 2, active: false });
  expect(cityKeeper(normal.result.state)).toMatchObject({ fitness: 64, trainingExposure: { counts: [0, 0, 0, 0, 3, 0, 0, 0, 0] } });
  expect(cityKeeper(light.result.state)).toMatchObject({ fitness: 70, trainingExposure: { counts: [0, 1, 0, 0, 2, 0, 0, 0, 0] } });
  expect(light.result.state.books!.season.weeks).toBe(city.books!.season.weeks + 1);
}, 20000);

it('applies Light for the confirmed four days with one real carrier session and one paid week', () => {
  const city = cityAt(3);
  const initial = JSON.stringify(city);
  const optedIn = withCityRolls(99, () => setShortTurnaroundRecovery(city, true));
  expect(optedIn.draws).toBe(0);
  expect(JSON.stringify(city)).toBe(initial);
  const armed = freshSave(optedIn.result);
  expect(armed.training).toMatchObject({ intensity: 'normal', focus: 'balanced', shortTurnaround: 'light' });
  expect(lastShortTurnaroundRecovery(armed)).toBeNull();
  const forecast = withCityRolls(99, () => starterFitnessPreview(armed));
  expect(forecast.draws).toBe(0);
  expect(forecast.result.forecast).toMatchObject({ days: 4, carrierCount: 1, usesShortTurnaround: true });
  const projected = forecast.result.forecast!.values.find(player => player.id === cityKeeperId)!;
  expect(projected.low).toBeLessThanOrEqual(81);
  expect(projected.high).toBeGreaterThanOrEqual(81);

  const normal = stepCity(city);
  const light = stepCity(armed);
  expect(light.draws).toBe(normal.draws);
  expect(light.result.report).toMatchObject({ home: 'Borussia Dortmund', away: 'Manchester City', homeGoals: 3, awayGoals: 1 });
  expect(normal.result.report?.shortTurnaroundRecovery).toBeUndefined();
  const gap = { days: 4, fromWeek: 3, nextWeek: 5, fromOpponent: 'Borussia Dortmund', opponent: 'Manchester United',
    competition: 'Premier League · Round 4', start: { y: 2026, m: 8, d: 25 }, finish: { y: 2026, m: 8, d: 29 } };
  expect(light.result.report?.shortTurnaroundRecovery).toMatchObject(gap);
  const coverage = lastShortTurnaroundRecovery(light.result.state);
  expect(coverage).toMatchObject({ ...gap, lastAppliedWeek: 3, active: true });
  expect(cityKeeper(normal.result.state).fitness).toBe(47);
  expect(cityKeeper(light.result.state).fitness).toBe(50);
  expect(cityKeeper(light.result.state).trainingExposure).toEqual(cityKeeper(city).trainingExposure);
  expect(light.result.state.books!.season.weeks).toBe(city.books!.season.weeks);
  expect(light.result.state.books!.season.playerWages).toBe(city.books!.season.playerWages);

  const restored = freshSave(light.result.state);
  expect(lastShortTurnaroundRecovery(restored)).toEqual(coverage);
  const normalCarrier = stepCity(normal.result.state);
  const lightCarrier = stepCity(restored);
  expect(lightCarrier.draws).toBe(0);
  expect(lightCarrier.result.kind).toBe('reached');
  expect(lightCarrier.result.report).toBeUndefined();
  const settled = lightCarrier.result.state;
  expect(nextFixture(settled)).toMatchObject({ opponent: 'Manchester United' });
  expect(lastShortTurnaroundRecovery(settled)).toMatchObject({ ...gap, lastAppliedWeek: 4, active: false });
  expect(settled.training).toMatchObject({ intensity: 'normal', focus: 'balanced', shortTurnaround: 'light' });
  expect(cityKeeper(normalCarrier.result.state)).toMatchObject({ fitness: 71, trainingExposure: { counts: [0, 0, 0, 0, 4, 0, 0, 0, 0] } });
  expect(cityKeeper(settled)).toMatchObject({ fitness: 81, trainingExposure: { counts: [0, 1, 0, 0, 3, 0, 0, 0, 0] } });
  expect(cityKeeper(settled).apps).toBe(cityKeeper(city).apps + 1);
  expect(settled.books!.season.weeks).toBe(city.books!.season.weeks + 1);
  expect(settled.books!.season.playerWages).toBeGreaterThan(city.books!.season.playerWages);
  expect(settled.books).toEqual(normalCarrier.result.state.books);
}, 20000);

it('honors the named Double order at the paid carrier session and does not spend it at night', () => {
  const city = cityAt(3);
  const armed = setShortTurnaroundRecovery(city, true);
  const changed = setTrainingPlan(armed, { ...armed.training!, recoveryWeek: {
    v: 2, club: city.clubName, season: city.season, playerId: cityKeeperId, intensity: 'double',
  } });
  const individuallyProjected = starterFitnessPreview(changed).forecast!.values.find(player => player.id === cityKeeperId)!;
  const generalProjection = starterFitnessPreview(armed).forecast!.values.find(player => player.id === cityKeeperId)!;
  expect(individuallyProjected.high).toBeLessThan(generalProjection.low);
  const night = stepCity(changed).result.state;
  expect(cityKeeper(night).fitness).toBe(50);
  expect(cityKeeper(night).trainingExposure).toEqual(cityKeeper(city).trainingExposure);
  expect(night.training!.recoveryWeek).toEqual(changed.training!.recoveryWeek);
  const carrier = stepCity(freshSave(night)).result.state;
  expect(cityKeeper(carrier)).toMatchObject({ fitness: 66, trainingExposure: { counts: [0, 0, 0, 0, 3, 0, 0, 1, 0] } });
  expect(cityKeeper(carrier).fitness).toBeGreaterThanOrEqual(individuallyProjected.low);
  expect(cityKeeper(carrier).fitness).toBeLessThanOrEqual(individuallyProjected.high);
  expect(carrier.training).toEqual({ intensity: 'normal', focus: 'balanced', shortTurnaround: 'light' });
  expect(carrier.squad.find(player => player.id !== cityKeeperId)?.trainingExposure?.counts[1]).toBe(1);
}, 20000);

it('settles Quick and a restored watched match with the same recovery receipt and no early training charge', () => {
  const city = cityAt(3);
  const armed = setShortTurnaroundRecovery(city, true);
  const quick = stepCity(armed);
  const watched = withCityRolls(20374, () => {
    const first = playNextEntry(armed);
    expect(first.kind).toBe('halftime');
    expect(first.live?.opponent).toBe('Borussia Dortmund');
    expect(lastShortTurnaroundRecovery(first.state)).toBeNull();
    expect(cityKeeper(first.state).fitness).toBe(64);
    expect(first.state.books?.season.weeks).toBe(city.books?.season.weeks);
    const restored = freshSave(first.state);
    expect(restored.live?.opponent).toBe(first.live?.opponent);
    expect(restored.training?.shortTurnaround).toBe('light');
    return resumeMatch(restored);
  });
  expect(watched.draws).toBe(quick.draws);
  expect(watched.result.report).toEqual(quick.result.report);
  expect(cityKeeper(watched.result.state)).toEqual(cityKeeper(quick.result.state));
  expect(lastShortTurnaroundRecovery(watched.result.state)).toEqual(lastShortTurnaroundRecovery(quick.result.state));
  const later = stepCity(freshSave(watched.result.state));
  expect(cityKeeper(later.result.state).fitness).toBe(81);
}, 20000);

it('leaves a seven-day matchup and deliberately disabled plan on the original simulation path', () => {
  const short = cityAt(3);
  const optedOut = setShortTurnaroundRecovery(setShortTurnaroundRecovery(short, true), false);
  expect(optedOut).toEqual(short);
  const legacy = stepCity(short);
  const disabled = stepCity(optedOut);
  expect(disabled.draws).toBe(legacy.draws);
  expect(disabled.result.report).toEqual(legacy.result.report);
  expect(withoutMessageIds(disabled.result.state)).toEqual(withoutMessageIds(legacy.result.state));
  expect(cityKeeper(legacy.result.state).fitness).toBe(47);
  expect(legacy.result.report?.shortTurnaroundRecovery).toBeUndefined();

  const ordinary = cityAt(5);
  const armed = setShortTurnaroundRecovery(ordinary, true);
  expect(starterFitnessPreview(armed).forecast).toMatchObject({ days: 7, usesShortTurnaround: false, opponent: 'Sunderland' });
  const defaults = stepCity(ordinary);
  const kept = stepCity(armed);
  expect(kept.draws).toBe(defaults.draws);
  expect(kept.result.report).toEqual(defaults.result.report);
  expect(withoutMessageIds(setShortTurnaroundRecovery(kept.result.state, false))).toEqual(withoutMessageIds(defaults.result.state));
  expect(lastShortTurnaroundRecovery(kept.result.state)).toBeNull();
}, 20000);

it('keeps a cancelled carrier on Normal even when future short gaps are enabled again', () => {
  const city = cityAt(3);
  const night = stepCity(setShortTurnaroundRecovery(city, true)).result.state;
  expect(lastShortTurnaroundRecovery(night)).toMatchObject({ active: true, lastAppliedWeek: 3 });
  const stopped = setShortTurnaroundRecovery(night, false);
  expect(lastShortTurnaroundRecovery(stopped)).toMatchObject({ active: false, lastAppliedWeek: 3 });
  const rearmed = freshSave(setShortTurnaroundRecovery(stopped, true));
  expect(rearmed.training?.shortTurnaround).toBe('light');
  expect(lastShortTurnaroundRecovery(rearmed)).toMatchObject({ active: false, lastAppliedWeek: 3 });
  const cancelled = stepCity(rearmed).result.state;
  expect(cityKeeper(cancelled).trainingExposure?.counts).toEqual([0, 0, 0, 0, 4, 0, 0, 0, 0]);
  expect(cityKeeper(cancelled).fitness).toBeLessThan(81);
  expect(lastShortTurnaroundRecovery(cancelled)).toMatchObject({ active: false, lastAppliedWeek: 3 });
}, 20000);

it('does not train or pay wages on an actual eliminated European slot', () => {
  const city = cityAt(50);
  const armed = setShortTurnaroundRecovery(city, true);
  expect(armed.calendar[armed.week]).toMatchObject({ type: 'uclNight', night: { k: 'ucl' } });
  expect(fixtureFor(armed, armed.calendar[armed.week])).toBeNull();
  expect(nextFixture(armed)).toMatchObject({ opponent: 'Coventry City' });
  expect(lastShortTurnaroundRecovery(armed)).toBeNull();
  const skipped = stepCity(freshSave(armed));
  expect(skipped.draws).toBe(0);
  expect(skipped.result.kind).toBe('reached');
  expect(skipped.result.report).toBeUndefined();
  expect(skipped.result.state.squad).toEqual(armed.squad);
  expect(skipped.result.state.books).toEqual(armed.books);
  expect(skipped.result.state.budget).toBe(armed.budget);
  expect(lastShortTurnaroundRecovery(skipped.result.state)).toBeNull();
}, 20000);

it('keeps the explicit switch authoritative across workload changes and future save values', () => {
  const city = cityAt(3);
  const double = { intensity: 'double', focus: 'youth' } as const;
  expect(setTrainingPlan(city, { ...double, shortTurnaround: 'light' }).training).toEqual(double);
  const armed = setShortTurnaroundRecovery(city, true);
  expect(setTrainingPlan(armed, double).training).toEqual({ ...double, shortTurnaround: 'light' });
  const laterVersion = freshSave({ ...city, training: { ...city.training!, shortTurnaround: 'future' as 'light' } });
  expect(laterVersion.training?.shortTurnaround).toBe('future');
  expect(setShortTurnaroundRecovery(laterVersion, true)).toBe(laterVersion);
  expect(setShortTurnaroundRecovery(laterVersion, false)).toBe(laterVersion);
  expect(starterFitnessPreview(laterVersion).forecast?.usesShortTurnaround).toBe(false);
}, 20000);

it('rejects a forged opponent or competition before and after the real destination match', () => {
  const city = cityAt(3);
  const night = stepCity(setShortTurnaroundRecovery(city, true)).result.state;
  const afterCarrier = stepCity(night).result.state;
  const afterDerby = stepCity(afterCarrier).result.state;
  expect(lastShortTurnaroundRecovery(afterDerby)).toMatchObject({ active: false, opponent: 'Manchester United', lastAppliedWeek: 4 });
  for (const current of [night, afterDerby]) {
    const legitimate = current.shortTurnaroundRecovery!;
    expect(lastShortTurnaroundRecovery(freshSave(current))).toEqual(lastShortTurnaroundRecovery(current));
    for (const madeUp of [{ opponent: 'Arsenal' }, { competition: 'FA Cup' }]) {
      const edited = { ...current, shortTurnaroundRecovery: { ...legitimate, ...madeUp } };
      expect(lastShortTurnaroundRecovery(edited)).toBeNull();
      expect(freshSave(edited).shortTurnaroundRecovery).toBeUndefined();
    }
  }
}, 20000);
