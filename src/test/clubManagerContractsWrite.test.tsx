import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ContractsCard } from '@/components/club-manager/ContractsCard';
import { useClubManager } from '@/hooks/useClubManager';
import { type CareerState, expiringPlayers, freeAgentBlock, freeAgentsAtCurrentRatings, loadCareer, releaseBlock, SAVE_KEY,
  saveCareer, startCareer } from '@/lib/clubManager';
import { saveFence } from '@/lib/saveFence';

function ContractsDesk() {
  const game = useClubManager();
  if (game.phase === 'resume') return <button onClick={game.resume}>Resume career</button>;
  if (!game.career) return null;
  return <ContractsCard career={game.career} onRelease={game.terminate} onSignFreeAgent={game.signFree}
    onRenew={game.renew} onRenewWithClause={game.renewWithClause} onCommit={game.commitClubAction} />;
}

async function open(career: ReturnType<typeof startCareer>) {
  expect(saveCareer(career)).toBe(true);
  const view = render(<ContractsDesk />);
  fireEvent.click(await view.findByRole('button', { name: 'Resume career' }));
  return view;
}

function refuseSave(button: HTMLElement) {
  const setItem = Storage.prototype.setItem;
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
    if (key === SAVE_KEY) throw new DOMException('Storage is full', 'QuotaExceededError');
    setItem.call(this, key, value);
  });
  const before = localStorage.getItem(SAVE_KEY);
  try {
    fireEvent.click(button);
    expect(refusal).toHaveBeenCalledWith(SAVE_KEY, expect.any(String));
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);
  } finally {
    refusal.mockRestore();
  }
}

afterEach(() => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  vi.restoreAllMocks();
});

it('keeps the same settlement actionable after a refused contract release', async () => {
  const career = { ...startCareer('Brentford'), budget: 400 };
  const player = career.squad.find(candidate => !releaseBlock(career, candidate))!;
  career.setPieces = { ...career.setPieces!, penalties: player.id };
  const view = await open(career);
  const row = view.container.querySelector<HTMLElement>(`[data-cm-release-row="${player.id}"]`)!;
  fireEvent.click(within(row).getByRole('button', { name: /^Release,/ }));
  const confirm = within(row).getByRole('button', { name: 'Release him' });

  refuseSave(confirm);
  expect(confirm.isConnected).toBe(true);
  expect(view.queryByTestId('cm-contracts-cue')).toBeNull();
  fireEvent.click(confirm);

  const saved = loadCareer()!;
  expect(saved.squad.some(candidate => candidate.id === player.id)).toBe(false);
  expect(saved.severance?.filter(deal => deal.name === player.name)).toHaveLength(1);
  const raw: CareerState = JSON.parse(localStorage.getItem(SAVE_KEY)!);
  expect(raw.setPieces).toEqual(saved.setPieces);
  expect(raw.setPieces?.penalties).toEqual(expect.any(String));
  expect(raw.setPieces?.penalties).not.toBe(player.id);
  expect(view.getByTestId('cm-contracts-cue')).toHaveTextContent(`Released: ${player.name}`);
});

it.each([['plain', /^Renew/], ['clause', /^\+Clause/]])('retains %s renewal terms until a write is accepted', async (kind, label) => {
  const start = startCareer('Brentford');
  const player = start.squad[0];
  const career = { ...start, budget: 400, squad: start.squad.map(candidate => candidate.id === player.id
    ? { ...candidate, contractYears: 1, openingContract: undefined } : candidate) };
  expect(expiringPlayers(career).some(candidate => candidate.id === player.id)).toBe(true);
  const view = await open(career);
  const row = view.container.querySelector<HTMLElement>(`[data-cm-final-year="${player.id}"]`)!;
  const button = within(row).getByRole('button', { name: label });

  refuseSave(button);
  expect(button.isConnected).toBe(true);
  expect(view.queryByTestId('cm-contracts-cue')).toBeNull();
  fireEvent.click(button);

  const saved = loadCareer()!;
  const renewed = saved.squad.find(candidate => candidate.id === player.id)!;
  expect(renewed.contractYears).toBeGreaterThan(1);
  expect((renewed.releaseClause ?? 0) > 0).toBe(kind === 'clause');
  expect(saved.budget).toBeLessThan(career.budget);
  expect(view.getByTestId('cm-contracts-cue')).toHaveTextContent(`Renewed: ${player.name}`);
});

it('keeps the same free agent offer after a refused signing', async () => {
  const career = { ...startCareer('Brentford'), budget: 400 };
  const agent = { name: 'Fixture Free Agent', position: 'CM' as const, age: 26, rating: 55, value: 1,
    since: career.season, reason: 'unattached' as const, generated: true };
  career.freeAgents = [agent];
  const pool = freeAgentsAtCurrentRatings(career);
  expect(pool.map(player => player.name)).toEqual([agent.name]);
  expect(freeAgentBlock(career, pool[0])).toBeNull();
  const view = await open(career);
  const section = view.getByRole('region', { name: 'Free agents' });
  const button = within(section).getByRole('button', { name: /^Sign/ });

  refuseSave(button);
  expect(button.isConnected).toBe(true);
  expect(button).toBeEnabled();
  expect(view.queryByTestId('cm-contracts-cue')).toBeNull();
  fireEvent.click(button);

  const saved = loadCareer()!;
  expect(saved.squad.filter(candidate => candidate.name === agent.name)).toHaveLength(1);
  const raw: CareerState = JSON.parse(localStorage.getItem(SAVE_KEY)!);
  expect(raw.squad.find(candidate => candidate.name === agent.name)).toEqual(saved.squad.find(candidate => candidate.name === agent.name));
  expect(saved.budget).toBeLessThan(career.budget);
  expect(view.getByTestId('cm-contracts-cue')).toHaveTextContent(`Signed: ${agent.name}`);
});
