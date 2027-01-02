import { afterEach, beforeAll, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UclSquadDesk } from '@/components/club-manager/UclSquadDesk';
import { loadCareer, startCareer, worldYear, type CareerState, type CMPlayer } from '@/lib/clubManager';
import { lockUclList, submitUclList, uclListIssue, uclMatchIds, uclRecordedPlaces, uclRegistrationDesk } from '@/lib/clubManagerUclRegistration';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';
import { closeTrainingYear, openTrainingYear, settleTrainingYear, trainingStatus } from '@/lib/clubManagerTrainingHistory';
import { recordWorldRosterTransfer, worldRosterView } from '@/lib/clubManagerWorldRoster';

afterEach(cleanup);
let madrid: CareerState;
beforeAll(() => { madrid = startCareer('Real Madrid'); });

// Three observed summers. Keep the actual club, league and association.
function sample() {
  const c = structuredClone(madrid);
  c.season = c.worldComps!.ucl!.s = 4;
  const p = c.squad.find(p => p.position !== 'GK' && c.xiIds.includes(p.id))!;
  p.age = 19;
  p.onLoan = false;
  p.nation = 'Brazil';
  const year = worldYear(c);
  p.trainingHistory = { v: 1, name: p.name, cohort: year - 19, years: [year - 3, year - 2, year - 1].map(y => ({
    year: y, club: c.clubName, association: 'Spain', first: y + '-08-08', last: (y + 1) + '-05-20',
  })) };
  const night = c.calendar.find(e => e.night?.k === 'ucl')!;
  return { c, p, night };
}

it('credits an observed season once and excludes transfers, recalls, loans, missing starts and unfinished years', () => {
  const base = structuredClone(madrid);
  const man = base.squad[0];
  Object.assign(man, { age: 16, onLoan: false });
  const open = openTrainingYear(base);
  expect(man.trainingHistory).toBeUndefined();
  expect(open.squad[0].trainingHistory?.years).toEqual([]);
  expect(closeTrainingYear(open)).toBe(open.squad);
  const done = { ...open, pendingSummary: { season: open.season, club: open.clubName } } as CareerState;
  const closed = closeTrainingYear(done);
  expect(closed[0].trainingHistory?.years).toHaveLength(1);
  const dates = entryDatesOf(done);
  const league = dates.filter((_, i) => done.calendar[i].type === 'league');
  expect(closed[0].trainingHistory?.years[0]).toMatchObject({ first: isoDate(league[0]), last: isoDate(league.at(-1)!), rounds: 38 });
  const incomplete = { ...done, calendar: done.calendar.filter(e => e.type !== 'league' || e.round !== 5) };
  expect(closeTrainingYear(incomplete)).toBe(done.squad);
  const fake = { ...base, clubName: 'Unknown team', leagueClubs: ['Unknown team', ...base.leagueClubs.slice(1)] };
  expect(openTrainingYear(fake)).toBe(fake);
  expect(closeTrainingYear({ ...done, squad: closed })[0].trainingHistory).toEqual(closed[0].trainingHistory);
  for (const change of [{ loanOutSeason: done.season }, { onLoan: true }, { trainingHistory: undefined }, { name: 'Different player' }]) {
    const altered = { ...done.squad[0], ...change };
    expect(closeTrainingYear({ ...done, squad: [altered] })[0]).toBe(altered);
  }
  const moved = { ...done, seasonSignings: [{ dir: 'in' as const, name: man.name, fee: 2 }] };
  expect(closeTrainingYear(moved)[0].trainingHistory?.years).toHaveLength(0);
  const midseason = { ...base, week: 4 };
  expect(openTrainingYear(midseason)).toBe(midseason);
  const old = { ...base, eraId: 'era2010' };
  expect(openTrainingYear(old)).toBe(old);
});

it('counts the club and association separately, requires consecutive club seasons for the youth list and expires it at 21', () => {
  const { c, p } = sample();
  const rows = p.trainingHistory!.years;
  expect(trainingStatus(c, p)).toMatchObject({ club: 3, association: 3, trained: 'Club trained', youth: true });
  rows[0].club = 'Sevilla';
  expect(trainingStatus(c, p)).toMatchObject({ club: 2, association: 3, trained: 'Association trained', youth: true });
  rows[1].club = 'Sevilla';
  expect(trainingStatus(c, p).youth).toBe(false);
  rows[1].club = 'Real Madrid';
  rows[0].club = 'Everton';
  expect(trainingStatus(c, p)).toMatchObject({ club: 2, association: 2, trained: null });
  rows[0].club = 'Sevilla';
  rows[0].association = 'Italy';
  expect(trainingStatus(c, p).trained).toBeNull();
  p.age = 21;
  p.trainingHistory!.cohort -= 2;
  expect(trainingStatus(c, p)).toMatchObject({ club: 2, youth: false });
});

function datedPlayer(birthDate: string, age: number, rounds = 2) {
  const { c, p } = sample();
  c.startYear = 2023;
  c.week = 8;
  p.openingReserve = { birthDate, kind: 'u21', calledUp: true };
  p.age = age;
  expect(worldYear(c)).toBe(2026);
  p.trainingHistory = { v: 1, name: p.name, cohort: 2026 - age, years: [2023, 2024, 2025].slice(-rounds).map(year => ({
    year, club: c.clubName, association: 'Spain', first: year + '-08-08', last: (year + 1) + '-05-20',
  })) };
  return { c, p };
}

it('checks the 2026/27 youth cutoff and both years against the birthday and actual day', () => {
  const { c, p } = datedPlayer('2005-01-01', 21);
  expect(trainingStatus(c, p).route).toBe('Two club years');
  p.openingReserve!.birthDate = '2004-12-31';
  expect(trainingStatus(c, p).youth).toBe(false);
  p.openingReserve!.birthDate = '2005-02-30';
  expect(trainingStatus(c, p).youth).toBe(false);
  p.openingReserve!.birthDate = '2007-01-01';
  expect(trainingStatus(c, p).youth).toBe(false);
  p.openingReserve!.birthDate = '2005-01-01';
  const day = isoDate(entryDatesOf(c)[c.week]);
  p.trainingHistory!.years[0].first = '2024' + day.slice(4);
  expect(trainingStatus(c, p).youth).toBe(true);
  c.week--;
  expect(trainingStatus(c, p).youth).toBe(false);
});

it('separates the age-16 youth exception from the 30 June and 1 July training boundaries', () => {
  const { c, p } = datedPlayer('2010-06-30', 16);
  expect(trainingStatus(c, p)).toMatchObject({ club: 2, route: 'Two years at age 16' });
  p.openingReserve!.birthDate = '2010-07-01';
  expect(trainingStatus(c, p)).toMatchObject({ club: 1, youth: true });
  p.trainingHistory!.years.shift();
  expect(trainingStatus(c, p).youth).toBe(false);
  const older = datedPlayer('2004-07-01', 22, 3);
  expect(trainingStatus(older.c, older.p)).toMatchObject({ club: 3, trained: 'Club trained', youth: false });
  older.p.openingReserve!.birthDate = '2004-06-30';
  expect(trainingStatus(older.c, older.p)).toMatchObject({ club: 2, trained: null });
});

it('accepts one dated local loan for three consecutive years, never as a third club year', () => {
  const { c, p } = datedPlayer('2007-01-01', 19, 3);
  const h = p.trainingHistory!;
  const [middle] = h.years.splice(1, 1);
  const loan = { ...middle, borrower: 'Sevilla', from: '2024-08-08', returned: '2025-08-08' };
  h.loan = loan;
  expect(trainingStatus(c, p)).toMatchObject({ club: 2, association: 2, youth: true, route: 'Three years with one local loan' });
  const desk = uclRegistrationDesk(c)!;
  const saved = loadCareer(JSON.stringify(submitUclList(c, desk.suggested)))!;
  expect(saved.uclRegistration!.youth).toContain(p.id);
  const night = c.calendar.find(e => e.night?.k === 'ucl')!;
  expect(uclMatchIds(saved, night)).toContain(p.id);
  for (const changed of [{ returned: undefined }, { returned: '2025-08-09' }, { returned: '2025-02-30' },
    { borrower: 'Celtic' }, { association: 'England' }, { borrower: c.clubName }, { year: 2025 }, { from: '2023-08-01' }]) {
    saved.squad.find(x => x.id === p.id)!.trainingHistory!.loan = { ...loan, ...changed };
    expect(uclMatchIds(saved, night)).not.toContain(p.id);
  }
  h.years.shift();
  expect(trainingStatus(c, p).youth).toBe(false);
});

function rivalSeason() {
  const original = structuredClone(madrid);
  const player: CMPlayer = { ...original.squad[0], id: 'rival-graduate', name: 'Rival Graduate', age: 17,
    onLoan: undefined, academyGrad: true, worldRosterKey: undefined, openingLoan: undefined, openingReserve: undefined };
  const rival = recordWorldRosterTransfer(original, { from: original.clubName, to: 'Everton', player, kind: 'permanent' });
  const find = (c: CareerState) => worldRosterView(c)!.records.find(r => r.player.id === player.id)!.player;
  const pre = JSON.stringify(rival);
  const open = openTrainingYear(rival);
  expect(JSON.stringify(rival)).toBe(pre);
  expect(find(open).trainingHistory?.opening).toMatchObject({ club: 'Everton', association: 'England' });
  const closing = structuredClone(open);
  closing.pendingSummary = { club: closing.clubName, season: closing.season } as NonNullable<CareerState['pendingSummary']>;
  const league = closing.world!.premier;
  league.round = 38;
  league.table = league.table.map(row => ({ ...row, w: 0, d: 38, l: 0, pts: 38 }));
  return { open, closing, find };
}

it('requires a finished rival league and preserves the source when settling or reopening', () => {
  const { open, closing, find } = rivalSeason();
  expect(settleTrainingYear(open)).toBe(open);
  const initial = JSON.stringify(closing);
  const closed = settleTrainingYear(closing);
  const actual = find(closed).trainingHistory!;
  expect(actual.years).toHaveLength(1);
  expect(actual.years[0]).toMatchObject({ club: 'Everton', association: 'England', year: 2026 });
  expect(actual.opening).toBeUndefined();
  expect(JSON.stringify(closing)).toBe(initial);
  expect(find(settleTrainingYear(closed)).trainingHistory).toEqual(actual);
  expect(find(loadCareer(JSON.stringify(closed))!).trainingHistory).toEqual(actual);
});

it('gives no rival credit on incomplete, duplicated or ambiguous data, a loan or a transfer', () => {
  const { closing, find } = rivalSeason();
  const controls: ((s: CareerState) => void)[] = [
    s => { s.world!.premier.round--; },
    s => { s.world!.premier.table[3].d--; },
    s => { s.world!.premier.table[3].d = 38.5; },
    s => { s.world!.premier.table.find(row => row.club !== 'Everton')!.club = 'Another club'; },
    s => {
      const league = s.world!.premier;
      league.table = [league.table.find(r => r.club === 'Everton')!, league.table.find(r => r.club !== 'Everton')!]
        .map(r => ({ ...r, d: 2, pts: 2 }));
      league.round = 2;
    },
    s => { s.world!.premier.table[1].club = s.world!.premier.table[0].club; },
    s => { s.world!.scottish.table[0].club = 'Everton'; },
    s => { s.squad.push({ ...find(s), onLoan: true }); },
    s => { s.seasonSignings.push({ name: find(s).name, dir: 'in', fee: 1, loan: true }); },
    s => { s.pendingSummary!.season++; },
    s => { s.sandbox = true; },
  ];
  for (const change of controls) {
    const state = structuredClone(closing);
    change(state);
    expect(find(settleTrainingYear(state)).trainingHistory?.years).toEqual([]);
  }
});

it('counts no more than four association-only players and eight local places from the main list', () => {
  const { c, p } = sample();
  const ids = c.squad.slice(0, 25).map(x => x.id);
  const history = p.trainingHistory!;
  for (const [i, player] of c.squad.slice(0, 10).entries()) {
    player.age = 21;
    player.trainingHistory = { ...history, name: player.name, cohort: worldYear(c) - 21,
      years: history.years.map(y => ({ ...y, club: i < 6 ? 'Sevilla' : c.clubName })) };
  }
  expect(uclRecordedPlaces(c, ids.slice(0, 6))).toMatchObject({ association: 6, club: 0, reserved: 4, limit: 21 });
  expect(uclRecordedPlaces(c, ids.slice(0, 9))).toMatchObject({ association: 6, club: 3, limit: 24 });
  expect(uclRecordedPlaces(c, ids)).toMatchObject({ association: 6, club: 4, limit: 25 });
  expect(uclRecordedPlaces(c, [...ids.slice(0, 9), ids[8]])).toMatchObject({ limit: 24 });
});

it('honours the recorded limit on submission and reload, with two main keepers and a third on either list', () => {
  const { c, p, night } = sample();
  p.position = 'GK';
  const desk = uclRegistrationDesk(c)!;
  const ids = desk.suggested.slice(0, 17);
  expect(ids).not.toContain(p.id);
  expect(uclListIssue(c, desk, desk.suggested, true)).toContain('recorded limit is 17');
  expect(submitUclList(c, desk.suggested, true)).toBeNull();
  expect(submitUclList(c, desk.suggested)).not.toBeNull();
  expect(submitUclList(c, ids.slice(1))).toBeNull();
  const saved = loadCareer(JSON.stringify(submitUclList(c, ids, true)))!;
  expect(uclRegistrationDesk(saved)?.recordedLimits).toBe(true);
  const newer = loadCareer(JSON.stringify({ ...saved, uclRegistration: { ...saved.uclRegistration, recordedLimits: 'next' } }))!;
  expect(uclRegistrationDesk(newer)?.status).toBe('damaged');
  expect(uclMatchIds(newer, night)).toEqual([]);
  expect(submitUclList(newer, ids, false)).toBeNull();
  expect(newer.uclRegistration?.recordedLimits).toBe('next');
  expect(submitUclList(saved, desk.suggested)).toBeNull();
  expect(lockUclList(saved, night)).toEqual([...ids, p.id]);
  expect(submitUclList(saved, ids, false)).toBeNull();
  p.position = 'ST';
  const twoKeepers = ids.filter(id => c.squad.find(x => x.id === id)?.position !== 'GK' || ids.indexOf(id) < 2);
  expect(uclListIssue(c, uclRegistrationDesk(c)!, twoKeepers, true)).toContain('three across both');
  const justTwo = { ...c, squad: c.squad.filter(x => x.position !== 'GK' || x.id === ids[0]) };
  p.position = 'GK';
  expect(uclRegistrationDesk(justTwo)!.suggested.slice(0, 2)).toContain(p.id);
});

it('keeps old, future, duplicated, impossible and misattributed records unknown', () => {
  const { c, p } = sample();
  const h = p.trainingHistory!, row = h.years[0];
  const before = JSON.stringify(c);
  for (const trainingHistory of [undefined, { ...h, v: 2 }, { ...h, name: 'Other' }, { ...h, cohort: h.cohort + 1 },
    { ...h, years: [row, ...h.years] }, { ...h, years: [...h.years, null] },
    { ...h, years: [{ ...row, first: row.year + '-02-31' }, ...h.years.slice(1)] }]) {
    const unknown = { ...p, trainingHistory, academyGrad: true, nation: 'Spain' } as CMPlayer;
    expect(trainingStatus(c, unknown)).toMatchObject({ years: [], trained: null, youth: false });
  }
  expect(trainingStatus({ ...c, season: 1, startYear: worldYear(c) }, p).years).toHaveLength(0);
  expect(JSON.stringify(c)).toBe(before);
});

it('requires submission, preserves the senior cap and knockout baseline, and rechecks the youth place after a loan', () => {
  const { c, p, night } = sample();
  const ids = uclRegistrationDesk(c)!.suggested;
  expect(ids).toHaveLength(25);
  expect(ids).not.toContain(p.id);
  expect(submitUclList(c, [...ids, p.id])).toBeNull();
  const saved = submitUclList(c, ids)!;
  const loaded = loadCareer(JSON.stringify(saved))!;
  expect(loaded.uclRegistration?.youth).toEqual([p.id]);
  expect(uclMatchIds({ ...loaded, uclRegistration: { ...loaded.uclRegistration!, youth: undefined } }, night)).toEqual(ids);
  expect(lockUclList(loaded, night)).toEqual([...ids, p.id]);
  expect(lockUclList(loaded, { ...night, night: { ...night.night!, n: 8 } })).toHaveLength(26);
  expect(loaded.uclRegistration!.leagueIds).toEqual(ids);
  loaded.squad.find(x => x.id === p.id)!.loanOutSeason = loaded.season;
  expect(uclMatchIds(loaded, night)).toEqual(ids);
  loaded.uclRegistration!.youth = [ids[0]];
  expect(uclMatchIds(loaded, night)).toEqual([]);
});

it('shows the dated evidence, updates both counts on selection and saves the extra place once', () => {
  const { c, p } = sample();
  let state = c;
  render(<UclSquadDesk career={c} commit={change => { state = change(state)!; return !!state; }} />);
  fireEvent.click(screen.getByRole('button', { name: /European squad list/ }));
  fireEvent.click(screen.getByText('Homegrown · 0 confirmed · 25 unknown'));
  expect(screen.getByText('Recorded places · 17/25')).toBeVisible();
  const limit = screen.getByRole('checkbox', { name: 'Use recorded limits' });
  fireEvent.click(limit);
  expect(screen.getByRole('status')).toHaveTextContent('recorded limit is 17');
  expect(screen.getByRole('button', { name: 'Submit European squad' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Discard edits' }));
  expect(limit).not.toBeChecked();
  expect(screen.getByText(/Spain · 2026-08-08 to 2027-05-20/)).toBeVisible();
  expect(screen.getByText('Youth list · 1 extra place')).toBeVisible();
  const main = screen.getByRole('checkbox', { name: p.name });
  fireEvent.click(main);
  expect(screen.getByText('Homegrown · 1 confirmed · 25 unknown')).toBeVisible();
  expect(screen.getByText('Recorded places · 18/25')).toBeVisible();
  expect(screen.getByText('Youth list · 0 extra places')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Submit European squad' })).toBeDisabled();
  fireEvent.click(main);
  fireEvent.click(screen.getByRole('button', { name: 'Submit European squad' }));
  expect(state.uclRegistration?.youth).toEqual([p.id]);
});
