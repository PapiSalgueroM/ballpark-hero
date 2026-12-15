import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { TransferScreen } from '@/components/club-manager/TransferScreen';
import { useClubManager } from '@/hooks/useClubManager';
import { buildMarket, doorRefusal, generateIncomingBids, loadCareer, moneyIn, offerTerms, releaseClauseOf, SAVE_KEY, saveCareer, startCareer, startReleaseClauseNegotiation, type MarketPlayer } from '@/lib/clubManager';
import { signingReleaseClause, wageWithReleaseClause } from '@/lib/clubManagerDeals';
import { fenceKeyOf, saveFence } from '@/lib/saveFence';
import { ensureEraRosters } from '@/lib/clubManagerEras';

const noop = () => {};

function ContractDesk({ player }: { player: MarketPlayer }) {
  const game = useClubManager();
  if (game.phase === 'resume') return <button onClick={game.resume}>Resume career</button>;
  if (!game.career) return null;
  return <TransferScreen career={game.career} market={[player]} deskNote={game.deskNote} onNegotiate={game.negotiate}
    onOffer={game.offer} onWalk={game.walk} onDismissNegotiation={game.dismissNegotiation} onClause={game.clause}
    onLoan={noop} onAcceptBid={noop} onRejectBid={noop} onSetStatus={noop} onLoanOut={noop}
    onProposeTerms={game.proposeTerms} onBuyLoanee={noop} onEndLoanEarly={noop} onRecallLoanee={noop} />;
}

function opening() {
  const career = { ...startCareer('Brentford'), budget: 250 };
  const player = buildMarket(career).find(row => (releaseClauseOf(row, career.season) ?? Infinity) < career.budget / 2
    && row.age < 29 && !doorRefusal(career, row, 'clause'))!;
  expect(player).toBeDefined();
  const fee = releaseClauseOf(player, career.season)!;
  return { career, player, fee };
}

afterEach(() => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  vi.restoreAllMocks();
});

it('agrees the fixed fee and separately saves the edited contract after a refused write', async () => {
  const { career, player, fee } = opening();
  expect(saveCareer(career)).toBe(true);
  const view = render(<ContractDesk player={player} />);
  fireEvent.click(await view.findByRole('button', { name: 'Resume career' }));
  fireEvent.click(view.getByRole('button', { name: `Open release-clause talks for ${player.name}` }));
  await view.findByText(`Release clause ${moneyIn(career)(fee)} to ${player.club}. Agree his wages, signing bonus and contract length before the fee is paid.`);
  const opened = loadCareer()!;
  expect(opened.budget).toBe(career.budget);
  expect(opened.squad.some(row => row.name === player.name)).toBe(false);
  const years = opened.negotiation!.terms!.want.years + 1;
  const bonus = Math.round((opened.negotiation!.terms!.want.bonus + 2.5) * 10) / 10;
  const input = view.getByRole('spinbutton', { name: 'Signing bonus in millions' });
  fireEvent.change(input, { target: { value: '' } });
  expect(input).toHaveDisplayValue('');
  fireEvent.change(input, { target: { value: String(bonus) } });
  fireEvent.click(view.getByRole('button', { name: new RegExp(`^${years}y$`) }));
  const submit = view.getByRole('button', { name: 'Put it to him' });
  const acceptedBytes = localStorage.getItem(SAVE_KEY);
  const setItem = Storage.prototype.setItem;
  const denied = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === SAVE_KEY) throw new DOMException('Storage full', 'QuotaExceededError');
    setItem.call(this, key, value);
  });
  fireEvent.click(submit);
  expect(denied).toHaveBeenCalledWith(SAVE_KEY, expect.any(String));
  expect(localStorage.getItem(SAVE_KEY)).toBe(acceptedBytes);
  expect(input).toHaveValue(bonus);
  denied.mockRestore();
  fireEvent.click(submit);
  await waitFor(() => expect(loadCareer()!.negotiation?.status).toBe('agreed'));
  const signed = loadCareer()!;
  expect(signed.budget).toBe(Math.round((career.budget - fee - bonus) * 10) / 10);
  expect(signed.seasonSignings.filter(row => row.name === player.name)).toMatchObject([{ dir: 'in', fee, bonus }]);
  expect(signed.squad.filter(row => row.name === player.name)).toMatchObject([{ contractYears: years }]);
  expect(signed.negotiation?.note).toContain(`${moneyIn(career)(bonus)} signing bonus`);
});

it('refuses a changed clause and a combined cost above the budget without transferring the player', () => {
  const { career, player, fee } = opening();
  const opened = startReleaseClauseNegotiation(career, player)!;
  const offer = opened.negotiation!.terms!.want;
  const changed = { ...opened, negotiation: { ...opened.negotiation!, agreedFee: fee - 1 } };
  const invalid = offerTerms(changed, offer)!;
  expect(invalid.negotiation?.terms?.note).toMatch(/could not be verified/);
  const overspend = offerTerms(opened, { ...offer, bonus: career.budget })!;
  expect(overspend.negotiation?.terms?.note).toMatch(/more than the budget/);
  for (const refused of [invalid, overspend]) {
    expect(refused.budget).toBe(career.budget);
    expect(refused.squad).toEqual(career.squad);
    expect(refused.seasonSignings).toEqual(career.seasonSignings);
  }
});

it('uses the lower dated Dortmund clause only in the qualifying summer', async () => {
  await ensureEraRosters('era2020');
  const career = { ...startCareer('Chelsea', 'era2020'), season: 3, budget: 250 };
  const player = buildMarket(career).find(row => row.name === 'Erling Haaland' && row.club === 'Borussia Dortmund')!;
  expect(player?.price).toBeGreaterThan(51);
  expect(releaseClauseOf(player, career.season, career)).toBe(51);
  const opened = startReleaseClauseNegotiation(career, player)!;
  expect(opened.negotiation?.agreedFee).toBe(51);
  const wanted = opened.negotiation!.terms!.want;
  const bonus = Math.round((wanted.bonus + 4.5) * 10) / 10;
  const signed = offerTerms(opened, { ...wanted, years: 5, bonus })!;
  expect(signed.seasonSignings.at(-1)).toMatchObject({ name: player.name, fee: 51, bonus });
  expect(signed.squad.find(row => row.name === player.name)?.contractYears).toBe(5);
  expect(releaseClauseOf(player, 4, { ...career, season: 4 })).not.toBe(51);
  expect(releaseClauseOf(player, 3, { ...career, transferWindow: 'january' })).not.toBe(51);
  expect(releaseClauseOf({ ...player, generated: true }, 3, career)).not.toBe(51);
});

it('offers a separate clause in the incoming contract and preserves the exact fee through a save retry', async () => {
  const { career, player, fee } = opening();
  const opened = startReleaseClauseNegotiation(career, player)!;
  const wanted = opened.negotiation!.terms!.want;
  const newClubClause = signingReleaseClause(player);
  const wage = wageWithReleaseClause(wanted.wage);
  expect(offerTerms(opened, { ...wanted, wage })!.negotiation?.status).toBe('open');
  expect(saveCareer(opened)).toBe(true);
  const view = render(<ContractDesk player={player} />);
  fireEvent.click(await view.findByRole('button', { name: 'Resume career' }));
  const clause = await view.findByRole('checkbox', { name: /release clause to his new contract/ });
  const wageInput = view.getByRole('spinbutton', { name: 'Weekly wage in thousands' });
  expect(clause).not.toBeChecked();
  expect(wageInput).toHaveValue(wanted.wage);
  fireEvent.click(clause);
  expect(clause).toBeChecked();
  expect(wageInput).toHaveValue(wage);
  expect(view.getByText('He will sign this')).toBeVisible();
  fireEvent.click(clause);
  expect(wageInput).toHaveValue(wanted.wage);
  fireEvent.click(clause);
  const held = localStorage.getItem(SAVE_KEY);
  const heldGeneration = localStorage.getItem(fenceKeyOf(SAVE_KEY));
  const set = Storage.prototype.setItem;
  const silent = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key !== SAVE_KEY) set.call(this, key, value);
  });
  fireEvent.click(view.getByRole('button', { name: 'Put it to him' }));
  await view.findByText('The release-clause offer could not be saved. Try these terms again.');
  expect(localStorage.getItem(SAVE_KEY)).toBe(held);
  expect(localStorage.getItem(fenceKeyOf(SAVE_KEY))).toBe(heldGeneration);
  expect(clause).toBeChecked();
  silent.mockRestore();
  fireEvent.click(view.getByRole('button', { name: 'Put it to him' }));
  await waitFor(() => expect(loadCareer()!.negotiation?.status).toBe('agreed'));
  const signed = loadCareer()!;
  const arrival = signed.squad.find(row => row.name === player.name)!;
  expect(arrival).toMatchObject({ wage, releaseClause: newClubClause, signedTerms: { releaseClause: newClubClause } });
  expect(signed.seasonSignings.filter(row => row.name === player.name)).toMatchObject([{ dir: 'in', fee, bonus: wanted.bonus }]);
  vi.spyOn(Math, 'random').mockReturnValue(0);
  generateIncomingBids(signed);
  expect(signed.incomingBids?.find(bid => bid.playerId === arrival.id)).toMatchObject({ clauseMet: true, offer: newClubClause });
});
