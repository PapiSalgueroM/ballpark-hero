import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keyedRng } from '@/lib/keyedRng';
import { actAsAgent, agentWindow } from '@/lib/soccerCareerAgency';
import { choosePostRetirement, advanceYouthYear, acceptOffer, advanceProSeason, FALLBACK_CLUBS, initCareer, manualRetire, type CareerState } from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION } from '@/lib/soccerCareerSave';
import { SAVE_KEY } from '@/lib/soccerCareerSaveEntry';
import SoccerCareer from '@/pages/SoccerCareer';

vi.mock('@/lib/completions', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(),
  getCurrentPlayerName: () => 'Agency Test Player',
}));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn(), loading: false }) }));
vi.mock('@/integrations/supabase/client', () => {
  const chain = (): unknown => new Proxy(() => undefined, {
    get(_target, property) {
      if (property === 'then') return (ok: (value: unknown) => unknown) =>
        Promise.resolve({ data: [], error: null, count: 0 }).then(ok);
      if (typeof property === 'symbol') return undefined;
      return () => chain();
    },
    apply() { return chain(); },
  });
  return {
    supabase: { from: () => chain(), rpc: () => chain(), functions: { invoke: async () => ({ data: null, error: null }) } },
    SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key',
  };
});
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/game/PostGameStats', () => ({ default: () => null }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/auth/AuthModal', () => ({ AuthModal: () => null }));
vi.mock('@/components/soccer-career/PlayerAvatar', () => ({ default: () => null }));

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('soccer agency mounted career'));
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

type StartPhase = 'retirement_ceremony' | 'post_retirement';

function retiredCareer(phase: StartPhase) {
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = initCareer('Agency Test Player', 'England', 'CM', '2026', stats, 76, 2026, FALLBACK_CLUBS, null, 86);
  const firstOffer = advanceYouthYear(youth, FALLBACK_CLUBS);
  const signed = acceptOffer(firstOffer, firstOffer.pendingOffers[0]);
  const season = advanceProSeason(signed, FALLBACK_CLUBS, true);
  const ended = manualRetire({ ...season, age: 34, phase: 'playing' });
  delete ended.chanceWheel;
  return { ...ended, phase };
}

function read(): CareerState {
  const bytes = localStorage.getItem(SAVE_KEY);
  if (!bytes) throw new Error('Soccer Career save is missing');
  return parseSoccerCareerSave(bytes) as CareerState;
}

function mount() {
  return render(<HelmetProvider><MemoryRouter initialEntries={['/soccer-career']}><SoccerCareer /></MemoryRouter></HelmetProvider>);
}

async function begin(phase: StartPhase) {
  localStorage.setItem(SAVE_KEY, serializeSoccerCareerSave(retiredCareer(phase), SOCCER_CAREER_SAVE_VERSION));
  const route = mount();
  fireEvent.click(await screen.findByRole('button', { name: /Become a Player Agent/i }));
  await screen.findByRole('heading', { name: /Player agent/i });
  return route;
}

function agent() {
  const saved = read();
  if (!saved.agentState) throw new Error('The agent state was not saved by Soccer Career');
  return saved.agentState;
}

function targetForCounter(success: boolean) {
  const state = agent();
  for (const [clientIndex, client] of state.clients.entries()) {
    for (const [offerIndex, offer] of client.offers.entries()) {
      const roll = keyedRng(`agency-counter-v1|${state.season}|${client.name}|${offer.club}`)();
      if ((roll < 0.25 + state.reputation / 200) === success) return { clientIndex, offerIndex, client, offer };
    }
  }
  throw new Error(`Fixture did not produce a ${success ? 'successful' : 'declined'} counter`);
}

function expectCounterUsed() {
  const requests = screen.getAllByRole('button', { name: /^Request 10% more from / });
  expect(requests).toHaveLength(2);
  for (const request of requests) expect(request).toBeDisabled();
}

describe('Soccer Career post-retirement agency', () => {
  it('loads the direct retirement choice and keeps a successful wage counter', async () => {
    const route = await begin('post_retirement');
    expect(read()).toMatchObject({ retired: true, phase: 'agent_season', postRetirementChoice: 'agent' });
    const target = targetForCounter(true);
    fireEvent.click(screen.getByRole('button', { name: `Represent ${target.client.name}` }));
    fireEvent.click(screen.getByRole('button', { name: `Request 10% more from ${target.offer.club}` }));
    const agreed = agent().clients[target.clientIndex].offers[target.offerIndex];
    expect(agreed).toEqual({ ...target.offer, wage: Math.round(target.offer.wage * 1.1), counter: 'accepted' });

    route.unmount();
    mount();
    await screen.findByRole('button', { name: `Sign with ${target.offer.club}` });
    expect(agent().clients[target.clientIndex].offers[target.offerIndex]).toEqual(agreed);
    expectCounterUsed();
  }, 20000);

  it('resumes an agency through representation, a declined counter, signing and final retirement', async () => {
    let route = await begin('retirement_ceremony');
    const started = read();
    expect(started.legacy).toBeTruthy();
    expect(started.seasons.some(season => season.type === 'playing')).toBe(true);
    expect(started).toMatchObject({ retired: true, phase: 'agent_season', postRetirementChoice: 'agent',
      agentState: { season: 1, completed: 0, fees: 0 },
    });
    expect(screen.getAllByRole('button', { name: /^Represent / })).toHaveLength(2);

    const target = targetForCounter(false);
    fireEvent.click(screen.getByRole('button', { name: `Represent ${target.client.name}` }));
    const selected = agent();
    expect(selected.selected).toBe(target.clientIndex);
    expect(selected.completed).toBe(0);
    expect(screen.queryAllByRole('button', { name: /^Represent / })).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: /^Sign with / })).toHaveLength(2);

    route.unmount();
    route = mount();
    const request = await screen.findByRole('button', { name: `Request 10% more from ${target.offer.club}` });
    expect(agent()).toEqual(selected);
    fireEvent.click(request);
    const negotiated = agent();
    expect(negotiated.selected).toBe(target.clientIndex);
    expect(negotiated.clients[target.clientIndex].offers[target.offerIndex]).toEqual({ ...target.offer, counter: 'declined' });
    expect(negotiated.clients[target.clientIndex].offers[1 - target.offerIndex])
      .toEqual(selected.clients[target.clientIndex].offers[1 - target.offerIndex]);
    expect(negotiated.fees).toBe(0);
    expect(screen.getByText(/Request declined.*original wage/)).toBeVisible();

    route.unmount();
    route = mount();
    const sign = await screen.findByRole('button', { name: `Sign with ${target.offer.club}` });
    expect(agent()).toEqual(negotiated);
    expectCounterUsed();
    fireEvent.click(sign);

    const completed = agent();
    const fee = Math.round(target.offer.wage * 52 * 0.03);
    expect(completed).toMatchObject({ season: 2, completed: 1, fees: fee, last: {
      name: target.client.name, club: target.offer.club, wage: target.offer.wage, years: target.offer.years,
      starts: target.offer.starts, priority: target.client.priority, fee, metPriority: expect.any(Boolean),
    } });
    expect(completed.selected).toBeUndefined();
    expect(screen.getByRole('heading', { name: 'Last signing' })).toBeVisible();

    route.unmount();
    route = mount();
    const finish = await screen.findByRole('button', { name: 'Finish agent career' });
    expect(agent()).toEqual(completed);
    expect(screen.getByRole('heading', { name: 'Last signing' })).toBeVisible();
    expect(screen.getAllByRole('button', { name: /^Represent / })).toHaveLength(2);
    fireEvent.click(finish);
    const ended = read();
    expect(ended).toMatchObject({ retired: true, phase: 'retired' });
    expect(ended.agentState).toEqual(completed);
    expect(ended.legacy).toEqual(started.legacy);
    expect(ended.seasons).toEqual(started.seasons);
    expect(ended.awards).toEqual(started.awards);
    expect(ended.intStats).toEqual(started.intStats);

    route.unmount();
    mount();
    expect(screen.queryByRole('button', { name: 'Finish agent career' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Become a Player Agent/i })).toBeNull();
    expect(read()).toMatchObject({ retired: true, phase: 'retired', agentState: completed, legacy: started.legacy });
  }, 20000);
});

it('settles only one client per window and preserves the player record across twenty agency seasons', () => {
  const retired = retiredCareer('retirement_ceremony');
  let career = choosePostRetirement(retired, 'agent', FALLBACK_CLUBS);
  let fees = 0;
  for (let year = 1; year <= 20; year++) {
    const state = agentWindow(career)!;
    expect(state.season).toBe(year);
    expect(actAsAgent(career, { type: 'sign', offer: 0 })).toBe(career);
    const selected = actAsAgent(career, { type: 'represent', client: 0 });
    expect(actAsAgent(selected, { type: 'represent', client: 1 })).toBe(selected);
    const counter = actAsAgent(selected, { type: 'counter', offer: 1 });
    expect(actAsAgent(counter, { type: 'counter', offer: 0 })).toBe(counter);
    const client = agentWindow(counter)!.clients[0];
    const key = ({ Starts: 'starts', Salary: 'wage', Security: 'years' } as const)[client.priority];
    const best = client.offers[0][key] > client.offers[1][key] ? 0 : 1;
    const index = year <= 10 ? best : 1 - best;
    const current = actAsAgent(counter, { type: 'sign', offer: index });
    fees += Math.round(client.offers[index].wage * 52 * 0.03);
    expect(current.agentState).toMatchObject({
      fees, completed: year, last: { metPriority: year <= 10 },
      reputation: year <= 10 ? Math.min(100, 50 + year * 6) : 100 - (year - 10) * 8,
    });
    expect(current.seasons).toEqual(retired.seasons);
    expect(current.legacy).toEqual(retired.legacy);
    career = parseSoccerCareerSave(serializeSoccerCareerSave(current, 1)) as CareerState;
  }
  const broken = { ...career, agentState: { ...career.agentState!, clients: [] } };
  expect(agentWindow(broken)).toBeNull();
  expect(actAsAgent(broken, { type: 'sign', offer: 1 })).toBe(broken);
  expect(actAsAgent(broken, { type: 'end' })).toMatchObject({ phase: 'retired', legacy: retired.legacy });
});
