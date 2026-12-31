import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import FightPromoterBoard from '@/components/fight-promoter/FightPromoterBoard';
import { titleRestriction } from '@/components/fight-promoter/boxingTerms';
import { newPromoter, runShow, type Booking, type PromoterState } from '@/lib/fightPromoter';
import { BOXING_SAVE_KEY } from '@/lib/fightPromoterRoutes';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

afterEach(() => { cleanup(); localStorage.clear(); });

function fixture() {
  const state = newPromoter('Twin cards', 'bout-terms');
  state.pool.forEach((fighter, i) => {
    fighter.weight = i < 2 ? 'fly' : 'heavy';
    fighter.attrs = { ...state.pool[0].attrs };
    fighter.wins = 4;
    fighter.losses = 1;
    fighter.damage = i < 4 ? 0 : 80;
  });
  return state;
}

function open(state: PromoterState) {
  const raw = JSON.stringify({ st: state });
  localStorage.setItem(BOXING_SAVE_KEY, raw);
  render(<FightPromoterBoard />);
  return raw;
}

const format = (number: number) => screen.getByLabelText(`Bout ${number} format`);
const change = (number: number, rounds: number) => fireEvent.change(format(number), { target: { value: String(rounds) } });
const titleOption = (number: number) => within(format(number)).getByRole('option', { name: /Show title/ });

it('keeps the eight-round default, reprices a single title and settles the selected formats once', () => {
  const state = fixture(), raw = open(state);
  const [a, b, c, d] = state.pool;
  for (const fighter of [a, b, c, d]) fireEvent.click(screen.getByText(fighter.name).closest('button')!);
  expect(format(1)).toHaveValue('8');
  expect(format(2)).toHaveValue('8');
  change(1, 12);
  expect(titleOption(2)).toBeDisabled();
  change(2, 12);
  expect(format(2)).toHaveValue('8');
  change(1, 6);
  expect(titleOption(2)).toBeEnabled();
  change(2, 12);
  expect(localStorage.getItem(BOXING_SAVE_KEY)).toBe(raw);
  const bookings: Booking[] = [
    { aId: a.id, bId: b.id, rounds: 6, title: false },
    { aId: c.id, bId: d.id, rounds: 12, title: true },
  ];
  const expected = runShow(state, { venueId: 'hall', ticketPrice: 220 / 1e6, bookings })!;
  for (const field of ['attendance', 'purses', 'profit'] as const) {
    expect(document.querySelector(`[data-boxing-${field}]`)).toHaveAttribute('data-value', String(expected.result[field]));
  }
  fireEvent.click(screen.getByRole('button', { name: 'Put the show on' }));
  expect(screen.getByText(/Scheduled for 6 rounds/)).toBeInTheDocument();
  expect(screen.getByText(/Scheduled for 12 rounds/)).toHaveTextContent(/Show title won by|Title unclaimed/);
  expect(JSON.parse(localStorage.getItem(BOXING_SAVE_KEY)!).st).toEqual(expected.state);
});

it('filters the matchmaker by eligibility and releases the title when an event is edited', () => {
  const state = fixture();
  state.pool[0].wins = 2;
  const raw = open(state);
  fireEvent.click(screen.getByRole('button', { name: /Matchmaker & ticket desk/ }));
  fireEvent.click(screen.getByLabelText('Find a 12-round title fight'));
  fireEvent.click(screen.getByRole('button', { name: /Book bout/ }));
  expect(format(1)).toHaveValue('12');
  expect(screen.queryByLabelText('Find a 12-round title fight')).toBeNull();
  change(1, 10);
  expect(format(1)).toHaveValue('10');
  expect(screen.getByLabelText('Find a 12-round title fight')).not.toBeChecked();
  expect(localStorage.getItem(BOXING_SAVE_KEY)).toBe(raw);
});

it('requires a legal, competitive pairing and two winning records for a title', () => {
  const [a, b, c] = fixture().pool;
  expect(titleRestriction(a, b)).toBeNull();
  expect(titleRestriction(a, c)).toMatch(/same division/);
  expect(titleRestriction(a, { ...b, damage: 80 })).toMatch(/licence/);
  expect(titleRestriction(a, { ...b, losses: b.wins })).toMatch(/more wins/);
  const elite = { power: 99, chin: 99, defence: 99, stamina: 99, speed: 99, ringIq: 99 };
  expect(titleRestriction(a, { ...b, attrs: elite })).toMatch(/gap/);
});
