import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BudgetBuilderBoard } from '@/components/budget-builder/BudgetBuilderBoard';
import { FORMATIONS } from '@/lib/squadDeal';
import { recordCompletion } from '@/lib/completions';

const readMarket = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from() {
      let year: number;
      return {
        select() { return this; },
        eq(_column: string, value: number) { year = value; return this; },
        order() { return this; },
        limit() { return readMarket(year); },
      };
    },
  },
}));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));

const archive = Array.from({ length: 33 }, (_, index) => ({
  player_name: `Archive fixture ${index}`,
  position: FORMATIONS[0].slots[index % 11].label,
  club: 'Fixture club',
  nationality: 'Fixture country',
  market_value_usd: 5_000_000,
}));
const failure = { data: null, error: { message: 'Fixture unavailable' } };
const today = /Today The 2026 market/;
const winger = /^RW slot 9: empty$/;

// Flush immediate market responses before querying the loaded pitch. Repeated
// global role lookups also compute every card name and loading diagnostic.
const showMarket = () => act(async () => { render(<BudgetBuilderBoard />); });
const pitch = () => within(document.querySelector('[data-budget-slot]')!.parentElement!);
const markets = () => within(screen.getByText('Today').closest('button')!.parentElement!);
const shortlist = () => within(screen.getByRole('region', { name: 'Signing shortlist' }));
// The pitch and offers have unique aria-labels. Locate that one control
// before computing accessibility and visibility, even in a full market.
function marketButton(name: string | RegExp) {
  const button = screen.getByLabelText(name, { selector: 'button' });
  expect(button).toHaveRole('button');
  expect(button).toHaveAccessibleName(name);
  expect(button).toBeVisible();
  return button;
}
const chooseYear = (era: RegExp) => act(async () => {
  fireEvent.click(markets().getByRole('button', { name: era }));
});

beforeEach(() => { vi.clearAllMocks(); });
afterEach(cleanup);

it.each([
  { year: 2007, cause: 'failed read', firstResponse: failure },
  { year: 2015, cause: 'empty read', firstResponse: { data: [], error: null } },
  { year: 2015, cause: 'thin read', firstResponse: { data: archive.slice(0, 32), error: null } },
])('retries the $year market after a $cause without substituting Today players', async ({ year, firstResponse }) => {
  let archiveResponse = firstResponse;
  readMarket.mockImplementation(async requestedYear => requestedYear === 2026 ? failure : archiveResponse);
  await showMarket();
  fireEvent.click(marketButton(winger));
  expect(marketButton(/^Preview signing Lamine Yamal/)).toBeVisible();
  const era = new RegExp(`${year} `);
  await chooseYear(era);
  expect(screen.getByText(`Couldn't load the ${year} market.`)).toBeVisible();
  expect(screen.queryByRole('button', { name: winger })).toBeNull();
  expect(screen.queryByRole('button', { name: /^Play the Final/ })).toBeNull();
  fireEvent.click(markets().getByRole('button', { name: today }));
  expect(marketButton(winger)).toBeVisible();
  fireEvent.click(markets().getByRole('button', { name: era }));
  expect(screen.getByText(`Couldn't load the ${year} market.`)).toBeVisible();

  archiveResponse = { data: archive, error: null };
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  fireEvent.click(marketButton(winger));
  expect(screen.queryByRole('button', { name: /^Preview signing Lamine Yamal/ })).toBeNull();
  fireEvent.click(marketButton('Preview signing Archive fixture 8 for $5M'));
  fireEvent.click(shortlist().getByRole('button', { name: 'Confirm signing' }));
  expect(marketButton('RW slot 9: Archive fixture 8')).toBeVisible();
  expect(readMarket.mock.calls).toEqual([[2026], [year], [year]]);
  expect(recordCompletion).not.toHaveBeenCalled();
});

it('can return to the cached Today market while the historic request is pending', async () => {
  let finishArchive!: (response: typeof failure) => void;
  const pending = new Promise<typeof failure>(resolve => { finishArchive = resolve; });
  readMarket.mockImplementation(async year => year === 2026 ? failure : pending);
  await showMarket();
  expect(marketButton(winger)).toBeVisible();
  fireEvent.click(markets().getByRole('button', { name: /2007 When 40M/ }));
  expect(screen.getByText('Loading the market…')).toBeVisible();
  fireEvent.click(markets().getByRole('button', { name: today }));
  expect(marketButton(winger)).toBeVisible();
  await act(async () => { finishArchive(failure); });
  fireEvent.click(marketButton(winger));
  expect(marketButton(/^Preview signing Lamine Yamal/)).toBeVisible();
  expect(screen.queryByText("Couldn't load the 2007 market.")).toBeNull();
  expect(readMarket.mock.calls).toEqual([[2026], [2007]]);
});

it('starts the same eligible market at either price end and signs a bargain for its unchanged fee', async () => {
  const keepers = Array.from({ length: 75 }, (_, index) => ({
    ...archive[0], player_name: 'Budget fixture keeper ' + (index + 1),
    position: 'GK', market_value_usd: (75 - index) * 1_000_000,
  }));
  readMarket.mockResolvedValue({ data: [...keepers, ...archive.filter(row => row.position !== 'GK')], error: null });
  const { container } = render(<BudgetBuilderBoard />);
  const keeper = await screen.findByRole('button', { name: 'GK slot 1: empty' });
  fireEvent.click(keeper);
  // Avoid computing every card's accessible name for every action. Check
  // the price and accessible name of the actual first offer at each end.
  const offers = () => container.querySelectorAll<HTMLButtonElement>('#budget-signing-picker button[aria-label^="Preview signing"]');
  const preview = () => within(container.querySelector<HTMLElement>('[data-budget-preview]')!);
  expect(offers()[0]).toHaveAccessibleName('Preview signing Budget fixture keeper 1 for $75M');
  expect(screen.getByText(/Showing 1 to 60 of 75 eligible players/)).toBeVisible();
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Signing shortlist pages' })).getByRole('button', { name: 'Next' }));
  expect(offers()).toHaveLength(15);
  fireEvent.click(offers()[0]);
  expect(screen.getByText('$985M', { exact: true })).toBeVisible();

  const sort = screen.getByRole('combobox', { name: 'Sort eligible players by price' });
  fireEvent.change(sort, { target: { value: 'lowest' } });
  expect(screen.getByText(/Showing 1 to 60 of 75 eligible players, lowest price first/)).toBeVisible();
  expect(offers()[0]).toHaveAccessibleName('Preview signing Budget fixture keeper 75 for $1M');
  expect(screen.getByText('$985M', { exact: true })).toBeVisible();
  expect(preview().getByRole('button', { name: 'Confirm signing' })).toBeEnabled();
  expect(keeper).toHaveAccessibleName('GK slot 1: empty');
  expect(keeper).toBeVisible();

  fireEvent.change(screen.getByRole('textbox', { name: 'Search eligible players by name or club' }), { target: { value: 'keeper 7' } });
  expect(offers()).toHaveLength(7);
  expect(offers()[0]).toHaveAccessibleName('Preview signing Budget fixture keeper 75 for $1M');
  fireEvent.click(offers()[0]);
  expect(screen.getByText('$999M', { exact: true })).toBeVisible();
  fireEvent.click(preview().getByRole('button', { name: 'Confirm signing' }));
  expect(screen.getByRole('button', { name: 'GK slot 1: Budget fixture keeper 75' })).toBeVisible();
  expect(screen.getByText('Budget fixture keeper 75 signed for $1M.')).toBeVisible();
  expect(readMarket.mock.calls).toEqual([[2026]]);
  expect(recordCompletion).not.toHaveBeenCalled();
});

it.each([2026, 2015, 2007])('opens a clean RW shortlist after a keeper search in %i', async year => {
  const data = archive.map(p => p.position === 'RW' ? { ...p, position: 'Right Winger' } : p);
  readMarket.mockResolvedValue({ data, error: null });
  await showMarket();
  if (year !== 2026) await chooseYear(new RegExp(year + ' '));
  fireEvent.click(pitch().getByRole('button', { name: /^GK slot/ }));
  const input = shortlist().getByRole('textbox');
  fireEvent.change(input, { target: { value: 'fixture 0' } });
  fireEvent.click(pitch().getByRole('button', { name: winger }));
  expect(input).toHaveValue('');
  const offers = () => shortlist().queryAllByRole('button', { name: /^Preview signing/ });
  const initial = offers();
  expect(initial).toHaveLength(3);
  expect(initial[0]).toHaveTextContent('RW');
  fireEvent.change(input, { target: { value: 'RW' } });
  expect(offers()).toHaveLength(3);
  fireEvent.change(input, { target: { value: 'missing' } });
  expect(offers()).toHaveLength(0);
  fireEvent.click(shortlist().getByRole('button', { name: 'Clear search' }));
  fireEvent.click(offers()[0]);
  fireEvent.click(shortlist().getByRole('button', { name: 'Confirm signing' }));
  expect(pitch().getByRole('button', { name: 'RW slot 9: Archive fixture 8' })).toHaveFocus();
  expect(recordCompletion).not.toHaveBeenCalled();
});

it('keeps the budget binding and distinguishes unaffordable players from an empty pool', async () => {
  readMarket.mockResolvedValue({ data: archive.map((p, i) => i ? p : { ...p, market_value_usd: 999_000_000 }), error: null });
  render(<BudgetBuilderBoard />);
  fireEvent.click(await screen.findByRole('button', { name: /^GK slot/ }));
  fireEvent.click(screen.getByRole('button', { name: /Preview signing Archive fixture 0 / }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm signing' }));
  fireEvent.click(screen.getByRole('button', { name: winger }));
  expect(screen.getByText(/cheapest fit costs \$5M/)).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Preview signing/ })).toBeNull();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'fixture' } });
  fireEvent.change(screen.getByLabelText('Choose player pool'), { target: { value: 'premier' } });
  expect(screen.getByRole('textbox')).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: 'Show all leagues' }));
  expect(screen.getByText(/cheapest fit costs \$5M/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /^GK slot/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Release Archive fixture 0 / }));
  fireEvent.click(screen.getByRole('button', { name: winger }));
  expect(screen.getAllByRole('button', { name: /^Preview signing/ })).toHaveLength(3);
});

it('can sign both 2015 Traorés without offering a repeat listing or a transfer twice', async () => {
  const midfielder = { ...archive[0], player_name: 'Adama Traoré', nationality: 'Mali', age: 19,
    club: 'LOSC Lille', position: 'Central Midfield', market_value_usd: 11_000_000 };
  const winger = { ...midfielder, nationality: 'Spain', age: 18, club: 'FC Barcelona',
    position: 'Right Winger', market_value_usd: 9_000_000 };
  readMarket.mockResolvedValue({ data: [...archive, midfielder, winger, winger,
    { ...winger, club: 'Another club' }, { ...winger, age: null, club: 'Unknown club' }], error: null });
  render(<BudgetBuilderBoard />);
  fireEvent.click(await screen.findByRole('button', { name: /2015 Prime/ }));
  fireEvent.click(await screen.findByRole('button', { name: /^CM slot 6/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview signing Adama Traoré for $11M' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm signing' }));
  fireEvent.click(screen.getByRole('button', { name: /^RW slot 9/ }));
  const offer = screen.getByRole('button', { name: /^Preview signing Adama Traoré/ });
  expect(offer).toHaveAccessibleName('Preview signing Adama Traoré (FC Barcelona) for $9M');
  expect(offer).toHaveTextContent('RW');
  fireEvent.click(offer);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm signing' }));
  expect(screen.getByRole('button', { name: 'CM slot 6: Adama Traoré' })).toHaveTextContent('Traoré');
  expect(screen.getByRole('button', { name: 'RW slot 9: Adama Traoré (FC Barcelona)' })).toHaveTextContent('Traoré');
  expect(screen.getByText('2/11 signed')).toBeVisible();
  expect(screen.getByText(/Spent \$20M of/)).toBeVisible();
});
