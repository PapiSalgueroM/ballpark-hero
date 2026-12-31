import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClubManagerNationalLineup } from '@/components/club-manager/ClubManagerNationalLineup';
import { finishSeason, FORMATIONS, leaveNationJob, loadCareer, saveCareer, SAVE_KEY, startCareer, startNextSeason, type CareerState } from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { nationalFinalsView, playNationalFinal } from '@/lib/clubManagerNationalFinals';
import { nationalProspects, recordNationalStarts, type NationalCommitment } from '@/lib/clubManagerNationalProspects';
import { nationalQualifierView, playNationalQualifier } from '@/lib/clubManagerNationalQualifiers';
import { defaultNationalSquad, defaultNationalXI, nationalAvailability, nationalCallUpPool, nationalPool,
  resolveNationalXI, selectedNationalXI, setNationalSquad, setNationalXI, type NationalPlayer } from '@/lib/clubManagerNationalXI';
import { keyedRng } from '@/lib/keyedRng';
import { gradeFit } from '@/lib/positionFit';
import { saveFence } from '@/lib/saveFence';

const year = 2028;
const job = (nation: string) => ({ nation, since: 1, played: 0, won: 0, lastResult: null, lastYear: null });
function setup(nation = 'England', parent = 'Ireland') {
  const base: CareerState = { ...startCareer('Everton'), startYear: 2027, nationJob: job(nation) };
  const { eligible, prospects } = nationalAvailability(base);
  const target = prospects.find(p => p.origin.parent === parent)!;
  const xi = defaultNationalXI(1, eligible);
  const keys = defaultNationalSquad(eligible, xi);
  const out = eligible.find(p => !xi.includes(p.key) && p.position !== 'GK' && keys.includes(p.key))!;
  const request = { year, keys: keys.map(k => k === out.key ? target.key : k) };
  const normal = setNationalXI(setNationalSquad(base, { year, keys })!, { year, formation: 1, keys: xi })!;
  const bench = setNationalSquad(normal, request)!;
  const plan = { year, formation: 1, keys: xi.map((k, i) => i === 1 ? target.key : k) };
  const started = setNationalXI(bench, plan)!;
  const other = { ...base, nationJob: job(parent) };
  return { base, normal, bench, started, target, other, request, plan, out };
}

function reopen(state: CareerState) {
  expect(saveCareer(state)).toBe(true);
  return loadCareer()!;
}
function end(state: CareerState) {
  return finishSeason({ ...state, week: state.calendar.length }).state;
}

describe('Dual-national call-ups', () => {
  beforeEach(() => {
    saveFence.release(SAVE_KEY);
    localStorage.clear();
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('competitive debuts'));
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); saveFence.release(SAVE_KEY); });

  it('finds a full side across all shapes without wasting a scarce specialist or mutating a saved lineup', () => {
    const { normal } = setup();
    const pool = nationalPool(normal);
    const before = JSON.stringify(normal.nationJob);
    for (const [i, formation] of FORMATIONS.entries()) {
      const keys = defaultNationalXI(i, pool);
      expect(new Set(keys).size).toBe(11);
      const side = resolveNationalXI({ keys, formation: i, year }, pool)!;
      side.xi.forEach((p, slot) => {
        expect(gradeFit([p.position, ...(p.secondaryPositions ?? [])], formation.slots[slot].allowed)).toMatch(/^(natural|family)$/);
      });
      expect(defaultNationalXI(i, pool)).toEqual(keys);
    }
    expect(JSON.stringify(normal.nationJob)).toEqual(before);
  });

  it('keeps a versatile defender for the centre and fills only real positions in an incomplete squad', () => {
    const pool: NationalPlayer[] = (['GK', 'RB', 'CB', 'CB', 'LB', 'RM', 'CM', 'CM', 'LM', 'ST', 'ST'] as const)
      .map((position, i) => ({ key: String(i), name: String(i), position, age: 20, rating: i === 1 ? 55 : 95, club: null }));
    const keys = defaultNationalXI(1, pool);
    expect(keys[1]).toBe('1');
    expect(new Set(keys.slice(2, 4))).toEqual(new Set(['2', '3']));
    expect(defaultNationalXI(1, pool.slice(1))[0]).toBe('');
    const thin = defaultNationalXI(1, [pool[0], pool[2], pool[2], pool[3]]);
    expect(thin[0]).toBe('0');
    expect(new Set(thin.filter(Boolean))).toEqual(new Set(['0', '2', '3']));
    expect(thin.filter(Boolean)).toHaveLength(3);
    expect(defaultNationalXI(1, [])).toEqual(Array(11).fill(''));
  });

  it('shares a generated identity across two teams without changing real players, RNG or automatic call-ups', () => {
    const { base, other, target, plan, normal, started } = setup();
    const before = JSON.stringify(base);
    const source = vi.spyOn(Math, 'random');
    source.mockClear();
    expect(nationalProspects(other, year)).toContainEqual(target);
    expect(nationalProspects({ ...base, nationJob: job('Spain') }, year)).not.toContainEqual(target);
    expect(nationalProspects({ ...base, worldSeed: 0 }, year)).not.toContainEqual(target);
    expect(nationalAvailability({ ...base, eraId: 'era2010' }).prospects).toEqual([]);
    expect(nationalAvailability({ ...base, startYear: undefined }).prospects).toEqual([]);
    expect(nationalAvailability({ ...base, startYear: 2028 }).prospects).toEqual([]);
    expect(nationalPool(base).some(p => p.origin)).toBe(false);
    expect(nationalCallUpPool(nationalAvailability(started)).filter(p => p.key === target.key)).toHaveLength(1);
    expect(setNationalXI(base, plan)).toBeNull();
    expect(setNationalXI(normal, plan)).toBeNull();
    expect(setNationalSquad(started, null)!.nationJob?.xi).toBeUndefined();
    expect(nationalPool(setNationalSquad(started, null)!)).toEqual(nationalPool(base));
    expect(source).not.toHaveBeenCalled();
    expect(JSON.stringify(base)).toBe(before);
  });

  it('lets an unused reserve choose the other team after a reload, even after simulating the whole summer', () => {
    const { bench, target, normal, other } = setup();
    const held = reopen(bench);
    expect(held.nationJob?.xi).toEqual(normal.nationJob?.xi);
    const next = startNextSeason(held);
    expect(next.nationalCommitments).toBeUndefined();
    expect(next.nationCampaign?.squad).toContainEqual(expect.objectContaining({ name: target.name, generated: true }));
    expect(next.nationCampaign?.xi?.players.some(p => p.generated)).toBe(false);
    const pool = nationalPool(other);
    const xi = defaultNationalXI(0, pool);
    const keys = defaultNationalSquad(pool, xi);
    const index = keys.findIndex(key => !xi.includes(key) && pool.find(p => p.key === key)?.position !== 'GK');
    keys[index] = target.key;
    const called = setNationalSquad({ ...held, nationJob: other.nationJob }, { year, keys })!;
    xi[1] = target.key;
    const picked = setNationalXI(called, { year, formation: 0, keys: xi })!;
    const ireland = reopen(startNextSeason(picked));
    expect(ireland.nationalCommitments).toEqual([{ key: target.key, year, stage: 'qualifying', nation: 'Ireland' }]);
    expect(nationalProspects({ ...bench, nationalCommitments: ireland.nationalCommitments }, year)).not.toContainEqual(target);
    expect(setNationalSquad({ ...bench, nationalCommitments: ireland.nationalCommitments }, bench.nationJob!.squad!)).toBeNull();
  });

  it('records one competitive debut across all ten qualifying games, then keeps the commitment if the player is benched', () => {
    const { started, bench, target, other } = setup();
    let career = end(started);
    const first = nationalQualifierView(career)!.next!.id;
    expect(playNationalQualifier(career, 'stale')).toBeNull();
    expect(career.nationalCommitments).toBeUndefined();
    const choice = { key: target.key, nation: 'England', year, stage: 'qualifying' };
    career = reopen(playNationalQualifier(career, first)!);
    expect(career.nationalCommitments).toEqual([choice]);
    expect(playNationalQualifier(career, first)).toBeNull();
    expect(nationalProspects({ ...career, nationJob: other.nationJob }, year).some(p => p.key === target.key)).toBe(false);
    expect(startNextSeason(career)).toBe(career);
    for (let i = 1; i < 10; i++) career = playNationalQualifier(career, nationalQualifierView(career)!.next!.id)!;
    expect(career.nationalCommitments).toEqual([choice]);
    const after = startNextSeason(setNationalXI(career, bench.nationJob!.xi!)!);
    expect(after.nationCampaign?.committed).toEqual([target.name]);
    expect(after.nationCampaign?.xi?.players.some(p => p.generated)).toBe(false);
    expect(after.nationalCommitments).toEqual([choice]);
  });

  it('settles a finals start on automatic entry, never on selection alone or a change after the last game', () => {
    const { started, bench, target } = setup('Argentina', 'Italy');
    const choice = { key: target.key, nation: 'Argentina', year, stage: 'finals' };
    expect(startNextSeason(started).nationalCommitments).toEqual([choice]);
    let career = end(started);
    expect(nationalQualifierView(career)).toBeNull();
    const id = nationalFinalsView(career)!.next!.id;
    expect(playNationalFinal(career, 'stale')).toBeNull();
    career = reopen(playNationalFinal(career, id)!);
    expect(career.nationalCommitments).toEqual([choice]);
    expect(playNationalFinal(career, id)).toBeNull();
    const complete = (state: CareerState) => {
      let next = nationalFinalsView(state)?.next;
      while (next) {
        state = playNationalFinal(state, next.id)!;
        next = nationalFinalsView(state)?.next;
      }
      return state;
    };
    expect(startNextSeason(complete(career)).nationalCommitments).toEqual([choice]);
    const late = setNationalXI(complete(end(bench)), started.nationJob!.xi!)!;
    expect(startNextSeason(late).nationalCommitments).toBeUndefined();
  });

  it('preserves the decision through resignation, club change and a season without an international job', () => {
    const { started, target, other } = setup();
    const season = reopen(leaveNationJob(startNextSeason(started)));
    expect(season.nationalCommitments).toHaveLength(1);
    const joined = joinClubNow({ ...season, jobHunt: { ...emptyJobHunt(season.season),
      open: { club: 'Manchester City', league: 'Premier League', tier: 1, season: season.season,
        week: season.week, matchesLeft: 0, roll: 0.1, status: 'accepted' } } })!;
    expect(joined.clubName).toBe('Manchester City');
    const later = reopen(startNextSeason(joined));
    expect(later.worldSeed).toBe(started.worldSeed);
    expect(later.nationalCommitments).toEqual(season.nationalCommitments);
    expect(nationalProspects({ ...later, nationJob: other.nationJob }, year).some(p => p.key === target.key)).toBe(false);
    const back = { ...later, nationJob: job('England') };
    const grown = nationalPool(back).find(p => p.key === target.key)!;
    expect(grown).toMatchObject({ name: target.name, age: target.age + 2, origin: { choice: season.nationalCommitments![0] } });
    expect(grown.rating).toBeGreaterThan(target.rating);
    expect(nationalProspects(back, target.origin.intake + 16).find(p => p.key === target.key)?.age).toBe(34);
    expect(nationalProspects(back, target.origin.intake + 18).some(p => p.key === target.key)).toBe(false);
  });

  it('rejects conflicting or broken records, stale invitations, duplicate keys and incomplete lineups', () => {
    const { base, started, request, target } = setup();
    const choice: NationalCommitment = { key: target.key, nation: 'England', year, stage: 'qualifying' };
    const selection = selectedNationalXI(started, year)!;
    for (const invalid of [[choice, { ...choice, nation: 'Ireland' }], [{ ...choice, year: year + 2 }],
      [{ ...choice, nation: 'Germany' }], [{ ...choice, stage: 'friendly' }], {}]) {
      const career = { ...started, nationalCommitments: invalid as NationalCommitment[] };
      expect(nationalProspects(career, year).some(p => p.key === target.key)).toBe(false);
      expect(selectedNationalXI(career, year)).toBeNull();
      expect(setNationalSquad(career, request)).toBeNull();
    }
    expect(setNationalSquad(base, { ...request, year: year + 2 })).toBeNull();
    expect(setNationalSquad(base, { year, keys: request.keys.map((k, i) => i === 0 ? target.key : k) })).toBeNull();
    expect(recordNationalStarts(started, year, selection.xi.slice(1), 'qualifying')).toBe(started);
    expect(recordNationalStarts(base, year, selection.xi, 'qualifying')).toBe(base);
  });

  it('requires a deliberate outfield swap, allows cancel and saves only the confirmed 26', () => {
    const { normal, target, request, out } = setup();
    const confirm = vi.fn(() => true);
    render(<ClubManagerNationalLineup career={normal} year={year} name="Euros" onSave={() => true} onSaveSquad={confirm} onBack={() => {}} />);
    const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
    click('Edit national call-ups');
    fireEvent.click(screen.getByText(/Dual-national prospects/));
    fireEvent.change(screen.getByLabelText('Dual-national prospect'), { target: { value: target.key } });
    expect(screen.getByText(/Parent from Ireland/)).toBeVisible();
    const list = screen.getByLabelText(/Make room for/);
    expect(within(list).getAllByRole('option')).toHaveLength(14);
    expect(screen.getByRole('button', { name: 'Add to squad' })).toBeDisabled();
    fireEvent.change(list, { target: { value: out.key } });
    click('Add to squad');
    expect(confirm).not.toHaveBeenCalled();
    click('← Starting XI');
    expect(confirm).not.toHaveBeenCalled();
    click('Edit national call-ups');
    fireEvent.click(screen.getByText(/Dual-national prospects/));
    fireEvent.change(screen.getByLabelText('Dual-national prospect'), { target: { value: target.key } });
    fireEvent.change(screen.getByLabelText(/Make room for/), { target: { value: out.key } });
    click('Add to squad');
    click('Save national squad');
    expect(confirm).toHaveBeenCalledExactlyOnceWith(request);
  });
});
