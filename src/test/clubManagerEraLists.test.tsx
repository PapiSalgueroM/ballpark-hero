import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UclSquadDesk } from '@/components/club-manager/UclSquadDesk';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  loadCareer, registerLeagueOverrides, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import {
  historicalTrainingBirth, historicalTrainingDates, openTrainingYear, closeTrainingYear, trainingStatus,
} from '@/lib/clubManagerTrainingHistory';
import { lockUclList, submitUclList, uclRegistrationDesk } from '@/lib/clubManagerUclRegistration';

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('Historical European lists')); });
afterEach(() => {
  cleanup();
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

function start(year: number, club: string, marked = true) {
  const s = startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, {
    europeanSeasonRules: true, historicUclField: true,
    ...(marked ? { historicalEuropeanLists: 1 as const } : {}),
  });
  return openTrainingYear(s);
}

it.each([2005, 2010, 2015, 2020])('records only observed seasons at the %i club', year => {
  const base = start(year, 'Barcelona');
  expect(base.historicalEuropeanLists).toBe(1);
  const trainee = base.squad.find(p => p.trainingHistory?.opening);
  expect(trainee?.trainingHistory?.opening).toMatchObject({ year, club: 'Barcelona', association: 'Spain', rounds: 38 });
  expect(trainee?.trainingHistory?.years).toEqual([]);
  expect(uclRegistrationDesk(base)).toBeNull();
  expect(closeTrainingYear(base)).toBe(base.squad);
  const reloaded = loadCareer(JSON.stringify(trimCareer(base)))!;
  expect(reloaded.squad.find(p => p.id === trainee!.id)?.trainingHistory).toEqual(trainee?.trainingHistory);
  const old = start(year, 'Barcelona', false);
  expect(old.historicalEuropeanLists).toBeUndefined();
  expect(openTrainingYear(old)).toBe(old);
  expect(old.squad.some(p => p.trainingHistory)).toBe(false);
  expect(loadCareer(JSON.stringify({ ...base, historicalEuropeanLists: 3 }))).toBeNull();
  expect(loadCareer(JSON.stringify({ ...base, europeanSeasonRules: false }))).toBeNull();
});

it('keeps new youth identities local to the saved world across other slots and clocks', () => {
  const fresh = startCareer('Real Madrid', 'era2020', undefined, undefined, undefined, undefined, {
    historicalAcademyIds: 1,
  });
  expect(fresh.historicalAcademyIds).toBe(1);
  const legacy = start(2005, 'Barcelona', false);
  const short = (s: CareerState) => JSON.stringify(trimCareer({ ...s, squad: s.squad.slice(0, 10) }));
  const now = vi.spyOn(Date, 'now').mockReturnValue(1786302500000);
  const repair = (s: CareerState) => {
    vi.mocked(Math.random).mockImplementation(keyedRng('recovery after a truncated squad'));
    return loadCareer(short(s))!;
  };
  const first = repair(fresh);
  expect(first.squad.length).toBeGreaterThanOrEqual(16);
  expect(first.squad.map(p => p.id).slice(0, 10)).toEqual(fresh.squad.slice(0, 10).map(p => p.id));
  const old = repair(legacy);
  expect(old.historicalAcademyIds).toBeUndefined();
  expect(loadCareer(JSON.stringify(trimCareer(old)))!.squad.map(p => p.id)).toEqual(old.squad.map(p => p.id));
  now.mockReturnValue(1787302500000);
  const restored = repair(fresh);
  expect(new Set(restored.squad.map(p => p.id)).size).toBe(restored.squad.length);
  expect(restored.squad).toEqual(first.squad);
  expect(loadCareer(JSON.stringify({ ...fresh, historicalAcademyIds: 2 }))).toBeNull();
  expect(loadCareer(JSON.stringify({ ...fresh, worldSeed: -1 }))).toBeNull();
  const current = startCareer('Real Madrid', undefined, undefined, undefined, undefined, undefined, { historicalAcademyIds: 1 });
  expect(current.historicalAcademyIds).toBeUndefined();
});

it('requires the opening club, player, edition and age before reading a birthday', () => {
  expect(historicalTrainingDates.length).toBe(9);
  const s = start(2020, 'Bayern Munich');
  const player = s.squad.find(p => p.name === 'Jamal Musiala')!;
  expect(historicalTrainingBirth(s, player, 2020)).toBe('2003-02-26');
  expect(historicalTrainingBirth(s, player, 2021)).toBeUndefined();
  expect(historicalTrainingBirth({ ...s, clubName: 'Barcelona' }, player, 2020)).toBeUndefined();
  for (const changed of [{ age: 17 }, { name: 'Jamal' }, { isYouth: true }, { generated: true }, { onLoan: true }])
    expect(historicalTrainingBirth(s, { ...player, ...changed }, 2020)).toBeUndefined();
});

it('keeps a player’s full uninterrupted spell across a later opening weekend and checks the youth cutoff', () => {
  const c = { ...start(2020, 'Bayern Munich'), season: 5 };
  const p = c.squad.find(p => p.name === 'Jamal Musiala')!;
  p.age = 20;
  p.trainingHistory = {
    v: 1, name: p.name, cohort: 2004, years: [2020, 2021, 2022, 2023].map(year => ({
      year, club: 'Bayern Munich', association: 'Germany', first: year + '-09-20', last: (year + 1) + '-05-15',
    })),
  };
  expect(trainingStatus(c, p)).toMatchObject({ youth: true, club: 4, route: 'Two club years' });
  expect(trainingStatus({ ...c, season: 6 }, { ...p, age: 21 })).toMatchObject({ youth: false, club: 4 });
  expect(trainingStatus(c, { ...p, loanOutSeason: 5 }).youth).toBe(false);
  expect(trainingStatus(c, { ...p, onLoan: true }).youth).toBe(false);
  p.trainingHistory.years.splice(2, 1);
  expect(trainingStatus(c, p)).toMatchObject({ youth: false, club: 3 });
});

// A controlled calendar isolates the registration cutover. The QA script
// reaches this point by playing from 2020 and checks every European round.
it('offers a list only in a participating league phase and applies it at kickoff', () => {
  const bayern = start(2020, 'Bayern Munich');
  const modern = startCareer('Real Madrid');
  const night = modern.calendar.find(e => e.type === 'uclNight' && e.night?.k === 'ucl')!;
  const withDraw = (year: number, me = bayern.clubName) => ({
    ...bayern, season: year - 2019, calendar: [night],
    worldComps: { ucl: { ...modern.worldComps!.ucl!, me, s: year - 2019 } },
  } as CareerState);
  expect(uclRegistrationDesk(withDraw(2023))).toBeNull();
  expect(uclRegistrationDesk(withDraw(2024, 'Real Madrid'))).toBeNull();
  const c = withDraw(2024);
  expect(uclRegistrationDesk({ ...c, historicalEuropeanLists: undefined })).toBeNull();
  const desk = uclRegistrationDesk(c)!;
  expect(desk.status).toBe('open');
  const registered = submitUclList(c, desk.suggested)!;
  expect(registered.uclRegistration?.locked).toBeUndefined();
  expect(lockUclList(registered, night)).toEqual(desk.suggested);
  expect(registered.uclRegistration?.locked).toBe(true);
  expect(submitUclList(registered, desk.suggested)).toBeNull();
  render(<UclSquadDesk career={c} commit={() => false} />);
  fireEvent.click(screen.getByRole('button', { name: /European squad list/ }));
  expect(screen.getByText(/The 36-club league phase/)).toHaveTextContent('2024/25');
  expect(screen.getByText(/The 36-club league phase/)).toHaveTextContent('before you arrived');
  expect(screen.queryByText(/The real 2026/)).toBeNull();
});
