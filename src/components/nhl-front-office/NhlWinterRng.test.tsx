import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NHL_TEAM_MAP } from '@/data/conquestDataNhl';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { keyedRng } from '@/lib/keyedRng';
import { archiveNhlFoRounds } from '@/lib/nhlFoRoundArchive';
import type { NhlDraftSigning } from '@/lib/nhlFoDraftArchive';
import { initNhlLeague, runNhlFoPlayoffs, NHL_FO_ROUNDS, type NhlLeague, type NhlProspect } from '@/lib/nhlFrontOffice';
import { openNhlDesk } from '@/lib/nhlGmDesk';
import { hasPendingSaves } from '@/lib/safeStorage';
import NhlFrontOfficeBoard from '@/components/nhl-front-office/NhlFrontOfficeBoard';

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

function expectSignedClass(before: NhlLeague, after: NhlLeague, draft: NhlProspect[], signings: NhlDraftSigning[]) {
  const original = new Set(idsFor(before));
  const draftId = new Map(draft.map(prospect => [`nhl-rookie-${prospect.id}`, prospect]));
  const rosterSignings = Object.values(after.teams).flatMap(club => club.players
    .filter(player => !original.has(player.id) && draftId.has(player.id))
    .map(player => [club.abbr, draftId.get(player.id)!.id, player.id, player.name, player.pos]));
  expect(signings.map(row => [row.team, row.prospectId, row.playerId, row.name, row.position]).sort()).toEqual(rosterSignings.sort());
  const spent = new Map<string, number>();
  for (const row of signings) {
    const index = spent.get(row.team) ?? 0;
    expect(row.rightRound).toBe(before.teams[row.team].picks[index]);
    spent.set(row.team, index + 1);
  }
}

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
  expect(signed.league.draftArchive).toHaveLength(1);
  const firstBatch = signed.league.draftArchive[0].signings as NhlDraftSigning[];
  expect(firstBatch[0]).toMatchObject({ team, rightRound: 1, prospectId: first.id });
  expect(firstBatch.some(row => row.team !== team)).toBe(true);
  expectSignedClass(JSON.parse(opened).league, signed.league, cls, firstBatch);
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
  const [edition] = winter.league.draftArchive;
  const finalBatch = edition.signings.slice(firstBatch.length) as NhlDraftSigning[];
  expect(edition).toMatchObject({ v: 1, draftYear: 2028 });
  expect(edition.signings.slice(0, firstBatch.length)).toEqual(firstBatch);
  expect(finalBatch[0]).toMatchObject({ team, rightRound: 2, prospectId: next.id });
  expectSignedClass(signed.league, winter.league, signed.draftClass, finalBatch);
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
  fireEvent.click(screen.getByRole('button', { name: /Standings/ }));
  const history = within(screen.getByRole('region', { name: 'Draft history' }));
  expect(history.getByText(`Partial record. ${edition.signings.length} recorded signings.`)).toBeVisible();
  const listed = within(history.getByRole('list', { name: '2028 draft signings' })).getAllByRole('listitem');
  expect(listed).toHaveLength(edition.signings.length);
  for (const [index, row] of (edition.signings as NhlDraftSigning[]).entries()) {
    const club = NHL_TEAM_MAP.get(row.team)!;
    expect(listed[index]).toHaveTextContent(`${row.name} · ${row.position}`);
    expect(listed[index]).toHaveTextContent(`${club.city} ${club.name} · Round ${row.rightRound} right`);
    expect(listed[index]).not.toHaveTextContent(/#\d/);
  }
  expect(bytes()).toBe(rolled);

  const fromBeforeHistory = JSON.parse(checkpoint);
  delete fromBeforeHistory.league.draftArchive;
  reopen(JSON.stringify(fromBeforeHistory));
  fireEvent.click(pick(next));
  expect(read().league.draftArchive).toEqual([{ v: 1, draftYear: 2028, signings: finalBatch }]);
  expect(ambient).not.toHaveBeenCalled();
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
  expect(read().league.draftArchive).toHaveLength(1);
  const onlyRivals = read().league.draftArchive[0].signings as NhlDraftSigning[];
  expect(onlyRivals.every(row => row.team !== team)).toBe(true);
  expectSignedClass(JSON.parse(opened).league, read().league, JSON.parse(opened).draftClass, onlyRivals);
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
  expect(earlier.league.draftArchive).toBeUndefined();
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
