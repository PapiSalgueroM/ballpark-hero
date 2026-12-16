import { recordCompletion, resetMocks } from './dailyReload/mocks';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { reloadToRetryChunk } from '@/lib/freshBuild';
import { hasPendingSaves } from '@/lib/safeStorage';
import * as engine from '@/lib/stadiumTycoon';
import type { TicketPolicy, TycoonState } from '@/lib/stadiumTycoon';
import { mountPage } from './dailyReload/harness';
import StadiumTycoon from '@/pages/StadiumTycoon';
import * as original from '../../scripts/fixtures/tycoon1080Baseline/stadiumTycoon';
import { useStadiumTycoon } from '@/hooks/useStadiumTycoon';
import TicketPolicyCard from '@/components/tycoon/TicketPolicyCard';
import corpus from './fixtures/tycoonSaves.json';

type TicketTerms = { id: TicketPolicy; label: string; gate: number; demand: number; growth: number };
const helpFixture = vi.hoisted(() => ({
  rows: null as TicketTerms[] | null,
  clone: null as (() => TicketTerms[]) | null,
}));
vi.mock('@/lib/stadiumTycoon', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/stadiumTycoon')>();
  helpFixture.clone = () => real.TICKET_POLICIES.map(row => ({ ...row }));
  const terms = new Proxy([] as TicketTerms[], {
    get(_target, key) { return Reflect.get(helpFixture.rows ?? real.TICKET_POLICIES, key); },
    has(_target, key) { return key in (helpFixture.rows ?? real.TICKET_POLICIES); },
  });
  return { ...real, TICKET_POLICIES: terms };
});

const EPOCH = 1767225600000;
const policies: TicketPolicy[] = ['community', 'standard', 'premium'];
let elapsed = 0;
let frame: FrameRequestCallback | null = null;
let latest: ReturnType<typeof useStadiumTycoon>;
function Probe() {
  latest = useStadiumTycoon();
  return <TicketPolicyCard state={latest.state} onSelect={latest.doSetTicketPolicy} saveFailed={latest.ticketSaveFailed} onRetrySave={latest.retryTicketSave} />;
}
function stream(seed: number) {
  let value = seed >>> 0;
  const out = { draws: 0, next: () => {
    out.draws += 1;
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  } };
  return out;
}
function advance(ms: number) {
  for (let i = 0; i < ms / 16; i += 1) {
    elapsed += 16;
    const cb = frame;
    frame = null;
    act(() => cb?.(elapsed));
  }
}
function visibility(visible: boolean) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: visible ? 'visible' : 'hidden' });
  act(() => document.dispatchEvent(new Event('visibilitychange')));
}
function chosen(policy: TicketPolicy, state = engine.newTycoon(EPOCH)) {
  return engine.setTicketPolicy(state, policy);
}
function equalMetrics(container: HTMLElement, state: TycoonState) {
  const expected = engine.ticketEconomy(state);
  const keys = { crowd: expected.crowd, gate: expected.gatePerSec, concessions: expected.concessionsPerSec, other: expected.otherPerSec, total: expected.totalPerSec, growth: expected.growthPerSec };
  for (const [key, value] of Object.entries(keys)) {
    expect(Number(container.querySelector(`[data-ticket-value="${key}"]`)?.getAttribute('data-value')), key).toBe(value);
  }
}
beforeEach(() => {
  helpFixture.rows = null;
  elapsed = 0;
  frame = null;
  localStorage.clear();
  resetMocks();
  vi.spyOn(Date, 'now').mockImplementation(() => EPOCH + elapsed);
  vi.spyOn(performance, 'now').mockImplementation(() => elapsed);
  vi.spyOn(Math, 'random').mockImplementation(stream(1080).next);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frame = cb; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => { frame = null; });
  visibility(true);
});
afterEach(() => {
  try { cleanup(); } finally {
    helpFixture.rows = null;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});

describe('Stadium ticket policy', () => {
  it('independent upgrade purchase keeps original cost and money accounting', () => {
    const initial = engine.newTycoon(EPOCH);
    expect(engine.costOf(initial, 'tickets')).toBe(25);
    const bought = engine.buy(initial, 'tickets');
    expect(bought.money).toBe(15);
    expect(bought.levels.tickets).toBe(1);
    expect(bought).toEqual(original.buy(original.newTycoon(EPOCH), 'tickets'));
  });

  it('Standard keeps exact original trajectories events and random draws', () => {
    /* Round 1532 bridge: the Round 1080 engine scores on the old lines and this one
       on the shared scoring law, so both arms read the same stream lifted to at least
       0.2, where neither side can score in either engine (the old cap is 0.16 a
       minute, the law's 4.2 / 90), and the rivals' own rows are dropped: their
       fixtures play the league's seeded stream at the law's chances on purpose. What
       Round 1080 claimed still holds: a Standard club's money, crowd, taps, boost
       and its own row are the pre 1080 game. 374 seconds is under three matches, so
       no season ends inside the run (asserted). */
    const ownRow = (state: TycoonState) => {
      if (!state.league) return state;
      const { clubs, results: _results, ...league } = state.league;
      return { ...state, league: { ...league, clubs: clubs.slice(0, 1) } };
    };
    for (const seed of [1, 29, 901, 8117]) {
      let live = engine.newTycoon(EPOCH);
      let old = original.newTycoon(EPOCH);
      const a = stream(seed), b = stream(seed);
      const quietA = () => Math.max(a.next(), 0.2), quietB = () => Math.max(b.next(), 0.2);
      for (let i = 0; i < 1800; i += 1) {
        if (i % 5 === 0) { live = engine.tap(live); old = original.tap(old); }
        if (i % 37 === 0) { live = engine.buy(live, 'tickets'); old = original.buy(old, 'tickets'); }
        if (i % 61 === 0) { live = engine.buy(live, 'lights'); old = original.buy(old, 'lights'); }
        if (i % 97 === 0) { live = engine.activateBoost(live); old = original.activateBoost(old); }
        const current = engine.tick(live, 0.208, quietA), baseline = original.tick(old, 0.208, quietB);
        expect(current.events.some(e => e.kind === 'title' || e.kind === 'seasonEnd')).toBe(false);
        const settledDay = current.state.league?.matchday;
        if (settledDay !== live.league?.matchday) {
          const crowd = engine.attendance({ ...live, fanbase: live.fanbase + engine.fanGrowthPerSec(live) * 0.208 });
          expect(current.state.league?.results?.at(-1)).toEqual({ day: settledDay, gf: 0, ga: 0, attendance: crowd, ticketOffer: { policy: 'standard', seats: engine.capacity(live) } });
        }
        expect({ ...current, state: ownRow(current.state) }).toEqual({ ...baseline, state: ownRow(baseline.state as TycoonState) });
        live = current.state; old = baseline.state;
      }
      expect(a.draws).toBe(b.draws);
      expect(a.draws).toBeGreaterThan(0);
      const saved = (text: string) => ownRow(JSON.parse(text));
      expect(saved(engine.serializeTycoon(live, EPOCH))).toEqual(saved(original.serializeTycoon(old, EPOCH)));
      expect(engine.offlineEarnings(live, EPOCH + 36_000_000)).toBe(original.offlineEarnings(old, EPOCH + 36_000_000));
    }
  });

  it('keeps each matchday offer and crowd after new stands, another season and a reload', () => {
    const finish = (state: TycoonState) => engine.tick({ ...state, minute: 89 }, 1.5, () => 1).state;
    let state = { ...engine.newTycoon(EPOCH), fanbase: 200 };
    state = engine.setTicketPolicy(state, 'premium');
    const quote = engine.standsConstructionQuote(state)!;
    state = engine.bookStandsConstruction(state, state.rep, quote.opensAfterMatch, quote.cost);
    state = finish(finish(state));
    expect(engine.capacity(state)).toBe(160);
    state = engine.setTicketPolicy(state, 'community');
    for (let day = 2; day < engine.leagueShape(0).matchdays; day += 1) state = finish(state);
    state = engine.playAwayMatchdays(state, 1, () => 1).state;
    const loaded = engine.deserializeTycoon(engine.serializeTycoon(state, EPOCH), EPOCH)!;
    const firstSeason = loaded.lastCompletedLeague!;
    expect(firstSeason.results?.slice(0, 2).map(row => [row.ticketOffer, row.attendance])).toEqual([
      [{ policy: 'premium', seats: 120 }, 120],
      [{ policy: 'premium', seats: 120 }, 120],
    ]);
    expect(firstSeason.results?.[2]).toMatchObject({ ticketOffer: { policy: 'community', seats: 160 }, attendance: 160 });
    expect(loaded.league!.results?.[0]).toMatchObject({ ticketOffer: { policy: 'community', seats: 160 } });
    render(<TicketPolicyCard state={loaded} onSelect={vi.fn()} saveFailed={false} onRetrySave={vi.fn()} />);
    const recent = screen.getByText('Recent ticket offers at full time').closest('details')!;
    fireEvent.click(recent.querySelector('summary')!);
    expect([...recent.querySelectorAll('li')].map(row => row.textContent)).toEqual([
      'Season 2, match 1 · Community160 / 160 seats filled',
      'Season 1, match 5 · Community160 / 160 seats filled',
      'Season 1, match 4 · Community160 / 160 seats filled',
    ]);
  });

  it('shows older results without inventing a price or capacity', () => {
    const settled = engine.playAwayMatchdays(engine.newTycoon(EPOCH), 1, () => 1).state;
    const row = settled.league!.results![0];
    const { ticketOffer: offer, ...legacy } = row;
    expect(offer).toEqual({ policy: 'standard', seats: 120 });
    for (const invalid of [undefined, { policy: 'unknown', seats: 120 }, { policy: 'premium', seats: 121 }, { policy: 'community', seats: 0 }]) {
      const raw = JSON.stringify({ ...settled, league: { ...settled.league, results: [{ ...row, ticketOffer: invalid }] } });
      const loaded = engine.deserializeTycoon(raw, EPOCH)!;
      expect(loaded.league?.results).toEqual([legacy]);
      const view = render(<TicketPolicyCard state={loaded} onSelect={vi.fn()} saveFailed={false} onRetrySave={vi.fn()} />);
      expect(screen.queryByText('Recent ticket offers at full time')).toBeNull();
      view.unmount();
    }
  });

  it('existing save corpus keeps the exact original normalized shape', () => {
    for (const entry of corpus.entries.filter(row => row.key === 'stadium')) {
      expect(engine.deserializeTycoon(entry.raw, corpus.now), entry.name).toEqual(original.deserializeTycoon(entry.raw, corpus.now));
    }
    expect(engine.serializeTycoon(engine.newTycoon(EPOCH), EPOCH)).toBe(original.serializeTycoon(original.newTycoon(EPOCH), EPOCH));
  });

  it('policy migration accepts only supported values and remains readable by the old loader', () => {
    for (const invalid of ['standard', 'luxury', '', 7, null, {}, ['premium']]) {
      const loaded = engine.deserializeTycoon(JSON.stringify({ ...engine.newTycoon(EPOCH), ticketPolicy: invalid }), EPOCH)!;
      expect(loaded).not.toHaveProperty('ticketPolicy');
      expect(engine.ticketPolicyOf(loaded)).toBe('standard');
    }
    for (const policy of policies) {
      const raw = engine.serializeTycoon(chosen(policy), EPOCH);
      const loaded = engine.deserializeTycoon(raw, EPOCH)!;
      expect(engine.ticketPolicyOf(loaded)).toBe(policy);
      const oldLoaded = original.deserializeTycoon(raw, EPOCH)!;
      const { ticketPolicy: _ignored, ...oldFields } = oldLoaded as TycoonState;
      expect(oldFields).toEqual(original.deserializeTycoon(original.serializeTycoon(original.newTycoon(EPOCH), EPOCH), EPOCH));
    }
  });

  it('actual tick earnings and crowd follow the offered gate and finite demand', () => {
    const expected = { standard: [90, 4.5], community: [90, 3.825], premium: [67, 4.1875] };
    for (const policy of policies) {
      const state = chosen(policy);
      const [crowd, rate] = expected[policy];
      expect(engine.attendance(state)).toBe(crowd);
      expect(engine.incomePerSec(state)).toBeCloseTo(rate, 12);
      const next = engine.tick(state, 1, () => 0.99).state;
      expect(next.money - state.money).toBeCloseTo(rate, 12);
      expect(next.lifetime - state.lifetime).toBeCloseTo(rate, 12);
      for (const fans of [0, 1.9, 90.9, 120, 240, 10_000]) {
        const count = engine.attendance({ ...state, fanbase: fans });
        expect(count).toBeLessThanOrEqual(Math.min(engine.capacity(state), Math.floor(fans)));
        expect(Number.isInteger(count)).toBe(true);
      }
    }
  });

  it('parking and payroll never receive the gate multiplier and concessions use actual crowd', () => {
    const state = { ...engine.newTycoon(EPOCH), fanbase: 200, levels: { ...engine.newTycoon(EPOCH).levels, tickets: 3, snacks: 4, shop: 2, parking: 2 }, staffLevels: { steward: 3 } };
    const other = engine.ticketEconomy(state).otherPerSec;
    for (const policy of policies) {
      const active = chosen(policy, state), row = engine.ticketEconomy(active);
      expect(row.otherPerSec).toBe(other);
      const noOther = { ...active, levels: { ...active.levels, parking: 0 }, staffLevels: {} };
      expect(engine.incomePerSec(active) - engine.incomePerSec(noOther)).toBeCloseTo(other, 12);
      expect(row.concessionsPerSec).toBeCloseTo(row.crowd * (4 * 0.009 + 2 * 0.016), 12);
      expect(row.gatePerSec + row.concessionsPerSec + row.otherPerSec).toBeCloseTo(row.totalPerSec, 12);
    }
  });

  it('supporter growth changes once and preserves capacity pressure and legacy roots', () => {
    for (const fans of [90, 360]) {
      const state = { ...engine.newTycoon(EPOCH), fanbase: fans, levels: { ...engine.newTycoon(EPOCH).levels, lights: 3, academy: 2 }, legacyPerks: { roots: 2 }, streak: 2 };
      const standard = original.fanGrowthPerSec(state);
      for (const [policy, multiplier] of [['community', 1.5], ['standard', 1], ['premium', 0.75]] as const) {
        const active = chosen(policy, state);
        expect(engine.fanGrowthPerSec(active)).toBe(standard * multiplier);
        expect(engine.tick(active, 0.2, () => 0.99).state.fanbase - fans).toBeCloseTo(standard * multiplier * 0.2, 12);
      }
    }
  });

  it('switches conserve existing money clocks bonuses and all unrelated state', () => {
    const state = { ...engine.newTycoon(EPOCH), money: 932.25, lifetime: 4001, matchSec: 0.9, minute: 47, goalsFor: 2 };
    for (const policy of policies) {
      const active = chosen(policy, state);
      const { ticketPolicy: _ignored, ...rest } = active;
      expect(rest).toEqual(state);
      expect(engine.setTicketPolicy(active, 'standard')).toEqual(state);
      const expectedTap = Math.max(1, Math.round(engine.incomePerSec(active) * 0.7));
      expect(engine.tap(active).money - active.money).toBe(expectedTap);
      expect(engine.goalBonus(active)).toBe(Math.round(engine.unboostedIncomePerSec(active) * engine.GOAL_BONUS_SEC));
    }
  });

  it('all offers keep the same actual scorelines league results and match draw counts', () => {
    const results = policies.map(policy => {
      let state = chosen(policy);
      const random = stream(81120);
      const scores: unknown[] = [];
      let firstCrowd: number | undefined;
      for (let i = 0; i < 1800; i += 1) {
        const next = engine.tick(state, 0.7, random.next);
        state = next.state;
        const league = state.league;
        firstCrowd ??= league?.results?.[0]?.attendance;
        const results = league?.results?.map(({ attendance: _attendance, ticketOffer: _offer, ...result }) => result);
        scores.push([state.minute, state.goalsFor, state.goalsAgainst, state.totalGoals, state.totalWins, state.totalMatches,
          league && { ...league, results }]);
      }
      return { scores, draws: random.draws, firstCrowd };
    });
    const [community, standard, premium] = results.map(({ firstCrowd, ...run }) => run);
    expect(community).toEqual(standard);
    expect(premium).toEqual(standard);
    expect(results[0].firstCrowd).toBeGreaterThanOrEqual(results[1].firstCrowd!);
    expect(results[2].firstCrowd).toBeLessThan(results[1].firstCrowd!);
  });

  it('offline uses the saved offer once with unchanged caps and no live boosts or fan growth', () => {
    for (const policy of policies) {
      const active = { ...chosen(policy), boostLeftSec: 50, goldenKind: 'frenzy' as const, goldenLeftSec: 60 };
      const idle = engine.incomePerSec({ ...active, boostLeftSec: 0, goldenLeftSec: 0, goldenKind: null });
      expect(engine.offlineEarnings(active, EPOCH + 29_000)).toBe(0);
      expect(engine.offlineEarnings(active, EPOCH + 10 * 3600_000)).toBe(Math.round(idle * 8 * 3600 * 0.5));
      expect(engine.offlineEarnings({ ...active, legacyPerks: { away: 2 } }, EPOCH + 24 * 3600_000)).toBe(Math.round(idle * 12 * 3600 * 0.8));
      expect(active.fanbase).toBe(90);
    }
  });

  it('serialized offers continue identical earnings and matches after restore', () => {
    for (const policy of policies) {
      let a = engine.deserializeTycoon(engine.serializeTycoon(chosen(policy), EPOCH), EPOCH)!;
      const first = stream(72);
      for (let i = 0; i < 35; i += 1) a = engine.tick(a, 0.208, first.next).state;
      let b = engine.deserializeTycoon(engine.serializeTycoon(a, EPOCH), EPOCH)!;
      const left = stream(73), right = stream(73);
      for (let i = 0; i < 700; i += 1) {
        a = engine.tick(a, 0.208, left.next).state;
        b = engine.tick(b, 0.208, right.next).state;
      }
      expect(a).toEqual(b);
      expect(left.draws).toBe(right.draws);
    }
  });

  it('a new ground resets the offer without changing the original prestige award', () => {
    const standard = { ...engine.newTycoon(EPOCH), lifetime: 1e12, money: 1e9 };
    for (const policy of policies) {
      const next = engine.prestige(chosen(policy, standard), EPOCH);
      expect(next.rep).toBe(1);
      expect(next).not.toHaveProperty('ticketPolicy');
      expect(next).toEqual(original.prestige(standard, EPOCH));
    }
  });

  it('mounted choices drive actual hook rates and every displayed accounting line', () => {
    const seed = engine.newTycoon(EPOCH);
    localStorage.setItem(engine.TYCOON_SAVE_KEY, engine.serializeTycoon({ ...seed, levels: { ...seed.levels, snacks: 2, shop: 1, parking: 1 }, staffLevels: { steward: 1 } }, EPOCH));
    const { container } = render(<Probe />);
    for (const policy of policies) {
      const label = policy[0].toUpperCase() + policy.slice(1);
      const button = screen.queryByRole('button', { name: label });
      expect(button).not.toBeNull();
      fireEvent.click(button!);
      expect(engine.ticketPolicyOf(latest.state)).toBe(policy);
      expect(button).toHaveAttribute('aria-pressed', 'true');
      equalMetrics(container, latest.state);
      const before = latest.state.money;
      const rate = engine.incomePerSec(latest.state);
      advance(208);
      expect(latest.state.money - before).toBeCloseTo(rate * 0.208, 10);
      equalMetrics(container, latest.state);
    }
  });

  it.each([
    { fans: 90, community: '90 fans $3.83/sec', standard: '90 fans $4.50/sec', premium: '67 fans $4.19/sec', crowd: 67, total: 4.1875 },
    { fans: 240, community: '120 fans $5.10/sec', standard: '120 fans $6.00/sec', premium: '120 fans $7.50/sec', crowd: 120, total: 7.5 },
  ])('quotes the three offers before selection at a 120-seat ground with $fans supporters', fixture => {
    const start = { ...engine.newTycoon(EPOCH), fanbase: fixture.fans };
    const raw = engine.serializeTycoon(start, EPOCH);
    localStorage.setItem(engine.TYCOON_SAVE_KEY, raw);
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    const draws = vi.mocked(Math.random).mock.calls.length;
    const mounted = render(<Probe />);
    const standard = screen.getByRole('button', { name: 'Standard' });
    const premium = screen.getByRole('button', { name: 'Premium' });
    premium.focus();
    expect(screen.getByRole('button', { name: 'Community' })).toHaveAccessibleDescription(fixture.community);
    expect(standard).toHaveAccessibleDescription(fixture.standard);
    expect(premium).toHaveAccessibleDescription(fixture.premium);
    expect(standard).toHaveAttribute('aria-pressed', 'true');
    expect(premium).toHaveAttribute('aria-pressed', 'false');
    expect(writes).not.toHaveBeenCalled();
    expect(recordCompletion).not.toHaveBeenCalled();
    expect(Math.random).toHaveBeenCalledTimes(draws);
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY)).toBe(raw);
    expect(latest.state.money).toBe(start.money);

    fireEvent.click(premium);
    expect(premium).toHaveAttribute('aria-pressed', 'true');
    expect(mounted.container.querySelector('[data-ticket-value="crowd"]')).toHaveAttribute('data-value', String(fixture.crowd));
    expect(mounted.container.querySelector('[data-ticket-value="total"]')).toHaveAttribute('data-value', String(fixture.total));
    const chosenBytes = localStorage.getItem(engine.TYCOON_SAVE_KEY);
    expect(chosenBytes).not.toBe(raw);
    expect(latest.state.money).toBe(start.money);
    mounted.unmount();
    render(<Probe />);
    expect(screen.getByRole('button', { name: 'Premium' })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY)).toBe(chosenBytes);
  });

  it('rules describe the actual finite example and selected tradeoffs before play', () => {
    render(<Probe />);
    expect(screen.getByText(/Trade gate money for supporter growth/)).toBeInTheDocument();
    expect(screen.getByText(/Example, a new 120-seat ground/)).toHaveTextContent('90 supporters pay $4.50/sec on Standard. Premium draws 67 and pays $4.19/sec. With 240 supporters, both fill 120 seats: Standard pays $6.00/sec and Premium $7.50/sec.');
    fireEvent.click(screen.getByRole('button', { name: 'Community' }));
    expect(screen.queryByText('15% less gate money per fan. Supporters grow 50% faster.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Premium' }));
    expect(screen.getByText(/75% of supporters want to attend/)).toBeInTheDocument();
  });

  it('rules modal keeps distinct Premium gate demand and growth cells separate', () => {
    const capture: Record<string, unknown> = {};
    const readSentence = () => {
      const dialog = screen.getByRole('dialog', { name: 'How Stadium Tycoon works' });
      const paragraphs = [...dialog.querySelectorAll('[data-tycoon-rules] p')]
        .map(node => (node.textContent ?? '').replace(/\s+/g, ' ').trim())
        .filter(text => text.startsWith('The Ticket offer tile sets your matchday price, and switching is free at any time.'));
      expect(paragraphs).toHaveLength(1);
      const sentences = [...paragraphs[0].matchAll(/Premium adds (\d+)% to the gate money each fan pays, but only (\d+)% of your supporters turn up and they grow (\d+)% slower\./g)];
      expect(sentences).toHaveLength(1);
      return { paragraph: paragraphs[0], sentence: sentences[0][0], values: sentences[0].slice(1).map(Number) };
    };
    try {
      capture.engineBefore = engine.ticketEconomy(chosen('premium'));
      mountPage(<StadiumTycoon />, '/stadium-tycoon');
      const normal = readSentence();
      capture.normal = normal;
      expect(normal.sentence).toBe('Premium adds 25% to the gate money each fan pays, but only 75% of your supporters turn up and they grow 25% slower.');
      cleanup();
      localStorage.clear();

      helpFixture.rows = helpFixture.clone!();
      const premium = helpFixture.rows.find(row => row.id === 'premium');
      expect(premium).toBeDefined();
      premium!.growth = 0.60;
      capture.distinctTerms = { ...premium! };
      const percentages = [Math.round((premium!.gate - 1) * 100), Math.round(premium!.demand * 100), Math.round((1 - premium!.growth) * 100)];
      capture.fixturePercentages = percentages;
      expect(percentages).toEqual([25, 75, 40]);
      expect(new Set(percentages).size).toBe(3);
      capture.engineAfter = engine.ticketEconomy(chosen('premium'));
      expect(capture.engineAfter).toEqual(capture.engineBefore);
      mountPage(<StadiumTycoon />, '/stadium-tycoon');
      const distinct = readSentence();
      capture.distinct = distinct;
      expect(distinct.sentence).toBe('Premium adds 25% to the gate money each fan pays, but only 75% of your supporters turn up and they grow 40% slower.');
    } finally {
      try { cleanup(); } finally {
        helpFixture.rows = null;
        capture.restoredTerms = { ...engine.TICKET_POLICIES.find(row => row.id === 'premium') };
        console.log(`TICKET_HELP_BINDINGS|${JSON.stringify(capture)}`);
      }
    }
  });

  it('a changed offer marks one unscored session while viewing and repeated choices stay quiet', () => {
    render(<Probe />);
    fireEvent.click(screen.getByRole('button', { name: 'Standard' }));
    expect(recordCompletion).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Community' }));
    fireEvent.click(screen.getByRole('button', { name: 'Community' }));
    fireEvent.click(screen.getByRole('button', { name: 'Premium' }));
    fireEvent.click(screen.getByRole('button', { name: 'Standard' }));
    expect(recordCompletion).toHaveBeenCalledTimes(1);
    expect(recordCompletion).toHaveBeenCalledWith('/stadium-tycoon');
    act(() => latest.doBuy('tickets'));
    expect(recordCompletion).toHaveBeenCalledTimes(1);
  });

  it('selection saves immediately and restores the same offer without resetting progress', () => {
    const mounted = render(<Probe />);
    advance(1600);
    const before = latest.state;
    fireEvent.click(screen.getByRole('button', { name: 'Premium' }));
    const saved = JSON.parse(localStorage.getItem(engine.TYCOON_SAVE_KEY)!);
    expect(saved).not.toBeNull();
    expect(saved.ticketPolicy).toBe('premium');
    expect(saved.money).toBe(before.money);
    expect(saved.minute).toBe(before.minute);
    mounted.unmount();
    render(<Probe />);
    expect(engine.ticketPolicyOf(latest.state)).toBe('premium');
    expect(latest.state.money).toBe(before.money);
    expect(latest.state.minute).toBe(before.minute);
  });

  it('refused save retains old bytes and explicit retry writes the latest live state', () => {
    render(<Probe />);
    fireEvent.click(screen.getByRole('button', { name: 'Standard' }));
    const old = localStorage.getItem(engine.TYCOON_SAVE_KEY);
    const writer = Storage.prototype.setItem;
    let blocked = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function(key, value) {
      if (key === engine.TYCOON_SAVE_KEY && blocked) throw new DOMException('Quota full', 'QuotaExceededError');
      return writer.call(this, key, value);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Community' }));
    expect(engine.ticketPolicyOf(latest.state)).toBe('community');
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY)).toBe(old);
    expect(screen.queryByRole('alert')).not.toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('not saved on this device');
    advance(2200);
    act(() => latest.doTap(30, 40));
    const current = latest.state;
    blocked = false;
    const retry = screen.queryByRole('button', { name: 'Retry save' });
    expect(retry).not.toBeNull();
    fireEvent.click(retry!);
    expect(JSON.parse(localStorage.getItem(engine.TYCOON_SAVE_KEY)!)).toEqual(JSON.parse(engine.serializeTycoon(current, Date.now())));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps a refused ticket choice through app reload and commits the exact retry once', () => {
    const { container, unmount } = mountPage(<StadiumTycoon />, '/stadium-tycoon');
    const board = within(container);
    fireEvent.click(board.getByRole('button', { name: /Ticket offer/ }));
    fireEvent.click(board.getByRole('button', { name: 'Premium' }));
    const before = localStorage.getItem(engine.TYCOON_SAVE_KEY)!;
    expect(JSON.parse(before).ticketPolicy).toBe('premium');

    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    const nativeSet = Storage.prototype.setItem;
    let refusal: 'quota' | 'ignore' | null = 'quota';
    const accepted: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === engine.TYCOON_SAVE_KEY) {
        if (refusal === 'quota') throw new DOMException('Quota full', 'QuotaExceededError');
        if (refusal === 'ignore') return;
        accepted.push(value);
      }
      nativeSet.call(this, key, value);
    });
    fireEvent.click(board.getByRole('button', { name: 'Community' }));
    expect(board.getByRole('button', { name: 'Community' })).toHaveAttribute('aria-pressed', 'true');
    const retry = board.getByRole('button', { name: 'Retry save' });
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY)).toBe(before);
    act(() => { expect(reloadToRetryChunk(), 'app-managed refresh must keep the unsaved ticket choice').toBe(false); });
    expect(reload).not.toHaveBeenCalled();
    expect(hasPendingSaves()).toBe(true);

    refusal = 'ignore';
    fireEvent.click(retry);
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY)).toBe(before);
    expect(accepted).toEqual([]);
    expect(hasPendingSaves()).toBe(true);

    refusal = null;
    fireEvent.click(retry);
    const after = localStorage.getItem(engine.TYCOON_SAVE_KEY)!;
    expect(JSON.parse(after)).toEqual({ ...JSON.parse(before), ticketPolicy: 'community' });
    expect(accepted).toEqual([after]);
    expect(hasPendingSaves()).toBe(false);
    expect(board.queryByRole('button', { name: 'Retry save' })).toBeNull();
    expect(reloadToRetryChunk()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    unmount();
    const reopened = mountPage(<StadiumTycoon />, '/stadium-tycoon');
    expect(within(reopened.container).getByRole('button', { name: /Ticket offer Community/ })).toBeVisible();
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY)).toBe(after);
  });

  it.each([false, true])('preserves a newer mounted ticket choice when owner read fails: %s', failRead => {
    const older = mountPage(<StadiumTycoon />, '/stadium-tycoon');
    const oldBoard = within(older.container);
    fireEvent.click(oldBoard.getByRole('button', { name: /Ticket offer/ }));
    fireEvent.click(oldBoard.getByRole('button', { name: 'Standard' }));
    const original = localStorage.getItem(engine.TYCOON_SAVE_KEY);
    const nativeSet = Storage.prototype.setItem;
    const writer = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === engine.TYCOON_SAVE_KEY) throw new DOMException('Quota full', 'QuotaExceededError');
      nativeSet.call(this, key, value);
    });
    fireEvent.click(oldBoard.getByRole('button', { name: 'Community' }));
    const retry = oldBoard.getByRole('button', { name: 'Retry save' });
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY)).toBe(original);
    writer.mockRestore();

    const newer = mountPage(<StadiumTycoon />, '/stadium-tycoon');
    const newBoard = within(newer.container);
    fireEvent.click(newBoard.getByRole('button', { name: /Ticket offer/ }));
    fireEvent.click(newBoard.getByRole('button', { name: 'Premium' }));
    const winner = localStorage.getItem(engine.TYCOON_SAVE_KEY)!;
    expect(JSON.parse(winner).ticketPolicy).toBe('premium');
    newer.unmount();

    const nativeGet = Storage.prototype.getItem;
    let readRefused = false;
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
      if (key === engine.TYCOON_SAVE_KEY && failRead && !readRefused) {
        readRefused = true;
        throw new DOMException('Owner read unavailable', 'SecurityError');
      }
      return nativeGet.call(this, key);
    });
    const observedWrites = vi.spyOn(Storage.prototype, 'setItem');
    fireEvent.click(retry);
    expect(readRefused).toBe(failRead);
    read.mockRestore();
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY), 'retry must keep the newer accepted ticket bytes').toBe(winner);
    expect(observedWrites.mock.calls.filter(([key]) => key === engine.TYCOON_SAVE_KEY)).toEqual([]);
    if (failRead) fireEvent.click(retry);
    expect(oldBoard.getByRole('button', { name: 'Reload latest save' })).toBeVisible();
    expect(oldBoard.getByRole('button', { name: 'Community' })).toHaveAttribute('aria-pressed', 'true');
    older.unmount();
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY)).toBe(winner);
  });

  it('autosave recovers failure and hide settlement pays the chosen saved rate only once', () => {
    const mounted = render(<Probe />);
    fireEvent.click(screen.getByRole('button', { name: 'Premium' }));
    const writer = Storage.prototype.setItem;
    let blocked = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function(key, value) {
      if (key === engine.TYCOON_SAVE_KEY && blocked) throw new Error('blocked');
      return writer.call(this, key, value);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Community' }));
    expect(latest.ticketSaveFailed).toBe(true);
    blocked = false;
    advance(5200);
    expect(latest.ticketSaveFailed).toBe(false);
    visibility(false);
    const hidden = latest.state;
    const snapshot = JSON.parse(localStorage.getItem(engine.TYCOON_SAVE_KEY)!);
    elapsed += 300_000;
    visibility(true);
    const expected = engine.offlineEarnings({ ...hidden, savedAt: snapshot.savedAt }, Date.now());
    expect(latest.awayPay).toBeCloseTo(expected, 0);
    expect(latest.state.fanbase).toBe(hidden.fanbase);
    const balance = latest.state.money;
    mounted.unmount();
    render(<Probe />);
    expect(latest.state.money).toBe(balance);
    expect(engine.ticketPolicyOf(latest.state)).toBe('community');
  });

  it('hide banks the latest offer and earned money before the next autosave', () => {
    render(<Probe />);
    fireEvent.click(screen.getByRole('button', { name: 'Premium' }));
    const before = localStorage.getItem(engine.TYCOON_SAVE_KEY);
    advance(208);
    visibility(false);
    expect(localStorage.getItem(engine.TYCOON_SAVE_KEY)).not.toBe(before);
    expect(JSON.parse(localStorage.getItem(engine.TYCOON_SAVE_KEY)!)).toEqual(JSON.parse(engine.serializeTycoon(latest.state, Date.now())));
  });

  it('records finite early expanding and mature policy outcomes from actual clocks', () => {
    const measurements: unknown[] = [];
    for (const regime of ['early', 'expanding', 'mature']) {
      for (let seed = 1; seed <= 24; seed += 1) {
        for (const policy of policies) {
          let state = chosen(policy);
          if (regime !== 'early') state = { ...state, fanbase: regime === 'mature' ? 1000 : 90, levels: { ...state.levels, stands: 10, lights: 5, academy: 3 } };
          const start = engine.ticketEconomy(state), random = stream(seed * 104729);
          let passive = 0;
          const seconds = regime === 'expanding' ? 600 : 60;
          for (let step = 0; step < seconds * 5; step += 1) {
            passive += engine.incomePerSec(state) * 0.2;
            state = engine.tick(state, 0.2, random.next).state;
          }
          expect(Number.isFinite(state.money)).toBe(true);
          expect(passive).toBeGreaterThan(0);
          expect(engine.attendance(state)).toBeLessThanOrEqual(engine.capacity(state));
          measurements.push({ regime, seed, policy, seconds, passive, money: state.money, supporters: state.fanbase, start, end: engine.ticketEconomy(state), draws: random.draws });
        }
      }
    }
    console.log(`TICKET_MEASUREMENTS|${JSON.stringify(measurements)}`);
  });
});
