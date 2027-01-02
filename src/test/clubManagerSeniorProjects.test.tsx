import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ensureAcademy, finishSeason, loadCareer, playNextEntry, saveCareer, startCareer, startNextSeason } from '@/lib/clubManager';
import { closeLedger, projectFinances } from '@/lib/clubManagerFinances';
import { kittyChange } from '@/lib/clubManagerHubLines';
import { retireCareer } from '@/lib/clubManagerRetire';
import {
  buySeniorClub, carrySeniorClub, chooseSeniorPlan, CIRCUIT_DATES, closeSeniorSeason, fundSeniorProject,
  seniorCircuit, seniorClubOf, seniorCoachingPoint, seniorProjectOf, seniorProjectSpend,
} from '@/lib/clubManagerSecondClub';
import { assignSeniorPlayer, seniorLoanCandidates } from '@/lib/clubManagerSeniorAssignment';
import SecondClubPanel from '@/components/club-manager/SecondClubPanel';
import { keyedRng } from '@/lib/keyedRng';

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('vale-board'));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function owner() {
  const c = startCareer('Manchester City');
  ensureAcademy(c);
  c.academy!.facilities = 14;
  c.inSeasonRatings = true;
  c.budget = 130.57;
  return buySeniorClub(c, c.clubName, c.season)!;
}

it('debits both clubs once, rejects changed quotes and follows the owner through a move', () => {
  const c = owner(), club = c.seniorClub!, before = JSON.stringify(c);
  const retired = retireCareer(c)!;
  expect(retired.retired).toBeDefined();
  expect(fundSeniorProject(retired, retired, 'stand')).toBeNull();
  for (const change of [{ budget: 40.58 }, { clubName: 'Everton' }, { season: 2 }, { week: 1 },
    { sacked: true }, { seniorClub: { ...club, balance: 8 } }, { seniorClub: { ...club, seed: 'other' } }]) {
    expect(fundSeniorProject({ ...c, ...change }, c, 'stand')).toBeNull();
  }
  for (const invalid of [{ ...c, budget: 7.99 }, { ...c, seniorClub: { ...club, balance: 0.99 } }]) {
    expect(fundSeniorProject(invalid, invalid, 'stand')).toBeNull();
  }
  const funded = fundSeniorProject(c, c, 'stand')!;
  expect(JSON.stringify(c)).toBe(before);
  expect(funded.budget).toBe(32.57);
  expect(funded.seniorClub!.balance).toBe(11);
  expect(fundSeniorProject(funded, funded, 'coaching')).toBeNull();
  const broken = { ...funded, seniorClub: { ...club, project: { ...funded.seniorClub!.project!, fee: -1 } } };
  expect(seniorClubOf(broken)).toBeNull();
  expect(fundSeniorProject(broken, broken, 'coaching')).toBeNull();
  const first = projectFinances(c), after = projectFinances(funded);
  expect(after.spend.find(l => l.id === 'secondClubProject')).toMatchObject({ actual: 8, projected: 8, kitty: true });
  expect(kittyChange(first).actual - kittyChange(after).actual).toBeCloseTo(8);
  expect(closeLedger(funded).spend - closeLedger(c).spend).toBeCloseTo(8);
  const joined = startCareer('Everton');
  carrySeniorClub(funded, joined);
  expect(seniorProjectSpend(joined)).toBe(0);
  expect(fundSeniorProject(joined, joined, 'coaching')).toBeNull();
  expect(joined.seniorClub!.project).toEqual(funded.seniorClub!.project);
});

it('uses prior results at the gate with no change to the score, closes each year once and allows a different fifth year', () => {
  const c = owner(), base = c.seniorClub!;
  const project = fundSeniorProject(c, c, 'stand')!;
  let s = chooseSeniorPlan(project, c.clubName, 1, 'squad')!;
  const baseline = chooseSeniorPlan(c, c.clubName, 1, 'squad')!;
  vi.mocked(Math.random).mockClear();
  const all = seniorCircuit(s.seniorClub!, 1, CIRCUIT_DATES);
  expect(all.table).toEqual(seniorCircuit(baseline.seniorClub!, 1, CIRCUIT_DATES).table);
  expect(all.fixtures).toHaveLength(14);
  expect(all.fixtures.filter(f => f.home)).toHaveLength(7);
  expect(new Set(all.fixtures.map(f => f.opponent))).toHaveProperty('size', 7);
  for (const [i, game] of all.fixtures.entries()) {
    const last = all.fixtures[i - 1];
    const expected = !last || last.scored === last.conceded ? 6000 : last.scored > last.conceded ? 8000 : 4000;
    expect(game.extraFans).toBe(game.home ? expected : 0);
    expect(seniorCircuit(s.seniorClub!, 1, i + 1).fixtures).toEqual(all.fixtures.slice(0, i + 1));
  }
  const amount = all.fixtures.reduce((n, f) => n + f.extraFans * 50, 0) / 1e6;
  expect(all.project!.extraGates).toBe(amount);
  expect(seniorCircuit(base, 1, CIRCUIT_DATES).project).toBeUndefined();
  expect(Math.random).not.toHaveBeenCalled();
  for (let season = 1; season <= 4; season++) {
    expect(seniorProjectSpend(s)).toBe(season === 1 ? 8 : 0);
    expect(fundSeniorProject(s, s, 'coaching')).toBeNull();
    const opening = s.seniorClub!.balance;
    closeSeniorSeason(s);
    closeSeniorSeason(s);
    expect(s.seniorClub!.history).toHaveLength(season);
    const r = s.seniorClub!.history[season - 1];
    expect(r.opening).toBeCloseTo(opening + (season === 1 ? 5 : 0));
    expect(r.income).toBeCloseTo(5 + (7 - r.table.findIndex(row => row.slot === 0)) * 0.5 + r.project!.extraGates);
    expect(r.closing).toBeCloseTo(opening + r.income - r.runningCosts);
    s = { ...s, season: season + 1 };
  }
  expect(seniorProjectOf(s.seniorClub!, 5)).toBeUndefined();
  expect(seniorCircuit(s.seniorClub!, 5, CIRCUIT_DATES).fixtures.every(f => !f.extraFans)).toBe(true);
  const fresh = fundSeniorProject(s, s, 'coaching')!;
  expect(fresh.seniorClub!.history[0].project!.kind).toBe('stand');
  expect(fresh.seniorClub!.project!.kind).toBe('coaching');
  expect(seniorProjectSpend(fresh)).toBe(6);
});

it('guarantees starts without promising the point when the loanee falls short of minutes or reaches his potential', () => {
  const c = owner(), funded = fundSeniorProject(c, c, 'coaching')!, player = seniorLoanCandidates(funded)[0];
  const loan = assignSeniorPlayer(funded, funded.clubName, 1, player)!;
  const club = loan.seniorClub!;
  let missing = 0, reached = 0;
  for (let i = 0; i < 100; i++) {
    const test = { ...loan, seniorClub: { ...club, seed: 'path-' + i, assignment: { ...club.assignment!, openingRating: 63 } } };
    const circuit = seniorCircuit(test.seniorClub, 1, 14);
    expect(circuit.playingTime.starts).toBeGreaterThanOrEqual(10);
    expect(circuit.fixtures.filter(f => f.started).every(f => f.minutes >= 70)).toBe(true);
    closeSeniorSeason(test);
    const eligible = circuit.playingTime.minutes >= 900;
    if (eligible) reached++; else missing++;
    const candidate = { ...player, rating: 72, potential: 80 };
    expect(seniorCoachingPoint(test, candidate, 'Foundry Vale')).toBe(eligible);
    for (const patch of [{ id: 'other' }, { potential: 72 }, { rating: 85, potential: 90 }, { age: 24 }]) {
      expect(seniorCoachingPoint(test, { ...candidate, ...patch }, 'Foundry Vale')).toBe(false);
    }
    expect(seniorCoachingPoint(test, candidate, 'Other')).toBe(false);
  }
  expect(missing).toBeGreaterThan(0);
  expect(reached).toBeGreaterThan(0);
});

it.each([
  { seed: 'coach', minutes: 927, point: 1 },
  { seed: 'partnership', minutes: 896, point: 0 },
])('saves the term and applies the summer decision after $minutes minutes on the real calendar', ({ seed, minutes, point }) => {
  const c = owner(), funded = fundSeniorProject(c, c, 'coaching')!;
  // Fix only the circuit schedule. Both clubs play their entire season.
  funded.seniorClub!.seed = seed;
  const p = seniorLoanCandidates(funded).sort((a, b) => a.age - b.age)[0];
  p.rating = 74; p.potential = 90;
  let s = assignSeniorPlayer(funded, c.clubName, 1, p)!;
  expect(saveCareer(s)).toBe(true);
  s = loadCareer()!;
  expect(s.seniorClub!.project).toEqual(funded.seniorClub!.project);
  while (s.week < s.calendar.length) {
    const before = s.week;
    s = playNextEntry(s, { skipHalftime: true, noCoach: true }).state;
    expect(s.week).toBeGreaterThan(before);
  }
  const finalRating = s.loanedOut!.find(l => l.player.id === p.id)!.player.rating;
  const reviewed = finishSeason(s).state;
  expect(reviewed.seniorClub!.history[0].player!.minutes).toBe(minutes);
  expect(saveCareer(reviewed)).toBe(true);
  const next = startNextSeason(loadCareer()!);
  expect(next.squad.filter(a => a.name === p.name)).toHaveLength(1);
  expect(next.squad.find(a => a.name === p.name)!.rating).toBe(finalRating + point);
  expect(seniorProjectSpend(next)).toBe(0);
  expect(next.seniorClub!.history).toHaveLength(1);
  expect(saveCareer(next)).toBe(true);
  expect(loadCareer()!.squad.find(a => a.name === p.name)!.rating).toBe(finalRating + point);
}, 90_000);

it('previews the exact remaining cash, cancels, fails a save, then commits only the approved option', () => {
  let c = owner();
  let blocked = true;
  const desk = () => <SecondClubPanel career={c} onCommit={make => {
    const next = make(c);
    if (!next || blocked) return false;
    c = next;
    return true;
  }} />;
  const view = render(desk());
  const press = (text: string) => fireEvent.click(screen.getByText(text));
  press('Foundry Vale boardroom'); press('Four-season projects'); press('Review East stand lease');
  expect(screen.getByText(/£32.6m/)).toBeVisible();
  press('Cancel');
  expect(c.budget).toBe(40.57); expect(c.seniorClub!.project).toBeUndefined();
  press('Review Development partnership'); press('Confirm Development partnership');
  expect(screen.getByRole('status')).toHaveTextContent('could not save');
  expect(c.budget).toBe(40.57); expect(c.seniorClub!.project).toBeUndefined();
  blocked = false;
  press('Review East stand lease'); press('Confirm East stand lease');
  view.rerender(desk());
  expect(screen.getByText(/East stand lease · Year 1 of 4/)).toBeVisible();
  expect(c.budget).toBe(32.57);
  expect(screen.getByText('Gate receipts start at the first home match.')).toBeVisible();
  expect(screen.queryByText('Review Development partnership')).toBeNull();
  c = { ...c, week: c.calendar.length };
  view.rerender(desk());
  press('Senior circuit · 14/14 matchdays');
  expect(screen.getByRole('list', { name: 'Foundry Vale results' }).children).toHaveLength(14);
  expect(screen.getAllByText(/East stand · .* admissions/)).toHaveLength(7);
});

it('suggests a prospect below the limit and warns before a higher-rated player is assigned', () => {
  const c = owner(), funded = fundSeniorProject(c, c, 'coaching')!;
  const [star, prospect, ...others] = seniorLoanCandidates(funded);
  star.rating = 86;
  prospect.rating = 72;
  others.forEach(p => { p.rating = 85; });
  const commit = vi.fn(() => true);
  render(<SecondClubPanel career={funded} onCommit={commit} />);
  fireEvent.click(screen.getByText('Foundry Vale boardroom'));
  fireEvent.click(screen.getByText('Player development loan'));
  const select = screen.getByLabelText('Choose a player');
  expect(select).toHaveValue(prospect.id);
  expect(screen.getByText(/The extra point needs 900 minutes/)).toBeVisible();
  fireEvent.change(select, { target: { value: star.id } });
  expect(screen.getByText(/at this rating he cannot earn the extra point/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Loan ' + star.name + ' to Foundry Vale' })).toBeEnabled();
  expect(commit).not.toHaveBeenCalled();
});
