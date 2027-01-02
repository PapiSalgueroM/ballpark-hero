import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { academyUpgradeCost, ensureAcademy, hireScout, recallScout, tripCost, upgradeAcademy, loadCareer, promoteProspect, startCareer, startNextSeason, type CareerState } from '@/lib/clubManager';
import { exchangeAcademies, rememberGraduates, restoreAcademyVisits } from '@/lib/clubManagerAcademyVisits';
import { closeLedger, projectFinances } from '@/lib/clubManagerFinances';
import { planProspect, startIntake, tickAcademyTrial } from '@/lib/clubManagerAcademyPath';
import { enterYouthCampaign, foundYouthTeam, playYouthFixture } from '@/lib/clubManagerYouthTeam';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { keyedRng } from '@/lib/keyedRng';

beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('academy appointment')); });
afterEach(() => { vi.restoreAllMocks(); });

function reopen(c: CareerState) {
  const next = loadCareer(JSON.stringify(c));
  expect(next).toBeTruthy();
  return next!;
}

function setup() {
  const initial = startCareer('Arsenal');
  ensureAcademy(initial);
  const a = initial.academy!;
  a.facilities = 14;
  a.prospects = ['Prospect A', 'Prospect B', 'Prospect C'].map((name, i) => ({
    id: 'kid' + i, name, source: 'Academy', flag: '', age: 17, position: 'LM', rating: 64, potential: 78,
    highGuess: 83, lowGuess: 70, season: 1, fee: 0,
  }));
  let c = hireScout(initial, a.candidates[0].id, 'japan', 20, 'RW')!;
  c = enterYouthCampaign(foundYouthTeam(c), 'kid0');
  playYouthFixture(c, 1, 'Tottenham');
  c = promoteProspect(c, 'kid0')!;
  c = planProspect(c, c.academy!.prospects[0], 'hold')!;
  return reopen(planProspect(c, c.academy!.prospects[1], 'trial')!);
}

function job(c: CareerState, club: string) {
  const state = joinClubNow({ ...c, jobHunt: {
    open: { club, league: 'premier', tier: 1, season: c.season, week: c.week,
      matchesLeft: 0, roll: 0, status: 'accepted' },
    cooldowns: [], sentSeason: c.season, sent: 1, summerMove: null,
  } });
  expect(state?.clubName).toBe(club);
  return reopen(state!);
}

it('keeps the two academies separate at real appointments, reloads the legacy graduate once and keeps the U21 payment', () => {
  const c = setup(), before = JSON.stringify(c);
  const next = job(c, 'Chelsea');
  expect(JSON.stringify(c)).toBe(before);
  expect(next.academy?.prospects ?? []).toHaveLength(0);
  expect(next.academy?.youthTeam).toBeUndefined();
  expect(next.academyVisits?.[0].academy).toEqual(c.academy);
  expect(next.squad.some(p => p.name === 'Prospect A')).toBe(false);
  const back = job(next, 'Arsenal');
  expect(back.academyVisits).toBeUndefined();
  expect(back.academy).toEqual(c.academy);
  expect(back.academyGraduates).toBe(1);
  expect(back.squad.filter(p => p.name === 'Prospect A')).toHaveLength(1);
  expect(back.squad.find(p => p.name === 'Prospect A')?.academyPath?.minutes).toBe(90);
  expect(back.books?.season.youthProgramme).toBe(45);
  expect(foundYouthTeam(back)).toBe(back);
  const budget = back.budget;
  exchangeAcademies(next, back);
  expect(back.budget).toBe(budget);
  back.academy!.prospects[0].rating++;
  expect(next.academyVisits![0].academy.prospects[0].rating).toBe(64);
});

it('rejects foreign, malformed and ambiguous records without changing this academy or backfilling past seasons', () => {
  const c = setup();
  const to = startCareer('Chelsea');
  to.careerStats.clubsManaged = [c.clubName, to.clubName];
  exchangeAcademies(c, to);
  const row = to.academyVisits![0];
  const prior = JSON.stringify(to.academy);
  for (const change of [{ club: 'Real Madrid' }, { club: 'Chelsea' }, { season: 42 }, { era: 'era2005' },
    { startYear: 2005 }, { youthSpend: -1 }, { youthSpend: 500 }, { graduates: -1 },
    { academy: { ...row.academy, prospects: [row.academy.prospects[0], row.academy.prospects[0]] } },
    { academy: { ...row.academy, scouts: [{ ...row.academy.scouts[0], weeksLeft: -1 }] } }]) {
    const restored = reopen({ ...to, academyVisits: [{ ...row, ...change }] });
    expect(restored.academyVisits).toBeUndefined();
    expect(JSON.stringify(restored.academy)).toBe(prior);
  }
  expect(reopen({ ...to, academyVisits: [row, row] }).academyVisits).toBeUndefined();
  const live = reopen(to);
  expect(live.academyVisits).toHaveLength(1);
  const advanced = reopen(startNextSeason(live));
  expect(advanced.academyVisits).toHaveLength(1);
  expect(advanced.academyVisits![0]).toMatchObject({ season: 2, youthSpend: 0 });
  const retained = advanced.academyVisits![0].academy;
  expect(retained.lastIntakeSeason).toBe(2);
  expect(retained.prospects.find(p => p.id === 'kid1')?.age).toBe(18);
  expect(retained.prospects.find(p => p.id === 'kid1')?.heldThrough).toBeUndefined();
  expect(retained.youthTeam?.campaign).toBeUndefined();
  expect(retained.scouts[0].weeksLeft).toBe(20);
  expect(retained.prospects.find(p => p.id === 'kid2')?.academyPath?.trial?.sessions).toBe(0);
  expect(live.academyVisits![0].season).toBe(1);
  // Stale rows must still be discarded instead of being rolled forward.
  live.academyVisits![0].season = 0;
  expect(startNextSeason(live).academyVisits).toBeUndefined();
  const old = { ...to, academyVisits: undefined };
  restoreAcademyVisits(old);
  expect(old.academyVisits).toBeUndefined();
});

it('won’t reissue a registration for a player with a known record, a conflicting identity or an incoming loan', () => {
  const c = setup();
  const registered = rememberGraduates(c);
  const count = (s: CareerState) => worldRosterView(s)?.records.filter(r => r.player.name === 'Prospect A').length;
  expect(count(registered)).toBe(1);
  expect(rememberGraduates(registered)).toBe(registered);
  const p = c.squad.find(x => x.name === 'Prospect A')!;
  for (const invalid of [{ ...c, squad: [...c.squad, { ...p, id: 'other' }] },
    { ...c, squad: [{ ...p, onLoan: true }] }, { ...c, squad: [{ ...p, name: 'Changed' }] }]) {
    expect(rememberGraduates(invalid)).toBe(invalid);
  }
});

it('keeps the current club, random sequence and finances identical with another academy on file', () => {
  const from = setup();
  // Production starts use club-and-season youth IDs. Legacy starts allocate
  // IDs in a module counter and must be compared in separate processes.
  const c = startCareer('Manchester City', 'now', undefined, undefined, undefined, undefined,
    { academyNameRules: 1, latestRosters: true });
  c.careerStats.clubsManaged = ['Arsenal', 'Manchester City'];
  exchangeAcademies(from, c);
  const repeat = (state: CareerState) => {
    vi.mocked(Math.random).mockImplementation(keyedRng('independent youth intake'));
    vi.spyOn(Date, 'now').mockReturnValue(1800000000000);
    const next = reopen(startNextSeason(state));
    return { next, roll: Math.random() };
  };
  const a = repeat(c);
  const b = repeat({ ...c, academyVisits: undefined });
  const restored = repeat(reopen(c));
  const { academyVisits, ...current } = a.next;
  expect(academyVisits).toHaveLength(1);
  expect(restored.next.academyVisits).toEqual(academyVisits);
  expect(JSON.stringify(current)).toBe(JSON.stringify(b.next));
  expect(a.roll).toBe(b.roll);
});

it('keeps the price of a recalled trip and an upgrade once on reappointment, including a club with no players in its academy', () => {
  const original = startCareer('Arsenal');
  ensureAcademy(original);
  original.budget = 180.07;
  const candidate = original.academy!.candidates[0];
  const fare = tripCost(candidate, 20);
  const level = original.academy!.facilities;
  const total = fare + academyUpgradeCost(level);
  const sent = hireScout(original, candidate.id, 'japan', 20, 'RW')!;
  const recalled = reopen(recallScout(sent, candidate.id));
  const upgraded = reopen(upgradeAcademy(recalled, 'facilities')!);
  const next = job(upgraded, 'Chelsea');
  vi.mocked(Math.random).mockImplementation(keyedRng('return to Arsenal'));
  const back = job(next, 'Arsenal');
  vi.mocked(Math.random).mockImplementation(keyedRng('return to Arsenal'));
  const comparison = job({ ...next, academyVisits: undefined }, 'Arsenal');
  expect(Math.round((comparison.budget - back.budget) * 100)).toBe(total * 100);
  expect(sent.budget).toBe(Number((180.07 - fare).toFixed(2)));
  expect(upgraded.budget).toBe(Number((180.07 - total).toFixed(2)));
  expect(original.budget).toBe(180.07);
  expect(recalled.academy!.scouts).toHaveLength(0);
  expect(back.academy!.facilities).toBe(level + 1);
  expect(back.academy!.scouts).toHaveLength(0);
  expect(next.books?.season.academySpend).toBeUndefined();
  expect(back.books?.season.academySpend).toBe(total);
  expect(projectFinances(back).spend.filter(row => row.id === 'academy')).toEqual([
    { id: 'academy', label: 'Academy upgrades and scouting', actual: total, projected: total, kitty: true },
  ]);
  const without = { ...back, books: { ...back.books!, season: { ...back.books!.season, academySpend: undefined } } };
  expect(closeLedger(back).spend - closeLedger(without).spend).toBeCloseTo(total);
  const balance = back.budget;
  exchangeAcademies(next, back);
  expect(back.budget).toBe(balance);
  const summer = reopen(startNextSeason(back));
  expect(summer.books?.lastSeason?.academySpend).toBe(total);
  expect(summer.books?.season.academySpend).toBeUndefined();
  expect(projectFinances(summer).spend.some(row => row.id === 'academy')).toBe(false);
});

it('ends an unfinished trial at 21 without inventing a session or losing prior minutes', () => {
  const c = setup(), a = c.academy!;
  const p = a.prospects.find(k => k.id === 'kid2')!;
  p.age = 20;
  tickAcademyTrial(a);
  Object.assign(p.academyPath!, { matches: 1, minutes: 90 });
  const before = [p.lowGuess, p.highGuess];
  startIntake(a, c.season + 1);
  expect(p.age).toBe(21);
  expect(p.academyPath?.trial).toBeUndefined();
  expect(p.academyPath?.minutes).toBe(90);
  tickAcademyTrial(a);
  expect([p.lowGuess, p.highGuess]).toEqual(before);
  expect(planProspect(c, p, 'trial')).toBeNull();
  expect(planProspect(c, a.prospects[0], 'trial')).toBeTruthy();
  p.academyPath!.trial = { season: 1, sessions: 1 };
  expect(reopen(c).academy!.prospects.find(k => k.id === p.id)?.academyPath?.trial).toBeUndefined();
  p.academyPath!.trial.sessions = 2;
  expect(reopen(c).academy!.prospects.find(k => k.id === p.id)?.academyPath?.trial?.sessions).toBe(2);
});

it('keeps the exact starting balance on a free signing and the quoted balance on a paid one', () => {
  const state = setup();
  state.budget = 68.36;
  const [first, second] = state.academy!.prospects;
  second.fee = 2.4;
  const free = reopen(promoteProspect(state, first.id)!);
  expect(free.budget).toBe(68.36);
  expect(free.books?.season.academySignings).toBeUndefined();
  const paid = reopen(promoteProspect(free, second.id)!);
  expect(paid.budget).toBe(65.96);
  expect(promoteProspect(paid, second.id)).toBeNull();
  expect(paid.books?.season.academySignings).toBe(2.4);
  expect(paid.books?.season.academySpend).toBe(state.books?.season.academySpend);
  expect(projectFinances(paid).spend.filter(r => r.id === 'academySignings')).toEqual([
    { id: 'academySignings', label: 'Academy signing fees', actual: 2.4, projected: 2.4, kitty: true },
  ]);
  const before = JSON.stringify(paid);
  const next = job(paid, 'Chelsea');
  expect(JSON.stringify(paid)).toBe(before);
  expect(next.books?.season.academySignings).toBeUndefined();
  expect(next.academyVisits![0].academySignings).toBe(2.4);
  const rejoin = (c: CareerState) => {
    vi.mocked(Math.random).mockImplementation(keyedRng('signings'));
    return job(c, 'Arsenal');
  };
  const full = rejoin(next);
  const prior = rejoin({ ...next, academyVisits: next.academyVisits!.map(row => ({ ...row, academySignings: undefined })) });
  expect(prior.budget - full.budget).toBeCloseTo(2.4);
  expect(full.books?.season.academySignings).toBe(2.4);
  expect(closeLedger(full).spend - closeLedger(prior).spend).toBeCloseTo(2.4);
  const same = full.budget;
  exchangeAcademies(next, full);
  expect(full.budget).toBe(same);
  const summer = reopen(startNextSeason(full));
  expect(summer.books?.lastSeason?.academySignings).toBe(2.4);
  expect(summer.books?.season.academySignings).toBeUndefined();
  expect(reopen(startNextSeason(next)).academyVisits![0].academySignings).toBeUndefined();
});

it('never invents a trip charge in an older save, even if a scout is still travelling', () => {
  const old = setup();
  delete old.books!.season.academySpend;
  const c = reopen(old);
  expect(c.academy!.scouts[0].weeksLeft).toBe(20);
  const away = job(c, 'Chelsea');
  const row = away.academyVisits![0];
  expect(row.academySpend).toBeUndefined();
  expect(row.academySignings).toBeUndefined();
  vi.mocked(Math.random).mockImplementation(keyedRng('legacy expenses'));
  const after = job(away, 'Arsenal');
  vi.mocked(Math.random).mockImplementation(keyedRng('legacy expenses'));
  const control = job({ ...away, academyVisits: undefined }, 'Arsenal');
  expect(control.budget - after.budget).toBeCloseTo(45);
  expect(after.academy!.scouts[0]).toEqual(c.academy!.scouts[0]);
  expect(after.books?.season.academySpend).toBeUndefined();
  expect(after.books?.season.academySignings).toBeUndefined();
  const recalled = reopen(recallScout(after, after.academy!.scouts[0].id));
  expect(recalled.budget).toBe(after.budget);
  expect(recalled.books?.season.academySpend).toBeUndefined();
});

it('totals small signing fees once and rejects a corrupt quote without clearing the squad or ledger', () => {
  const state = setup();
  const [first, second] = state.academy!.prospects;
  first.fee = 0.1;
  second.fee = 0.2;
  state.budget = 0.31;
  const next = reopen(promoteProspect(state, first.id)!);
  const done = reopen(promoteProspect(next, second.id)!);
  expect(done.books?.season.academySignings).toBe(0.3);
  expect(done.budget).toBe(0.01);
  expect(next.books?.season.academySignings).toBe(0.1);
  const before = JSON.stringify(next);
  for (const fee of [-2, 0.001, '0.1', null]) {
    const broken = structuredClone(next);
    broken.academy!.prospects[0].fee = fee as number;
    expect(promoteProspect(broken, second.id)).toBeNull();
  }
  expect(JSON.stringify(next)).toBe(before);
});
