import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AcademyScreen } from '@/components/club-manager/AcademyScreen';
import { ensureAcademy, hireScout, loadCareer, MAX_PROSPECTS, playNextEntry, promoteProspect, recallScout,
  releaseProspect, SCOUT_REGIONS, SCOUT_TRIPS, startCareer, startNextSeason, tripCost, type CareerState, type Prospect } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { enterYouthCampaign, foundYouthTeam, fundSecondYouthPlace, playYouthFixture, rotateYouthProspect } from '@/lib/clubManagerYouthTeam';
import { inTraining, logScouting, nextOut, planProspect, scoutLead } from '@/lib/clubManagerAcademyPath';
import { ALL_POSITIONS } from '@/lib/positionFit';
import { entryDatesOf } from '@/lib/clubManagerCalendar';

beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('youth-season')); });
afterEach(() => { vi.restoreAllMocks(); });

function kid(i: number): Prospect {
  return { id: 'kid' + i, name: 'Prospect ' + i, age: 17, position: 'RW', rating: 53,
    potential: 65 + i, lowGuess: 56 + i, highGuess: 74 + i, source: 'Academy', fee: 0, flag: '', season: 1 };
}
function setup(n = 3) {
  const c = startCareer('Manchester City');
  ensureAcademy(c);
  c.budget = 150;
  c.academy!.prospects = Array.from({ length: n }, (_, i) => kid(i));
  c.academy!.facilities = 14;
  c.academy!.coaching = 15;
  return c;
}
function reopen(c: CareerState) {
  const after = loadCareer(JSON.stringify(c));
  expect(after).toBeTruthy();
  return after!;
}
const quick = (c: CareerState) => playNextEntry(c, { skipHalftime: true, noCoach: true }).state;
const a = (state: CareerState) => state.academy!;
const at = (state: CareerState, i = 0) => a(state).prospects[i];

it('validates regions, all roles, fees, duration and recall against the current trip', () => {
  const c = setup();
  const scout = a(c).candidates[0];
  expect(hireScout(c, scout.id, 'unknown', 10)).toBeNull();
  expect(hireScout(c, scout.id, 'england', 18)).toBeNull();
  expect(hireScout(c, scout.id, 'england', 20, 'GOAL' as 'GK')).toBeNull();
  expect(hireScout({ ...c, budget: 0 }, scout.id, 'england', 10)).toBeNull();
  for (const [i, region] of SCOUT_REGIONS.entries()) {
    const targetRole = ALL_POSITIONS[i % ALL_POSITIONS.length];
    const weeks = SCOUT_TRIPS[i % SCOUT_TRIPS.length].weeks;
    const sent = hireScout(c, scout.id, region.id, weeks, targetRole)!;
    expect(a(sent).scouts[0]).toMatchObject({ targetRole, regionId: region.id, weeksLeft: weeks });
    expect(sent.budget).toBe(c.budget - tripCost(scout, weeks));
    expect(hireScout(sent, scout.id, region.id, weeks, targetRole)).toBeNull();
  }
  const sent = hireScout(c, scout.id, 'japan', 10, 'RW')!;
  const entry = entryDatesOf(sent)[sent.week];
  const current = reopen(quick(sent));
  expect(a(current).months![0]).toMatchObject({ scoutId: scout.id, month: entry.m, year: entry.y, role: 'RW', country: 'Japan' });
  const back = recallScout(current, scout.id);
  expect(a(back).months![0].status).toBe('recalled');
  expect(a(back).scouts).toHaveLength(0);
  expect(back.budget).toBe(current.budget);
  expect(a(c).scouts).toHaveLength(0);
});

it('has no false leads for a narrow search, does not perturb match randomness and caps monthly history', () => {
  const c = setup();
  const scout = { ...a(c).candidates[0], targetRole: 'GK' as const, regionName: 'Japan', regionId: 'japan', weeksLeft: 10 };
  const before = vi.mocked(Math.random).mock.calls.length;
  let found = 0;
  for (let i = 0; i < 120; i++) {
    const date = { d: 1, m: i % 12 + 1, y: 2020 + Math.floor(i / 12) };
    const p = kid(0);
    const ok = scoutLead(scout, p, date, c.clubName);
    if (ok) { found++; expect(p.position).toBe('GK'); }
    logScouting(a(c), scout, date, ok ? p : undefined, undefined, !ok);
  }
  expect(vi.mocked(Math.random).mock.calls.length).toBe(before);
  expect(found).toBeGreaterThan(50);
  expect(found).toBeLessThan(120);
  expect(a(reopen(c)).months).toHaveLength(36);
  expect(a(c).months![0]).toMatchObject({ month: 12, year: 2029 });
});

it('protects only one place through the intake, ages returning players once and excludes new arrivals', () => {
  const c = setup(MAX_PROSPECTS);
  for (const p of a(c).prospects) { p.lowGuess = 42; p.highGuess = 54; p.potential = 54; }
  const p = at(c);
  expect(nextOut(a(c))).toEqual(p);
  const held = reopen(planProspect(c, p, 'hold')!);
  expect(planProspect(held, p, 'unlock')).toBeNull();
  expect(planProspect(held, at(held, 1), 'hold')).toBeNull();
  expect(nextOut(a(held))?.id).toBe('kid1');
  const unlocked = planProspect(held, at(held), 'unlock')!;
  expect(nextOut(a(unlocked))?.id).toBe('kid0');
  const next = reopen(startNextSeason(held));
  expect(a(next).prospects).toHaveLength(MAX_PROSPECTS);
  expect(a(next).prospects.some(k => k.id === 'kid1')).toBe(false);
  expect(a(next).intakeCuts?.names[0]).toBe('Prospect 1');
  expect(a(next).intakeCuts?.names).not.toContain('Prospect 0');
  expect(a(reopen(next)).intakeCuts).toEqual(a(next).intakeCuts);
  const wrong = structuredClone(next);
  a(wrong).intakeCuts!.season--;
  expect(a(reopen(wrong)).intakeCuts).toBeUndefined();
  const bad = structuredClone(next);
  a(bad).intakeCuts!.names = [''];
  expect(a(reopen(bad)).intakeCuts).toBeUndefined();
  const roomy = structuredClone(next);
  a(roomy).prospects = a(roomy).prospects.slice(0, 4);
  expect(a(reopen(startNextSeason(roomy))).intakeCuts).toBeUndefined();
  expect(at(next)).toMatchObject({ id: 'kid0', age: 18 });
  expect(at(next).heldThrough).toBeUndefined();
  expect(at(held).age).toBe(17);
  expect(a(next).prospects.filter(k => k.season === 2).every(k => k.age <= 18)).toBe(true);
  expect(at(reopen(next)).age).toBe(18);
});

it('finishes one trial after two training ticks without revealing potential, charging, or taking a squad place', () => {
  const base = setup();
  const after = planProspect(base, at(base), 'trial')!;
  expect(inTraining(at(after))).toBe(true);
  expect(after.budget).toBe(base.budget);
  expect(after.squad).toBe(base.squad);
  expect(planProspect(after, at(after, 1), 'trial')).toBeNull();
  const advance = (c: CareerState) => reopen(playNextEntry(c, { skipHalftime: true, untilWeek: c.week + 1 }).state);
  const mid = advance(after);
  expect(at(mid).academyPath?.trial?.sessions).toBe(1);
  const done = advance(mid);
  expect(at(done)).toMatchObject({ rating: 53, potential: 65, lowGuess: 62, highGuess: 68 });
  expect(at(done).academyPath?.minutes).toBe(0);
  expect(planProspect(done, at(done), 'trial')).toBeNull();
  expect(planProspect(done, at(done, 1), 'trial')).toBeTruthy();
  expect(at(base).academyPath).toBeUndefined();
  expect(at(after).academyPath?.trial?.sessions).toBe(0);
});

it('counts youth fixtures against actual league results even when quick play crosses multiple calendar entries', () => {
  let c = enterYouthCampaign(foundYouthTeam(setup()), 'kid0');
  let skipped = false;
  for (let i = 0; i < 24; i++) {
    const old = c.week;
    c = quick(c);
    if (c.week > old + 1) skipped = true;
    const row = c.table.find(t => t.club === c.clubName)!;
    const played = row.w + row.d + row.l;
    expect(a(c).youthTeam?.campaign?.fixtures).toHaveLength(Math.min(played, 6));
    expect(at(c).academyPath?.minutes ?? 0).toBe(Math.min(played, 6) * 90);
    if (played >= 7) break;
  }
  expect(skipped).toBe(true);
  expect(at(reopen(c)).academyPath).toMatchObject({ minutes: 540, matches: 6, matchGrowth: 3 });
});

it('saves only real U21 minutes through rotation, departure, repeated rounds, promotion and reload', () => {
  let c = enterYouthCampaign(foundYouthTeam(setup()), 'kid0');
  c = fundSecondYouthPlace(c, c.clubName, c.season, 'kid1')!;
  for (const round of [1, 2, 2]) playYouthFixture(c, round, 'Club');
  c = rotateYouthProspect(reopen(c), 1, 2, 'kid2');
  for (const round of [3, 4]) playYouthFixture(c, round, 'Club');
  expect(a(c).prospects.map(p => p.academyPath?.minutes)).toEqual([180, 360, 180]);
  const before = at(c).rating;
  const up = reopen(promoteProspect(c, 'kid0')!);
  const p = up.squad.find(s => s.name === 'Prospect 0')!;
  expect(p.academyPath).toMatchObject({ prospectId: 'kid0', name: p.name, minutes: 180, matchGrowth: 1,
    firstRating: 53, promoted: { season: 1, rating: before } });
  expect(p.rating).toBe(before);
  expect(promoteProspect(up, 'kid0')).toBeNull();
  const changed = releaseProspect(up, 'kid1');
  playYouthFixture(changed, 5, 'Club');
  expect(a(changed).youthTeam!.campaign!.fixtures.at(-1)?.secondGain).toBeUndefined();
  expect(at(changed).academyPath?.minutes).toBe(270);
});

it('ignores corrupt optional history without losing the old academy or granting a second hold', () => {
  const c = setup();
  const held = planProspect(c, at(c), 'hold')!;
  at(held, 1).heldThrough = 2;
  at(held, 2).academyPath = { club: 'Other', prospectId: 'kid2', name: 'Prospect 2', minutes: 360, matches: 0, matchGrowth: 0, firstRating: 44 };
  Object.assign(a(held), { months: [{ month: 13 }, null] });
  const reopened = reopen(held);
  expect(a(reopened).prospects).toHaveLength(3);
  expect(a(reopened).months).toEqual([]);
  expect(a(reopened).prospects.filter(p => p.heldThrough)).toHaveLength(1);
  expect(at(reopened, 2).academyPath).toBeUndefined();
});

it('keeps the real Academy screen honest on a save failure and shows a promoted player’s history', () => {
  const c = setup(MAX_PROSPECTS);
  const onHire = vi.fn(), onCommit = vi.fn(() => false);
  const props = { onCommit, onHire, onRecall: vi.fn(), onUpgrade: vi.fn(), onPromote: vi.fn(), onRelease: vi.fn() };
  const view = render(<AcademyScreen career={c} {...props} />);
  fireEvent.click(screen.getByText(a(c).candidates[0].name));
  fireEvent.change(screen.getByRole('combobox', { name: 'Target position' }), { target: { value: 'RW' } });
  fireEvent.click(screen.getByText(/Send him for/));
  expect(onHire).toHaveBeenCalledWith(a(c).candidates[0].id, 'brazil', 20, 'RW');
  expect(screen.getByText(/first at risk/)).toHaveTextContent('Prospect 0');
  const dev = within(screen.getByRole('region', { name: 'Prospect 0 development' }));
  fireEvent.click(dev.getByText('Development plan'));
  fireEvent.click(dev.getByRole('button', { name: 'Keep in academy' }));
  expect(dev.getByRole('alert')).toHaveTextContent('Couldn’t save');
  expect(at(c).heldThrough).toBeUndefined();
  const up = reopen(promoteProspect(c, 'kid0')!);
  view.rerender(<AcademyScreen career={up} {...props} />);
  expect(screen.getByRole('region', { name: 'Graduates' })).toHaveTextContent('First tracked at 53');
  const later = startNextSeason(c);
  const cuts = a(later).intakeCuts!;
  expect(cuts.names.length).toBeGreaterThan(0);
  a(later).prospects = a(later).prospects.slice(0, MAX_PROSPECTS - 3);
  view.rerender(<AcademyScreen career={reopen(later)} {...props} />);
  expect(screen.getByRole('region', { name: 'Intake cuts' })).toHaveTextContent(cuts.names.join(', '));
  expect(screen.getByText(/first at risk/)).toHaveTextContent('3 places left');
});
