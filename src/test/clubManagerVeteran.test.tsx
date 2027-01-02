import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RetirementRegister, VeteranTalks } from '@/components/club-manager/VeteranTalks';
import { askVeteranToStay, staysThisSummer, veteranCandidate, veteranOffer } from '@/lib/clubManagerVeteran';
import {
  loadCareer, registerLeagueOverrides, SAVE_KEY, saveCareer, startCareer, startNextSeason, type CareerState, type CMPlayer,
} from '@/lib/clubManager';
import { saveFence } from '@/lib/saveFence';

const player = {
  name: 'Veteran Striker', id: 'v1', rating: 75, position: 'ST', potential: 80, age: 40, morale: 75, apps: 15, wage: 50, contractYears: 4,
} as CMPlayer;
const example = { clubName: 'Everton', squad: [player], season: 1, budget: 5, eraId: 'now' } as CareerState;
function closeCall(source: CareerState, id: string) {
  for (let worldSeed = 1; worldSeed <= 1024; worldSeed++) {
    const c = { ...source, worldSeed };
    const decision = (weeks: 4 | 12) => askVeteranToStay(c, id, weeks)?.squad.find(p => p.id === id)?.veteranTalk?.accepted;
    if (decision(4) === false && decision(12) === true) return c;
  }
  throw new Error('No close decision found');
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
});

describe('Club Manager veteran talks', () => {
  it('keeps an original signing through one summer without charging a stay bonus', () => {
    const founder = { ...player, contractYears: 2, foundingDeal: true as const };
    const career: CareerState = { ...example, squad: [founder], sandbox: true,
      customClub: { name: example.clubName } as NonNullable<CareerState['customClub']> };
    expect(veteranOffer(career, founder, 4)).toBeNull();
    expect(askVeteranToStay(career, founder.id, 12)).toBeNull();
    const aged = { ...founder, contractYears: 1, age: 41 };
    expect(staysThisSummer(aged, career)).toBe(true);
    for (const change of [{ age: 42 }, { contractYears: 0 }, { onLoan: true }, { foundingDeal: undefined }])
      expect(staysThisSummer({ ...aged, ...change }, career)).toBe(false);
    for (const change of [{ season: 2 }, { sandbox: undefined }, { customClub: undefined }, { clubName: 'Liverpool' }])
      expect(staysThisSummer(aged, { ...career, ...change })).toBe(false);
    expect(veteranOffer(career, player, 4)).not.toBeNull();
    expect(veteranCandidate(founder, { ...career, season: 2 })).toBe(true);
  });

  it('lets a larger offer change a close decision without rerolls or drawing on match randomness', () => {
    const rng = vi.spyOn(Math, 'random');
    const c = closeCall(example, player.id);
    const before = JSON.stringify(c);
    const no = askVeteranToStay(c, player.id, 4)!;
    const yes = askVeteranToStay(c, player.id, 12)!;
    expect(no.budget).toBe(5);
    expect(yes.budget).toBe(4.4);
    expect(yes.squad[0].veteranTalk).toMatchObject({ bonus: 0.6, accepted: true, season: 1, club: 'Everton' });
    expect(JSON.stringify(c)).toBe(before);
    expect(askVeteranToStay(JSON.parse(before), player.id, 4)).toEqual(no);
    for (const answer of [no, yes]) expect(askVeteranToStay(JSON.parse(JSON.stringify(answer)), player.id, 12)).toBeNull();
    expect(askVeteranToStay({ ...no, season: 2 }, player.id, 12)).not.toBeNull();
    expect(askVeteranToStay({ ...yes, season: 2 }, player.id, 12)).toBeNull();
    expect(rng).not.toHaveBeenCalled();
  });

  it('prices exact weeks, rewards usage and morale, and respects unhappy players and ageing', () => {
    const quote = (change: Partial<CMPlayer>) => veteranOffer(example, { ...player, ...change }, 4)!;
    expect(quote({ wage: 1 })).toMatchObject({ bonus: 0.004, remaining: 4.996, chance: 30 });
    expect(quote({ age: 32 }).chance).toBe(70);
    expect(quote({ wantsOut: true }).chance).toBe(8);
    expect(quote({ morale: 40 }).chance).toBe(10);
    expect(quote({ apps: 9 }).chance).toBe(18);
    expect(veteranOffer({ ...example, budget: 0.2 }, player, 4)).toMatchObject({ affordable: true, remaining: 0 });
    expect(veteranCandidate({ ...player, age: 32, name: 'Lionel Messi' }, { ...example, eraId: 'era2015' })).toBe(false);
  });

  it('blocks missing, duplicated, borrowed, expiring and ineligible players or unavailable funds', () => {
    for (const fields of [{ age: 31 }, { age: 41 }, { wage: undefined }, { wage: -10 }, { wage: NaN },
      { contractYears: 1 }, { contractYears: undefined }, { onLoan: true }, { morale: NaN }]) {
      expect(askVeteranToStay({ ...example, squad: [{ ...player, ...fields }] }, player.id, 4)).toBeNull();
    }
    for (const fields of [{ budget: NaN }, { budget: 0.19 }, { squad: [] }, { squad: [player, player] },
      { sacked: true }, { live: {} }, { wilderness: {} }, { pendingSummary: {} }, { retired: {} }]) {
      expect(askVeteranToStay({ ...example, ...fields } as CareerState, player.id, 4)).toBeNull();
    }
    const yes = askVeteranToStay(closeCall(example, player.id), player.id, 12)!;
    expect(staysThisSummer(yes.squad[0], yes)).toBe(true);
    expect(staysThisSummer(yes.squad[0], { ...yes, clubName: 'Chelsea' })).toBe(false);
    expect(staysThisSummer(yes.squad[0], { ...yes, season: 2 })).toBe(false);
    for (const change of [{ contractYears: 0 }, { onLoan: true }, { age: 42 }]) {
      expect(staysThisSummer({ ...yes.squad[0], ...change }, yes)).toBe(false);
    }
  });

  function summerFixture() {
    // A full world generates thousands of draws. Keep the deterministic
    // input without recording a mock call history for each club and season.
    vi.stubGlobal('Math', Object.create(Math, { random: { value: () => 0.62, writable: true, configurable: true } }));
    const start = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true });
    const active = start.squad.find(p => !p.onLoan && p.position !== 'GK')!;
    Object.assign(active, { ...player, id: active.id, name: active.name, wantsOut: false });
    start.budget = 5;
    const c = closeCall(start, active.id);
    const advance = (season: CareerState) => startNextSeason({ ...season,
      pendingSummary: { season: season.season, club: season.clubName, position: 10 } as NonNullable<CareerState['pendingSummary']> });
    const kept = (season: CareerState) => season.squad.find(p => p.id === active.id);
    return { c, active, advance, kept };
  }

  it('retires the veteran in the first summer without an offer', () => {
    const { c, advance, kept } = summerFixture();
    expect(kept(advance(c))).toBeUndefined();
  });

  it('retires the veteran in the first summer after a rejected offer', () => {
    const { c, active, advance, kept } = summerFixture();
    const rejected = askVeteranToStay(c, active.id, 4)!;
    expect(kept(rejected)?.veteranTalk?.accepted).toBe(false);
    expect(kept(advance(rejected))).toBeUndefined();
  });

  it('carries the paid promise through a real save and one summer, preserving expiry and the age limit', () => {
    const { c, active, advance, kept } = summerFixture();
    expect(saveCareer(askVeteranToStay(c, active.id, 12)!)).toBe(true);
    const loaded = loadCareer()!;
    expect(loaded.budget).toBe(4.4);
    expect(askVeteranToStay(loaded, active.id, 12)).toBeNull();
    const summer = advance(loaded);
    expect(kept(summer)).toMatchObject({ age: 41, contractYears: 3, veteranTalk: { accepted: true, season: 1 } });
    const retired = advance(summer);
    expect(kept(retired)).toBeUndefined();
    expect(retired.retiredLastSummer?.some(r => r.name === active.name && r.age === 42)).toBe(true);
  });

  it('keeps the latest summer available, searches older names and distinguishes an exit from retirement', () => {
    const ui = render(<RetirementRegister career={example} />);
    expect(ui.container).toBeEmptyDOMElement();
    ui.rerender(<RetirementRegister career={{ ...example, retiredNames: ['Álvarez', 'Fran', 'João'],
      retiredLastSummer: [{ name: 'Fran', age: 38, rating: 72 }],
      freeAgentsRetired: [{ name: 'João', age: 36, rating: 65 }],
      freeAgentsLeft: [{ name: 'Smith', age: 34, rating: 55 }] }} />);
    fireEvent.click(ui.getByText('Retirements (3)'));
    expect(ui.getByText('Fran').parentNode).toHaveTextContent('Squad · Age 38 · 72 OVR');
    expect(ui.getByText('João').parentNode).toHaveTextContent('Free agent · Age 36 · 65 OVR');
    expect(ui.queryByText('Smith')).toBeNull();
    fireEvent.change(ui.getByRole('searchbox'), { target: { value: 'alvarez' } });
    expect(ui.getByText('Álvarez')).toBeVisible();
    expect(ui.queryByText('João')).toBeNull();
  });

  it('requires confirmation, allows cancellation, and rejects a stale or unsaved offer', () => {
    const c = closeCall(example, player.id);
    let current: CareerState = c;
    let save = false;
    const onCommit = vi.fn((make: (state: CareerState) => CareerState | null) => {
      const next = make(current);
      if (!next || !save) return false;
      current = next;
      return true;
    });
    const ui = render(<VeteranTalks career={c} onCommit={onCommit} />);
    const click = (name: RegExp) => fireEvent.click(ui.getByRole('button', { name }));
    fireEvent.click(ui.getByText(/Veteran talks/));
    click(/12 weeks/);
    expect(ui.getByRole('status')).toHaveTextContent('4,400,000 left');
    click(/Cancel/);
    expect(onCommit).not.toHaveBeenCalled();
    click(/12 weeks/);
    click(/Send offer/);
    expect(ui.getByRole('alert')).toHaveTextContent('No bonus paid');
    expect(current).toBe(c);
    save = true;
    current = { ...c, budget: 3 };
    click(/Send offer/);
    expect(current.budget).toBe(3);
    ui.rerender(<VeteranTalks career={current} onCommit={onCommit} />);
    expect(ui.queryByText('Send offer')).toBeNull();
    click(/12 weeks/);
    click(/Send offer/);
    ui.rerender(<VeteranTalks career={current} onCommit={onCommit} />);
    expect(current.budget).toBe(2.4);
    expect(ui.getByRole('status')).toHaveTextContent('agreed to postpone');
    expect(ui.queryByText('Send offer')).toBeNull();
  });
});
