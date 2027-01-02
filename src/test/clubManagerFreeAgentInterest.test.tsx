import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { startOptionsOf } from '@/lib/clubManagerStart';
import { FreeAgentPool } from '@/components/club-manager/FreeAgentPool';
import {
  defendingLeagueChampion, eleventhBestRating, freeAgentBlock, freeAgentInterest, freeAgentTerms,
  LEAGUE_TITLE_NAME, buyWageRoom, signFreeAgent, startCareer, startNextSeason, wageBill,
  type CareerState, type FreeAgent, type SeasonRecord,
} from '@/lib/clubManager';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const title: SeasonRecord = {
  season: 3, club: 'Barcelona', leagueId: 'laliga', position: 1, points: 93, trophies: [LEAGUE_TITLE_NAME],
};
function champions(): CareerState {
  const initial = startCareer(title.club);
  return { ...initial, history: [title], season: 4, week: 1, budget: 500, wageCap: 10000,
    squad: initial.squad.slice(0, 22).map(p => ({ ...p, rating: 86 })),
    clubStrengths: { ...initial.clubStrengths, Barcelona: 74 } };
}
const cover: FreeAgent = {
  name: 'Reserve', rating: 86, age: 24, position: 'CM', reason: 'unattached', since: 4, value: 1, wage: 20,
};

it('credits the title at this club for one season, never a cup, another league or a previous job', () => {
  const state = champions();
  expect(defendingLeagueChampion(state)).toBe(true);
  expect(eleventhBestRating(state.squad)).toBe(86);
  expect(freeAgentInterest(state, cover)).toBe(true);
  expect(freeAgentInterest(state, { ...cover, rating: 87 })).toBe(false);
  for (const patch of [{ season: 2 }, { position: 2 }, { club: 'Real Madrid' }, { leagueId: 'laliga2' },
    { trophies: ['Copa del Rey'] }]) {
    const other = { ...state, history: [{ ...title, ...patch }] };
    expect(defendingLeagueChampion(other)).toBe(false);
    expect(freeAgentInterest(other, cover)).toBe(false);
  }
});

it('credits actual squad improvement at the same club while preserving the old offer floor', () => {
  const state = { ...champions(), history: [{ ...title, position: 5, trophies: [] }] };
  const player = { ...cover, rating: 80 };
  expect(freeAgentInterest(state, player)).toBe(true);
  expect(freeAgentInterest(state, { ...player, rating: 81 })).toBe(false);
  expect(freeAgentInterest({ ...state, history: [] }, player)).toBe(false);
  expect(freeAgentInterest({ ...state, clubStrengths: { Barcelona: 92 } }, cover)).toBe(true);
});

it('requires a verified expiry and keeps the financial and registration checks on a title defence', () => {
  vi.spyOn(Math, 'random').mockReturnValue(.6);
  const base = startCareer(title.club);
  const squad = base.squad.map(p => ({ ...p, contractYears: p.name === 'Pedri' ? 1 : 4 }));
  const next = startNextSeason({ ...base, squad });
  const state = { ...next, history: [{ ...title, season: 1 }], budget: 500, wageCap: 10000 };
  const player = state.freeAgents!.find(f => f.name === 'Pedri')!;
  expect(player).toMatchObject({ fromMyClub: true, reason: 'expired', since: 2 });
  expect(freeAgentBlock({ ...state, history: [] }, player)).toBe('notInterested');
  expect(freeAgentBlock(state, player)).toBeNull();
  const terms = freeAgentTerms(player, state);
  const guards: [Partial<CareerState>, string][] = [
    [{ budget: terms.fee - .1 }, 'cantAfford'],
    [{ wageCap: wageBill(state) + terms.wage - 1 }, 'overCap'],
    [{ releasedNames: [player.name] }, 'releasedByYou'],
    [{ retiredNames: [player.name] }, 'notInPool'],
    [{ squad: [...state.squad, ...state.squad].slice(0, 30) }, 'squadFull'],
  ];
  for (const [patch, reason] of guards) {
    const current = { ...state, ...patch };
    expect(freeAgentBlock(current, player)).toBe(reason);
    expect(signFreeAgent(current, player.name)).toBeNull();
  }
  const unverified = { ...player, worldRosterKey: undefined };
  const legacy = { ...state, worldRoster: undefined, freeAgents: [unverified] };
  expect(freeAgentBlock(legacy, unverified)).toBe('justLeft');
  expect(signFreeAgent(legacy, player.name)).toBeNull();
  expect(freeAgentBlock(state, { ...player, since: 1 })).toBe('notInterested');
  expect(freeAgentBlock(state, player, 11)).toBe('invalidTerm');
});

it('explains the binding limit and filters signable deals without changing the original index or terms', () => {
  const star = { ...cover, name: 'Star', rating: 87 };
  const state = { ...champions(), freeAgents: [star, cover] };
  const sign = vi.fn();
  const view = render(<FreeAgentPool career={state} onSignFreeAgent={sign} />);
  expect(screen.getByText(/up to 86 OVR/)).toBeVisible();
  expect(view.container.querySelector('[data-sign-index="0"]')).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Can sign now (1)' }));
  expect(screen.queryByText('Star')).toBeNull();
  fireEvent.change(screen.getByLabelText('Contract length for Reserve'), { target: { value: '4' } });
  fireEvent.click(view.container.querySelector('[data-sign-index="1"]')!);
  expect(sign).toHaveBeenCalledWith('Reserve', 4);
  view.rerender(<FreeAgentPool career={{ ...state, budget: 0 }} onSignFreeAgent={sign} />);
  expect(screen.getByText(/Show all to see/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Show all (2)' }));
  expect(screen.getByRole('button', { name: 'Can sign now (0)' })).toBeVisible();
  expect(screen.getByText(/cannot cover his signing/)).toBeVisible();
  view.rerender(<FreeAgentPool career={{ ...state, history: [] }} onSignFreeAgent={sign} />);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Star' } });
  expect(screen.getByText(/Your limit is 68 OVR/)).toBeVisible();
  expect(sign).toHaveBeenCalledTimes(1);
});

it('keeps an affordable return path when a longer deal would exceed the budget', () => {
  const star = { ...cover, name: 'Star', rating: 87 };
  const state = { ...champions(), freeAgents: [star, cover] };
  state.budget = freeAgentTerms(cover, state, 3).fee;
  expect(freeAgentBlock(state, cover, 3)).toBeNull();
  expect(freeAgentBlock(state, cover, 4)).toBe('cantAfford');
  const sign = vi.fn();
  const view = render(<FreeAgentPool career={state} onSignFreeAgent={sign} />);
  fireEvent.click(screen.getByRole('button', { name: 'Can sign now (1)' }));
  const term = screen.getByLabelText('Contract length for Reserve');
  term.focus();
  fireEvent.change(term, { target: { value: '4' } });
  expect(term).toBeVisible();
  expect(term).toHaveFocus();
  expect(term).toHaveValue('4');
  expect(view.container.querySelector('[data-sign-index="1"]')).toBeDisabled();
  expect(screen.getByText(/cannot cover his signing/)).toBeVisible();
  expect(screen.getByText(/3-year deal fits your budget/)).toBeVisible();
  expect(screen.queryByText('Star')).toBeNull();
  expect(sign).not.toHaveBeenCalled();
  fireEvent.change(term, { target: { value: '3' } });
  expect(screen.queryByText(/fits your budget/)).toBeNull();
  fireEvent.click(view.container.querySelector('[data-sign-index="1"]')!);
  expect(sign).toHaveBeenCalledWith('Reserve', 3);
  expect(sign).toHaveBeenCalledTimes(1);
});

it('includes players who fit on shorter terms without automatically changing their offer', () => {
  const state = { ...champions(), freeAgents: [cover] };
  state.budget = freeAgentTerms(cover, state, 2).fee;
  const sign = vi.fn();
  const view = render(<FreeAgentPool career={state} onSignFreeAgent={sign} />);
  expect(screen.getByText(/2-year deal fits your budget/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Can sign now (1)' }));
  const term = screen.getByLabelText('Contract length for Reserve');
  expect(term).toHaveValue('3');
  expect(view.container.querySelector('[data-sign-index="0"]')).toBeDisabled();
  fireEvent.change(term, { target: { value: '2' } });
  expect(view.container.querySelector('[data-sign-index="0"]')).toBeEnabled();
  view.rerender(<FreeAgentPool career={{ ...state, budget: 0 }} onSignFreeAgent={sign} />);
  expect(screen.getByText(/Show all to see/)).toBeVisible();
  expect(screen.queryByText(/fits your budget/)).toBeNull();
  expect(sign).not.toHaveBeenCalled();
});

it('quotes only the wage steps that leave enough to pay the bonus, without spending anything', () => {
  const base = { ...champions(), freeAgents: [cover] };
  const terms = freeAgentTerms(cover, base);
  const bill = wageBill(base);
  const state = { ...base, wageCap: bill + terms.wage - 11, budget: terms.fee + 1.04 };
  const before = JSON.stringify(state);
  const sign = vi.fn();
  const view = render(<FreeAgentPool career={state} onSignFreeAgent={sign} />);
  expect(screen.getByText(/11k more a week.*2 steps cost .1,040,000/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Can sign now (0)' })).toBeVisible();
  expect(JSON.stringify(state)).toBe(before);
  expect(freeAgentBlock(buyWageRoom(state, 1)!, cover)).toBe('overCap');
  const adjusted = buyWageRoom(state, 2)!;
  expect(adjusted.budget).toBe(terms.fee);
  expect(freeAgentBlock(adjusted, cover)).toBeNull();
  expect(signFreeAgent(adjusted, cover.name)?.budget).toBe(0);
  for (const partial of [{ budget: state.budget - .01 }, { week: state.calendar.length }]) {
    view.rerender(<FreeAgentPool career={{ ...state, ...partial }} onSignFreeAgent={sign} />);
    expect(screen.getByText(/11k more a week.*Free up wages/)).toBeVisible();
    expect(screen.queryByText(/Adjust wage budget/)).toBeNull();
  }
  view.rerender(<FreeAgentPool career={buyWageRoom(state, 1)!} onSignFreeAgent={sign} />);
  expect(screen.getByText(/1k more a week.*1 step costs .520,000/)).toBeVisible();
  view.rerender(<FreeAgentPool career={adjusted} onSignFreeAgent={sign} />);
  expect(screen.getByRole('button', { name: 'Can sign now (1)' })).toBeVisible();
  expect(screen.queryByText(/more a week/)).toBeNull();
  expect(sign).not.toHaveBeenCalled();
});

it('includes an existing deficit after relegation when quoting the room needed', () => {
  const base = champions();
  const player = { ...cover, wage: 10 };
  const state: CareerState = { ...base, freeAgents: [player], wageCap: wageBill(base) - 21,
    startOptions: { ...startOptionsOf(base), currency: 'EUR' } };
  render(<FreeAgentPool career={state} onSignFreeAgent={vi.fn()} />);
  expect(screen.getByText(/€31k more a week.*4 steps cost €2,080,000/)).toBeVisible();
  expect(freeAgentBlock(buyWageRoom(state, 3)!, player)).toBe('overCap');
  expect(freeAgentBlock(buyWageRoom(state, 4)!, player)).toBeNull();
});

it('never suggests a shorter deal below the fee floor or over the wage cap', () => {
  const agent = { ...cover, value: 8 };
  const state = { ...champions(), freeAgents: [agent], budget: 7.9 };
  const sign = vi.fn();
  const view = render(<FreeAgentPool career={state} onSignFreeAgent={sign} />);
  expect(freeAgentBlock(state, agent)).toBe('cantAfford');
  expect(screen.getByRole('button', { name: 'Can sign now (0)' })).toBeVisible();
  expect(screen.queryByText(/fits your budget/)).toBeNull();
  const capped = { ...state, budget: 500, wageCap: wageBill(state) };
  expect(freeAgentBlock(capped, agent)).toBe('overCap');
  view.rerender(<FreeAgentPool career={capped} onSignFreeAgent={sign} />);
  expect(screen.getByRole('button', { name: 'Can sign now (0)' })).toBeVisible();
  expect(screen.queryByText(/fits your budget/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Over the cap' })).toBeDisabled();
  expect(sign).not.toHaveBeenCalled();
});

it('can price a shorter deal and a wage adjustment together without enabling a signing early', () => {
  const base = { ...champions(), freeAgents: [cover] };
  const terms = freeAgentTerms(cover, base, 2);
  const state = { ...base, wageCap: wageBill(base) + terms.wage - 11, budget: terms.fee + 1.04 };
  const before = JSON.stringify(state);
  const sign = vi.fn();
  const view = render(<FreeAgentPool career={state} onSignFreeAgent={sign} />);
  const length = screen.getByLabelText('Contract length for Reserve');
  expect(length).toHaveValue('3');
  expect(screen.getByText(/At 2 years, you could pay for both/)).toBeVisible();
  expect(screen.queryByText(/Adjust wage budget/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Can sign now (0)' })).toBeVisible();
  fireEvent.change(length, { target: { value: '10' } });
  expect(screen.getByText(/also short .* on the bonus.*At 2 years/)).toBeVisible();
  fireEvent.change(length, { target: { value: '2' } });
  expect(screen.getByText(/11k more a week.*2 steps cost .1,040,000/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Over the cap' })).toBeDisabled();
  expect(sign).not.toHaveBeenCalled();
  expect(JSON.stringify(state)).toBe(before);
  const adjusted = buyWageRoom(state, 2)!;
  expect(freeAgentBlock(adjusted, cover)).toBe('cantAfford');
  expect(freeAgentBlock(adjusted, cover, 2)).toBeNull();
  view.rerender(<FreeAgentPool career={adjusted} onSignFreeAgent={sign} />);
  fireEvent.click(screen.getByRole('button', { name: /^Sign ·/ }));
  expect(sign).toHaveBeenCalledExactlyOnceWith(cover.name, 2);
  const signed = signFreeAgent(adjusted, cover.name, 2)!;
  expect(signed.budget).toBe(0);
  expect(signed.squad.find(p => p.name === cover.name)?.contractYears).toBe(2);
});

it('keeps the two-cost option hidden if the bonus floor, budget or calendar blocks it', () => {
  const base = champions();
  const wageCap = wageBill(base) + 9;
  const agent = { ...cover, value: 8 };
  const initial = { ...base, wageCap, freeAgents: [agent], budget: 8.5 };
  const view = render(<FreeAgentPool career={initial} onSignFreeAgent={vi.fn()} />);
  for (const state of [initial, { ...initial, freeAgents: [cover], budget: 2.83 },
    { ...initial, freeAgents: [cover], budget: 2.84, week: base.calendar.length }]) {
    view.rerender(<FreeAgentPool career={state} onSignFreeAgent={vi.fn()} />);
    expect(screen.queryByText(/you could pay for both|Adjust wage budget/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Over the cap' })).toBeDisabled();
  }
});

it('separates the Espanyol mix of 15 wage blocks and six refusals without touching the save', () => {
  const team = champions();
  const freeAgents = Array.from({ length: 21 }, (_, i) => ({
    ...cover, name: i < 6 ? 'Star ' + i : 'Reserve ' + i, rating: i < 6 ? 87 : 86,
  }));
  const state = { ...team, freeAgents, wageCap: wageBill(team) + 1 };
  const sign = vi.fn();
  const snapshot = JSON.stringify(state);
  const view = render(<FreeAgentPool career={state} onSignFreeAgent={sign} />);
  const filter = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  expect(screen.getByText('6 players declined.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Can sign now (0)' })).toBeVisible();
  filter('Over wage cap (15)');
  const rows = () => [...view.container.querySelectorAll('[data-sign-index]')];
  expect(rows().map(n => n.getAttribute('data-sign-index'))).toEqual(Array.from({ length: 15 }, (_, i) => String(i + 6)));
  rows().forEach(n => expect(n).toBeDisabled());
  expect(screen.queryByText('Star 0')).toBeNull();
  expect(screen.getByText(/These players are open to talks/)).toBeVisible();
  const search = screen.getByRole('searchbox');
  fireEvent.change(search, { target: { value: 'Star 5' } });
  expect(screen.getByText('1 player declined in this search.')).toBeVisible();
  expect(screen.getByText(/No wage blocks here/)).toBeVisible();
  filter('Show all (1)');
  expect(screen.getByText('Star 5')).toBeVisible();
  fireEvent.change(search, { target: { value: '' } });
  filter('Can sign now (0)');
  filter('Over wage cap (15)');
  view.rerender(<FreeAgentPool career={{ ...state, wageCap: 10000 }} onSignFreeAgent={sign} />);
  expect(rows()).toHaveLength(0);
  filter('Can sign now (15)');
  expect(rows()).toHaveLength(15);
  expect(screen.queryByText('Star 5')).toBeNull();
  filter('Show all (21)');
  expect(rows()).toHaveLength(21);
  expect(JSON.stringify(state)).toBe(snapshot);
  expect(sign).not.toHaveBeenCalled();
});

it('keeps releases and full squads out of the wage and refusal totals', () => {
  const team = champions();
  const state: CareerState = { ...team, squad: Array.from({ length: 30 }, (_, i) => ({ ...team.squad[i % 11], id: 'full-' + (i + 1) })),
    freeAgents: [{ ...cover, name: 'Dismissed', fromMyClub: true, reason: 'released' as const }, cover] };
  render(<FreeAgentPool career={state} onSignFreeAgent={vi.fn()} />);
  expect(screen.getByText(/You released him/)).toBeVisible();
  expect(screen.getByText(/Make room below 30/)).toBeVisible();
  expect(screen.queryByText(/players? declined/)).toBeNull();
  expect(screen.queryByRole('button', { name: /Over wage cap/ })).toBeNull();
});
