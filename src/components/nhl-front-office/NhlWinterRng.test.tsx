import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { keyedRng } from '@/lib/keyedRng';
import { archiveNhlFoRounds } from '@/lib/nhlFoRoundArchive';
import { initNhlLeague, runNhlFoPlayoffs, NHL_FO_ROUNDS, type NhlLeague, type NhlProspect } from '@/lib/nhlFrontOffice';
import { openNhlDesk } from '@/lib/nhlGmDesk';
import { hasPendingSaves } from '@/lib/safeStorage';
import NhlFrontOfficeBoard from './NhlFrontOfficeBoard';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'nhl-front-office-save-v1';
const team = 'MTL';
const world = '00000000000000000000000000000019';
const scope = `nhl-winter-v1-${world}-2028`;
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const openDraft = () => fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
const prospects = () => within(screen.getByRole('region', { name: 'Draft prospects' }));
const pick = (prospect: NhlProspect) => prospects().getByText(prospect.name, { exact: true }).closest('button')!;
const idsFor = (league: NhlLeague) => [...Object.values(league.teams).flatMap(club => club.players), ...league.freeAgents].map(player => player.id);

function reopen(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<NhlFrontOfficeBoard />);
  expect(bytes()).toBe(raw);
}

async function fixture() {
  const ambient = vi.spyOn(Math, 'random').mockImplementation(keyedRng('NHL winter normal Montreal start'));
  const mint = vi.spyOn(crypto, 'getRandomValues').mockImplementation(values => {
    if (values instanceof Uint32Array && values.length === 4) values.set([0, 0, 0, 25]);
    return values;
  });
  render(<NhlFrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: /Montreal Canadiens/ }));
  await screen.findByText('Play', { exact: true });
  mint.mockRestore();
  const opened = read();
  expect(opened).toMatchObject({ worldId: world, league: { winterRngVersion: 1, regularRngVersion: 1, postseasonRngVersion: 1 } });

  const earlier = initNhlLeague(keyedRng('NHL winter earlier league'));
  earlier.round = NHL_FO_ROUNDS;
  earlier.regularCalendar = createFoRegularCalendar('nhl', 2026);
  earlier.playoffGoalScoring = 1;
  const previous = runNhlFoPlayoffs(earlier, keyedRng('NHL winter earlier postseason'));
  earlier.champions.push({ season: earlier.season, team: previous.champion });
  const priorArchive = archiveNhlFoRounds(earlier, team, null, null, previous)!;
  expect(priorArchive[0].postseason?.series).toHaveLength(15);

  const league: NhlLeague = { ...opened.league, season: 2027, round: NHL_FO_ROUNDS, champions: earlier.champions,
    regularCalendar: createFoRegularCalendar('nhl', 2027), roundGoals: { v: 1, season: 2027, team, rounds: [] }, roundArchive: priorArchive };
  // Retain only three active players at a CPU club so winter must mint real reserves.
  league.teams.NYR.players = league.teams.NYR.players.slice(0, 3);
  reopen(JSON.stringify({ ...opened, league, gm: openNhlDesk(league, team), trust: 100, seasonsPlayed: 1 }));
  fireEvent.click(screen.getByText('Play', { exact: true }));
  const last = screen.getByRole('button', { name: 'Final stretch + playoffs' });
  await waitFor(() => expect(last).toBeEnabled());
  ambient.mockImplementation(keyedRng('NHL winter actual final regular round'));
  fireEvent.click(last);
  expect(read().postseason.series).toHaveLength(15);
  return { recap: bytes(), ambient, priorArchive };
}

function retryExact(before: string, expected: string, command: () => void, refused: () => void) {
  const set = Storage.prototype.setItem;
  const attempts: string[] = [];
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key && attempts.push(value) === 1) return;
    set.call(this, name, value);
  });
  command();
  expect(screen.getByRole('alert')).toHaveTextContent('Franchise progress is not saved');
  expect(hasPendingSaves()).toBe(true);
  expect(bytes() === before && attempts[0] === expected).toBe(true);
  refused();
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(attempts.length === 2 && attempts[1] === expected && bytes() === expected).toBe(true);
  expect(hasPendingSaves()).toBe(false);
  spy.mockRestore();
}

function visibleProspect(): NhlProspect {
  const first = prospects().getAllByRole('button', { name: /· age \d+/ })[0];
  const player = (read().draftClass as NhlProspect[]).find(candidate => within(first).queryByText(candidate.name, { exact: true }));
  expect(player).toBeDefined();
  return player!;
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('commits draft setup, each selection and the final winter with stable prospect and reserve IDs', async () => {
  const { recap, ambient, priorArchive } = await fixture();
  reopen(recap);
  ambient.mockReturnValue(.19).mockClear();
  openDraft();
  const opened = bytes();
  const cls = read().draftClass as NhlProspect[];
  expect(cls).toHaveLength(24);
  expect(cls.every(player => player.id.startsWith(`${scope}-class-opening-`))).toBe(true);
  expect(new Set(cls.map(player => player.id)).size).toBe(24);
  const first = visibleProspect();
  fireEvent.click(pick(first));
  const checkpoint = bytes();
  const signed = read();
  expect(signed).toMatchObject({ phase: 'draft', picksLeft: 1, draftBatchesLeft: 1 });
  expect(idsFor(signed.league)).toContain(`nhl-rookie-${first.id}`);
  expect(Object.values(signed.league.teams as NhlLeague['teams']).filter(club => club.abbr !== team)
    .flatMap(club => club.players).some(player => player.id.startsWith(`nhl-rookie-${scope}`))).toBe(true);
  const next = visibleProspect();
  const button = pick(next);
  act(() => { fireEvent.click(button); fireEvent.click(button); });
  const rolled = bytes();
  const winter = read();
  expect(winter).toMatchObject({ phase: 'hub', worldId: world, league: { season: 2028, round: 1, winterRngVersion: 1 } });
  const ids = idsFor(winter.league);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.filter(id => id.startsWith(`${scope}-reserve-`)).length).toBeGreaterThan(0);
  for (const selection of [first, next]) expect(ids.filter(id => id === `nhl-rookie-${selection.id}`)).toHaveLength(1);
  expect(winter.league.roundArchive[0]).toEqual(priorArchive[0]);
  expect(winter.league.roundArchive[1].postseason).toEqual({ champion: signed.postseason.champion, series: signed.postseason.series });
  expect(winter.league.roundArchive[1].roundGoals).toEqual(signed.league.roundGoals);
  expect(ambient).not.toHaveBeenCalled();

  reopen(recap);
  ambient.mockReturnValue(.86).mockClear();
  retryExact(recap, opened, openDraft, () => expect(screen.queryByRole('region', { name: 'Draft prospects' })).toBeNull());
  retryExact(opened, checkpoint, () => fireEvent.click(pick(first)), () => expect(pick(first)).toBeVisible());
  reopen(checkpoint);
  retryExact(checkpoint, rolled, () => fireEvent.click(pick(next)), () => expect(pick(next)).toBeVisible());
  expect(ambient).not.toHaveBeenCalled();
  reopen(rolled);
  expect(screen.getByText('Play', { exact: true })).toBeVisible();
  expect(bytes()).toBe(rolled);
});

it('rebuilds an empty board exactly and respects the peer that saved first', async () => {
  const { recap, ambient } = await fixture();
  reopen(recap);
  openDraft();
  fireEvent.click(pick(visibleProspect()));
  const incomplete = read();
  const rookies = idsFor(incomplete.league).filter(id => id.startsWith(`nhl-rookie-${scope}`));
  incomplete.draftClass = [];
  const missing = JSON.stringify(incomplete);
  const rebuild = () => fireEvent.click(screen.getByRole('button', { name: 'Generate remaining prospects' }));
  reopen(missing);
  ambient.mockReturnValue(.31).mockClear();
  rebuild();
  const restored = bytes();
  expect(read().draftClass[0].id).toMatch(/class-replacement-1-1-/);
  expect(idsFor(read().league)).toEqual(expect.arrayContaining(rookies));
  reopen(missing);
  retryExact(missing, restored, rebuild, () => expect(screen.getByRole('button', { name: 'Generate remaining prospects' })).toBeVisible());
  expect(ambient).not.toHaveBeenCalled();

  reopen(missing);
  const put = Storage.prototype.setItem;
  const refused = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name !== key) put.call(this, name, value);
  });
  rebuild();
  expect(bytes()).toBe(missing);
  const peer = JSON.stringify({ ...incomplete, trust: 77 });
  put.call(localStorage, key, peer);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(screen.getByText(/This franchise changed in another tab/)).toBeVisible();
  expect(bytes()).toBe(peer);
  expect(refused.mock.calls).toHaveLength(1);
  expect(ambient).not.toHaveBeenCalled();
});

it('finishes a no-pick draft with stable rival signings and preserves the earlier ambient path', async () => {
  const { recap, ambient } = await fixture();
  const noRights = JSON.parse(recap);
  delete noRights.gm;
  noRights.league.teams[team].picks = [];
  const finish = () => fireEvent.click(screen.getByRole('button', { name: 'Finish the draft and offseason' }));
  reopen(JSON.stringify(noRights));
  ambient.mockReturnValue(.62).mockClear();
  openDraft();
  const opened = bytes();
  finish();
  const completed = bytes();
  expect(read()).toMatchObject({ phase: 'hub', league: { season: 2028, winterRngVersion: 1 } });
  expect((read().league as NhlLeague).teams[team].players.some(player => player.id.startsWith('nhl-rookie-'))).toBe(false);
  expect(idsFor(read().league).some(id => id.startsWith(`nhl-rookie-${scope}`))).toBe(true);
  expect(ambient).not.toHaveBeenCalled();
  reopen(opened);
  ambient.mockReturnValue(.13).mockClear();
  retryExact(opened, completed, finish, () => expect(screen.getByRole('button', { name: 'Finish the draft and offseason' })).toBeVisible());
  expect(ambient).not.toHaveBeenCalled();

  delete noRights.league.winterRngVersion;
  reopen(JSON.stringify(noRights));
  ambient.mockImplementation(keyedRng('NHL earlier draft and winter')).mockClear();
  openDraft();
  expect(read().draftClass[0].id).not.toContain('nhl-winter-v1');
  finish();
  const earlier = read();
  expect(earlier.league.winterRngVersion).toBeUndefined();
  expect(earlier.league.postseasonRngVersion).toBe(1);
  expect(earlier.league.regularRngVersion).toBe(1);
  expect(earlier.league.roundArchive[1].postseason.series).toHaveLength(15);
  expect(idsFor(earlier.league).some(id => id.startsWith('nhl-winter-v1'))).toBe(false);
  expect(ambient.mock.calls.length).toBeGreaterThan(100);
});

it.each([{ version: 2, worldId: world }, { version: 1, worldId: undefined }])(
  'preserves bytes for unsupported winter stream metadata ($version)', ({ version, worldId }) => {
    const league = initNhlLeague(keyedRng('NHL unsupported winter'));
    const before = JSON.stringify({ league: { ...league, winterRngVersion: version }, myTeam: team, worldId, phase: 'hub' });
    reopen(before);
    expect(screen.getByText('Delete unusable save')).toBeVisible();
    expect(bytes()).toBe(before);
  },
);
