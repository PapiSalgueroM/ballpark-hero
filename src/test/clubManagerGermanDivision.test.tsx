import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { GERMAN_OPENING_ROSTERS } from '@/data/clubManagerGermanOpening';
import { germanSecondTierRecord } from '@/lib/soccerGermanSecondTier';
import { germanDivisionAt } from '@/lib/clubManagerGermanDivision';
import { germanDivisionClock } from '@/lib/clubManagerGermanClock';
import GermanDivisionPanel from '@/components/club-manager/GermanDivisionPanel';
import { germanDivisionSquad } from '@/lib/clubManagerGermanRoster';
import { recordWorldRosterTransfer, worldRosterClub, worldRosterView } from '@/lib/clubManagerWorldRoster';
import { bakedToCMPlayer, ensureEraRosters, loadCareer, playNextEntry, registerLeagueOverrides, resumeMatch,
  startCareer, trimCareer, type CareerState } from '@/lib/clubManager';
import { swapClubs } from '@/lib/clubManagerWorldEdit';
import { keyedRng } from '@/lib/keyedRng';

const years = [2005, 2010, 2015, 2020];
const options = { historicalGermanTier: 1, historicalMatchdayCover: 1 } as const;
const reopen = (state: CareerState) => loadCareer(JSON.stringify(trimCareer(state)))!;
function create(club = 'Bayern Munich') {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('second|' + club));
  return reopen(startCareer(club, 'era2020', undefined, undefined, undefined, undefined, options));
}

beforeAll(async () => { await ensureEraRosters('era2020'); });
afterEach(() => { cleanup(); registerLeagueOverrides(null); vi.restoreAllMocks(); });

it.each(years)('starts %i with the correct 18 clubs, prior strengths and a full XI per club', year => {
  const expected = germanSecondTierRecord(year)!;
  const clubs = GERMAN_OPENING_ROSTERS[year]!;
  const previous = germanSecondTierRecord(year - 1);
  const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('global RNG'); });
  const first = germanDivisionAt(year, 0, 0)!;
  expect(first.table.map(t => t.club)).toEqual(expected.map(t => t.club).sort());
  expect(first.table.every(t => t.pts === 0 && t.p === 0)).toBe(true);
  expect(first.reports).toEqual([]);
  expect(new Set(clubs.flatMap(t => t.players.map(p => p[0]))).size)
    .toBe([380, 399, 392, 401][years.indexOf(year)]);
  if (previous) for (const t of clubs) {
    const prior = previous.find(p => p.club === t.club);
    if (prior) expect(t.previous).toBe(prior.position);
    else expect(['up', 'down']).toContain(t.previous);
  }
  const mid = germanDivisionAt(year, 0, 17)!;
  const full = germanDivisionAt(year, 0, 34)!;
  expect(full.reports.slice(0, 17)).toEqual(mid.reports);
  expect(full.reports).not.toEqual(germanDivisionAt(year, 42, 34)!.reports);
  expect(new Set(full.reports.flat().map(g => g.home + '|' + g.away)).size).toBe(306);
  for (const team of full.table) {
    const xi = full.reports[0].find(g => g.home === team.club || g.away === team.club)!;
    const names = xi.home === team.club ? xi.homeXI : xi.awayXI;
    const players = team.players.filter(p => names.includes(p.name));
    expect(players).toHaveLength(11);
    expect(players.filter(p => p.role === 'GK')).toHaveLength(1);
    expect(team.players.reduce((n, p) => n + p.goals, 0)).toBe(team.gf);
    expect(team.players.reduce((n, p) => n + p.starts, 0)).toBe(34 * 11);
  }
  expect(random).not.toHaveBeenCalled();
});

it('declines unknown seasons, impossible rounds, invalid seeds and damaged membership', () => {
  for (const n of [NaN, Infinity, -1, 1.5, 0x100000000]) expect(germanDivisionAt(2020, n, 3)).toBeNull();
  for (const n of [NaN, Infinity, -1, 2.5, 35]) expect(germanDivisionAt(2020, 0, n)).toBeNull();
  expect(germanDivisionAt(2021, 123, 1)).toBeNull();
  const s = create();
  expect(germanDivisionClock({ ...s, historicalGermanTier: undefined })).toBeNull();
  expect(germanDivisionClock({ ...s, worldSeed: undefined })).toBeNull();
  expect(germanDivisionClock({ ...s, season: 0 })).toBeNull();
  expect(germanDivisionClock({ ...s, table: s.table.slice(1) })).toBeNull();
  expect(germanDivisionClock({ ...s, table: s.table.map(() => s.table[0]) })).toBeNull();
  expect(germanDivisionClock({ ...s, table: s.table.map((t, i) => i ? t : { ...t, w: 1 }) })).toBeNull();
});

it('keeps unmarked, present-day, edited and isolated challenges outside the division', () => {
  const make = (era: string, opts = {}, edits?: Record<string, string[]>) =>
    startCareer('Bayern Munich', era, undefined, undefined, undefined, edits, opts);
  const edit = swapClubs(null, 'Arsenal', 'Bayern Munich', 'era2020')!;
  for (const s of [make('era2020'), make('now', options), make('era2020', options, edit),
    make('era2020', { ...options, noWorldComps: true })]) {
    expect(s.historicalGermanTier).toBeUndefined();
    expect(germanDivisionClock(s)).toBeNull();
  }
});

it('only advances after full time and ignores cup nights, including through a saved half', () => {
  let state = create();
  const seed = state.worldSeed;
  expect(germanDivisionClock(state)).toEqual({ year: 2020, seed, completed: 0, archive: false });
  let leagues = 0, other = 0;
  for (let i = 0; i < 14 && (!other || !leagues); i++) {
    const result = playNextEntry(state, { noCoach: true });
    const half = result.state;
    if (result.kind === 'halftime') {
      expect(germanDivisionClock(half)?.completed).toBe(leagues);
      const saved = reopen(half);
      expect(germanDivisionClock(saved)).toEqual(germanDivisionClock(half));
      state = resumeMatch(saved).state;
    } else state = half;
    const played = state.table[0].w + state.table[0].d + state.table[0].l;
    if (played > leagues) leagues++;
    else if (result.kind === 'halftime') other++;
    expect(germanDivisionClock(state)).toEqual({ year: 2020, seed, completed: leagues, archive: false });
  }
  expect(other).toBeGreaterThan(0);
  expect(leagues).toBeGreaterThan(0);
  expect(germanDivisionClock(reopen(state))).toEqual(germanDivisionClock(state));
});

it('follows the German calendar when the manager works in England', () => {
  let s = create('Arsenal');
  for (let i = 0; i < 8 && (s.world?.bundesliga2020?.round ?? 0) < 2; i++) {
    s = playNextEntry(s, { skipHalftime: true, noCoach: true }).state;
    expect(germanDivisionClock(s)?.completed).toBe(s.world!.bundesliga2020.round);
  }
  expect(germanDivisionClock(reopen(s))?.completed).toBeGreaterThan(0);
});

it('offers played rounds only and follows the selected squad, score and starting eleven', () => {
  const { rerender } = render(<GermanDivisionPanel year={2015} seed={9} completed={0} />);
  expect(screen.queryByLabelText('Results by round')).toBeNull();
  expect(screen.getByText(/No results yet/)).toBeTruthy();
  const board = screen.getByRole('table', { name: 'Second division live standings' });
  expect(within(board).getAllByRole('button')).toHaveLength(18);
  rerender(<GermanDivisionPanel year={2015} seed={9} completed={7} />);
  const round = screen.getByLabelText('Results by round');
  expect(within(round).getAllByRole('option')).toHaveLength(7);
  const data = germanDivisionAt(2015, 9, 7)!;
  const g = data.reports[1][4];
  fireEvent.change(screen.getByLabelText('Follow a club'), { target: { value: g.away } });
  fireEvent.change(round, { target: { value: '2' } });
  expect(screen.getByText(g.home + ' ' + g.hg + '-' + g.ag + ' ' + g.away, { selector: '[data-division-score]' })).toBeTruthy();
  fireEvent.click(screen.getByText(g.away + ' squad', { exact: false }));
  const squad = screen.getByRole('table', { name: g.away + ' squad' });
  const xi = Array.from(squad.querySelectorAll('[data-xi]'));
  expect(xi).toHaveLength(11);
  for (const name of g.awayXI) expect(xi.some(r => r.textContent!.includes(name))).toBe(true);
});

it.each(years)('keeps %i signings with one employer after two summers and a saved move', async year => {
  const era = 'era' + year;
  await ensureEraRosters(era);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('movement|' + year));
  const state = reopen(startCareer('Bayern Munich', era, undefined, undefined, undefined, undefined, options));
  const seed = state.worldSeed!;
  const [first, second] = GERMAN_OPENING_ROSTERS[year]!;
  const pick = (elapsed: number) => germanDivisionSquad(year, seed, first.club, elapsed);
  const opening = pick(0);
  const later = pick(2);
  const current = later.find(p => p.since === 0)!;
  const original = opening.find(p => p.worldRosterKey === current.worldRosterKey)!;
  expect(current.a).toBe(original.a + 2);
  expect(current.n).toBe(original.n);
  expect(current.p).toBe(original.p);
  expect(pick(2)).toEqual(later);
  expect(pick(0)).toEqual(opening);
  const player = bakedToCMPlayer(original);
  const sent = recordWorldRosterTransfer(state, { from: first.club, to: second.club, kind: 'permanent', player, since: 0 });
  const restored = reopen(sent);
  expect(worldRosterView(restored)?.records.find(r => r.key === player.worldRosterKey)?.owner).toBe(second.club);
  expect(worldRosterClub(restored, first.club, opening.map(bakedToCMPlayer))).toHaveLength(opening.length - 1);
  expect(worldRosterClub(restored, second.club, []).map(p => p.name)).toEqual([player.name]);
  const back = recordWorldRosterTransfer(restored, { from: second.club, to: first.club, kind: 'permanent', player, since: 0 });
  expect(worldRosterClub(reopen(back), first.club, opening.map(bakedToCMPlayer))).toHaveLength(opening.length);
  expect(worldRosterClub(reopen(back), second.club, [])).toHaveLength(0);
});

it('keeps estimated roles broad and separates the archived XI from this season’s squad', () => {
  const { rerender } = render(<GermanDivisionPanel year={2005} seed={7} completed={34} />);
  const club = '1860 München';
  fireEvent.change(screen.getByLabelText('Follow a club'), { target: { value: club } });
  fireEvent.click(screen.getByText('Squad values · 2005-06'));
  const opening = screen.getByRole('table', { name: club + ' player values' });
  expect(within(opening).getByText('Daniel Baier').textContent).toContain('CDM');
  expect(within(opening).getByText('Fabian Lamotte').textContent).toContain('DEF');
  const last = document.querySelector('[data-division-score]')!.textContent;
  rerender(<GermanDivisionPanel year={2005} seed={7} completed={34} elapsed={20} />);
  expect(screen.getByText('Squad changes · 2025-26')).toBeTruthy();
  const current = screen.getByRole('table', { name: club + ' player values' });
  expect(within(current).getAllByText(/Generated/).length).toBeGreaterThan(0);
  expect(document.querySelector('[data-division-score]')!.textContent).toEqual(last);
  expect(screen.getByText(/remain from 2005-06/)).toBeTruthy();
});

it('declines unknown clubs, unsupported editions and invalid projection inputs', () => {
  for (const n of [Infinity, NaN, -1, 0.1, 101]) expect(germanDivisionSquad(2015, 0, 'Nürnberg', n)).toEqual([]);
  expect(germanDivisionSquad(2015, 0, 'Bayern Munich', 0)).toEqual([]);
  expect(germanDivisionSquad(2006, 0, 'Nürnberg', 0)).toEqual([]);
  expect(germanDivisionSquad(2015, -1, 'Nürnberg', 0)).toEqual([]);
  expect(germanDivisionSquad(2015, 0, '__proto__', 3)).toEqual([]);
});
