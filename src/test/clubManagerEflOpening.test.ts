import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  careerLeagueOf, careerPlace, englishOpeningBoard, loadCareer, openingEnglishField,
  playNextEntry, registerLeagueOverrides, sortedLeagueTable, sortedWorldTable, startCareer, trimCareer,
  worldLeagueDefs, type CareerState,
} from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { englishPoints } from '@/lib/clubManagerEnglishDeductions';
import { championshipPoints } from '@/lib/clubManagerEnglishMovement';
import { dateKey } from '@/lib/calDate';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { lowerEnglishSquad2020, nationalPoints } from '@/lib/clubManagerNationalLeague';
import { keyedRng } from '@/lib/keyedRng';

const options = { historicalGermanPyramid: 1, historicalGermanTier: 1, historicalEnglishPyramid: 1,
  historicalAcademyIds: 1, historicalMatchdayCover: 1, openingEnglishSeed: 143 } as const;
const start = (club: string, linked = true) => startCareer(club, 'era2020', undefined, undefined, undefined, undefined,
  linked ? { ...options, historicalEfl: 1 } : options);
const read = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('four divisions'));
});
afterEach(() => {
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

const field = {
  premier2020: 'Everton', championship2020: 'Sheffield Wednesday',
  leagueOne2020: 'Hull City', leagueTwo2020: 'Newport County',
};
it.each(Object.entries(field))('opens, plays and resumes a 2020 job in %s', (id, club) => {
  const career = start(club);
  expect(career.historicalEfl).toBe(1);
  expect(careerLeagueOf(career).id).toBe(id);
  expect(careerPlace(career)?.home).toBe(id === 'leagueTwo2020' ? 'Wales' : 'England');
  const leagues = worldLeagueDefs(career).filter(l => l.id in field);
  expect(leagues.map(l => l.id)).toEqual(Object.keys(field));
  expect(new Set(leagues.flatMap(l => l.clubs)).size).toBe(92);
  for (const l of leagues) {
    const table = id === l.id ? career.table : career.world![l.id].table;
    expect(new Set(table.map(t => t.club))).toEqual(new Set(l.clubs));
  }
  expect(career.calendar.filter(e => e.type === 'league')).toHaveLength(id === 'premier2020' ? 38 : 46);
  expect(entryDatesOf(career)[0]).toMatchObject({ y: 2020, m: 9 });
  if (id.startsWith('league')) {
    const expected = lowerEnglishSquad2020(143, club, 0)!;
    const shown = englishOpeningBoard('era2020', 143, id).get(club)!;
    expect(career.clubStrengths[club]).toBe(shown.rating);
    expect(career.boardObjectives.find(o => o.id === 'league')).toMatchObject({ target: shown.target, label: shown.label });
    expect(career.squad.map(p => [p.worldRosterKey, p.name, p.position, p.age, p.rating]).sort())
      .toEqual(expected.map(p => [p.worldRosterKey, p.n, p.p, p.a, p.r]).sort());
  }
  const saved = read(career)!;
  expect(saved?.leagueOverrides).toEqual(career.leagueOverrides);
  expect(sortedLeagueTable(saved).find(r => r.club === club)?.pts).toBe(club === 'Sheffield Wednesday' ? -6 : 0);
  let played = saved;
  for (let i = 0; i < 8 && !played.table.some(r => r.w + r.d + r.l); i++) {
    const turn = playNextEntry(played, { skipHalftime: true });
    expect(turn.blocked).toBeFalsy();
    played = turn.state;
  }
  expect(played.table.some(r => r.w + r.d + r.l)).toBe(true);
  const reloaded = read(played)!;
  expect(reloaded?.table).toEqual(played.table);
  expect(reloaded.pairResults).toEqual(played.pairResults);
  expect(reloaded.world).toEqual(played.world);
  for (const league of Object.keys(field)) {
    const scores = played.pairResults![league];
    expect(Object.keys(scores).length).toBeGreaterThan(0);
    expect(read({ ...played, pairResults: { ...played.pairResults, [league]: {} } })).toBeNull();
  }
});

it('keeps older two-tier saves separate and rejects broken memberships and results', () => {
  const old = start('Sheffield Wednesday', false);
  const linked = start('Sunderland');
  const reopened = read(old)!;
  expect(reopened.historicalEfl).toBeUndefined();
  expect(reopened.leagueOverrides).toEqual(openingEnglishField('era2020'));
  expect(reopened.squad).toEqual(old.squad);
  expect(read({ ...old, historicalEfl: 1 })).toBeNull();
  expect(read({ ...linked, historicalEfl: undefined })).toBeNull();
  expect(read({ ...linked, historicalEfl: 2 as 1 })).toBeNull();
  const league = linked.calendar.find(e => e.type === 'league')!;
  expect(read({ ...linked, calendar: linked.calendar.filter(e => e !== league) })).toBeNull();
  expect(read({ ...linked, calendar: linked.calendar.map(e => e === league ? { ...e, round: 1 } : e) })).toBeNull();
  const members = linked.leagueOverrides!;
  expect(read({ ...linked, leagueOverrides: { ...members, leagueTwo2020: members.leagueOne2020 } })).toBeNull();
  expect(read({ ...linked, world: { ...linked.world, leagueTwo2020: { ...linked.world!.leagueTwo2020, round: 1 } } })).toBeNull();
  expect(read(linked)?.squad).toEqual(linked.squad);
});

it('times the Derby and Reading deductions by date in the second linked season', () => {
  const s = start('Derby County');
  s.season = 2;
  const dates = entryDatesOf(s).map(dateKey);
  const id = 'championship2020';
  const rows = [
    { club: 'Derby County', w: 14, d: 13, l: 19, gf: 45, ga: 53, pts: 55 },
    { club: 'Reading', w: 13, d: 8, l: 25, gf: 54, ga: 87, pts: 47 },
  ];
  const original = structuredClone(rows);
  for (let week = 0; week <= dates.length; week++) {
    s.week = week;
    const day = dates[week] ?? dates.at(-1)!;
    const derby = day < 20210922 ? 55 : day < 20211116 ? 43 : 34;
    const reading = day < 20211117 ? 47 : 41;
    const table = sortedWorldTable(s, id, rows);
    expect(table.find(t => t.club === 'Derby County')?.pts).toBe(derby);
    expect(table.find(t => t.club === 'Reading')?.pts).toBe(reading);
    expect(sortedWorldTable(s, id, table)).toEqual(table);
  }
  expect(rows).toEqual(original);
  expect(sortedWorldTable({ ...s, historicalEfl: undefined }, id, rows)).toEqual(rows);
  expect(sortedWorldTable({ ...s, season: 3 }, id, rows)).toEqual(rows);
  expect(sortedWorldTable(s, 'premier2020', rows)).toEqual(rows);
});

it('only applies active rulings and preserves separate in-game financial decisions', () => {
  const derby = { club: 'Derby County', w: 2, d: 4, l: 2, gf: 6, ga: 7, pts: 10 };
  const reading = { club: 'Reading', w: 7, d: 1, l: 9, gf: 22, ga: 28, pts: 22 };
  const september = [derby];
  expect(championshipPoints(september, 2020, 2, 20210921)[0].pts).toBe(10);
  expect(championshipPoints(september, 2020, 2, 20210922)[0].pts).toBe(-2);
  const november = [{ ...derby, w: 3, d: 9, l: 5, gf: 13, ga: 16, pts: 18 }, reading];
  for (const [day, first, second] of [[20211115, 6, 22], [20211116, -3, 22], [20211117, -3, 16]]) {
    const rows = championshipPoints(november, 2020, 2, day);
    expect(rows.map(t => t.pts)).toEqual([first, second]);
    expect(championshipPoints(rows, 2020, 2, day)).toEqual(rows);
  }
  const ruling = { response: 'settle', deduction: 3, season: 2 };
  const after = championshipPoints([{ ...reading, financialRuling: ruling, pts: 19 }], 2020, 2, 20211117);
  expect(after[0].pts).toBe(13);
  expect(championshipPoints(after, 2020, 2, 20211118)).toEqual(after);
  expect(championshipPoints(november, 2015, 2, 20211117)).toEqual(november);
  const teams = [{ ...reading, club: 'Wigan Athletic' }, reading];
  for (const [date, w, r] of [[20230319, 22, 22], [20230320, 19, 22], [20230403, 19, 22], [20230404, 19, 16]]) {
    expect(championshipPoints(teams, 2020, 3, date).map(t => t.pts)).toEqual([w, r]);
  }
  const gates = [{ ...reading, club: 'Gateshead' }];
  expect(nationalPoints(gates, 3, 20230228)).toEqual(gates);
  expect(nationalPoints(gates, 3, 20230301)[0].pts).toBe(21);
  expect(nationalPoints(gates, 4, 20240301)).toEqual(gates);
});

it('applies only the live 2023-24 decision in the affected division, including appeal days', () => {
  const cases: [string, number, number[][]][] = [
    ['Everton', 1, [[20231116, 0], [20231117, 10], [20240225, 10], [20240226, 6], [20240407, 6], [20240408, 8]]],
    ['Nottingham Forest', 1, [[20240317, 0], [20240318, 4], [20240506, 4], [20240507, 4]]],
    ['Reading', 3, [[20230815, 0], [20230816, 1], [20230912, 1], [20230913, 4], [20240226, 4], [20240227, 6]]],
    ['Wigan Athletic', 3, [[20230701, 8], [20231201, 8], [20240630, 8]]],
    ['Southend United', 5, [[20230822, 0], [20230823, 10]]],
  ];
  for (const [club, tier, dates] of cases) {
    const ruling = { response: 'settle', deduction: 2, season: 4 };
    const row = { club, w: 4, d: 1, l: 3, gf: 9, ga: 7, financialRuling: ruling, pts: 11 };
    for (const [day, penalty] of dates) {
      const adjusted = englishPoints([row], tier, 4, day);
      expect(adjusted[0].pts).toBe(11 - penalty);
      expect(englishPoints(adjusted, tier, 4, day)).toEqual(adjusted);
      expect(englishPoints([row], 2, 4, day)).toEqual([row]);
      expect(englishPoints([row], tier, 5, day + 10000)).toEqual([row]);
      expect(row.pts).toBe(11);
    }
  }
});
