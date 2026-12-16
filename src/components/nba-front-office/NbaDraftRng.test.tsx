import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import NbaFrontOfficeBoard from './NbaFrontOfficeBoard';
import { initNbaLeague, NBA_ROUNDS, nbaNextCap, type NbaLeague, type NbaProspect } from '@/lib/nbaFrontOffice';
import { keyedRng } from '@/lib/keyedRng';
import type { FoRoundResult } from '@/lib/foRoundHistory';
import type { NbaEarnedDraftEdition, NbaOrdinaryDraftEdition, NbaOrdinaryPickReceipt } from '@/lib/nbaFoDraftArchive';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

const key = 'nba-front-office-save-v1';
const world = '00000000000000000000000000000001';
const scope = `nba-draft-v1-${world}-2027`;
const summerScope = `nba-offseason-v1-${world}-2027-reserve-`;
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const openDraft = () => fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
const startOffseason = () => fireEvent.click(screen.getByRole('button', { name: 'Start offseason' }));
const rookieIds = (league: NbaLeague) => Object.values(league.teams)
  .flatMap(club => club.players.filter(player => player.id.startsWith(`nba-rookie-${scope}-`)).map(player => player.id));
type DraftState = { league: NbaLeague; draftClass: NbaProspect[] };

function expectOrdinarySignings(before: DraftState, after: DraftState, signings: NbaOrdinaryPickReceipt[]) {
  const remaining = new Set(after.draftClass.map(prospect => prospect.id));
  const selected = before.draftClass.filter(prospect => !remaining.has(prospect.id));
  expect(signings.map(receipt => receipt.prospectId).sort()).toEqual(selected.map(prospect => prospect.id).sort());
  for (const [abbr, club] of Object.entries(after.league.teams)) {
    const previous = before.league.teams[abbr];
    const earlierIds = new Set(previous.players.map(player => player.id));
    const arrived = club.players.filter(player => !earlierIds.has(player.id));
    expect(signings.filter(receipt => receipt.team === abbr)).toEqual(arrived.map((player, index) => ({
      team: abbr, prospectId: selected.find(prospect => `nba-rookie-${prospect.id}` === player.id)?.id,
      playerId: player.id, name: player.name, position: player.pos, rightRound: previous.picks[index],
    })));
    expect(club.picks).toEqual(previous.picks.slice(arrived.length));
  }
}
const savedRounds = (rounds: FoRoundResult[]) => rounds.map(({ round, wins, losses, injuryReport }) => (
  { round, wins, losses, ...(injuryReport ? { injuryReport } : {}) }
));
let recap: string;

beforeAll(async () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('classic NBA regular stream opening'));
  const mint = vi.spyOn(crypto, 'getRandomValues').mockImplementation(values => {
    if (values instanceof Uint32Array && values.length === 4) values.set([0, 0, 0, 1]);
    return values;
  });
  try {
    render(<NbaFrontOfficeBoard />);
    fireEvent.click(screen.getByRole('button', { name: /Boston Celtics/ }));
    await waitFor(() => expect(read()?.league.round).toBe(1));
  } finally {
    mint.mockRestore();
  }
  expect(read()).toMatchObject({ worldId: world, league: { season: 2026, draftRngVersion: 1 } });
  fireEvent.click(screen.getByText('Play', { exact: true }));
  for (let round = 1; round < NBA_ROUNDS; round++) fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
  fireEvent.click(screen.getByRole('button', { name: 'Final stretch + playoffs' }));
  expect(read().postseason.series).toHaveLength(21);
  recap = bytes();
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
}, 30_000);

function reopen(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<NbaFrontOfficeBoard />);
  expect(bytes() === raw).toBe(true);
}

function refuseOnce() {
  const set = Storage.prototype.setItem;
  const attempts: string[] = [];
  const writer = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key && attempts.push(value) === 1) return;
    set.call(this, name, value);
  });
  return { attempts, writer };
}

function retryExact(before: string, after: string, action: () => void) {
  const { attempts, writer } = refuseOnce();
  action();
  expect(screen.getByRole('alert')).toHaveTextContent('Franchise progress is not saved');
  expect(bytes() === before).toBe(true);
  expect(attempts.length === 1 && attempts[0] === after).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(attempts.length === 2 && attempts[1] === after && bytes() === after).toBe(true);
  writer.mockRestore();
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('commits identical earned picks and complete offseason results across documents', async () => {
  const random = vi.spyOn(Math, 'random');
  reopen(recap);
  random.mockReturnValue(.16).mockClear();
  openDraft();
  const opened = bytes();
  const accepted = read();
  const classIds = accepted.draftClass.map((prospect: NbaProspect) => prospect.id);
  expect(classIds.length).toBeGreaterThan(60);
  expect(new Set(classIds).size).toBe(classIds.length);
  expect(classIds.every((id: string) => id.startsWith(`${scope}-earned-`))).toBe(true);
  expect(accepted.gm.blocks.draft.made).toBe(0);

  reopen(recap);
  random.mockReturnValue(.83).mockClear();
  retryExact(recap, opened, openDraft);
  await waitFor(() => expect(document.querySelector('[data-lottery-continue]')).toBeTruthy());
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-lottery-continue]')!);
  const onClock = bytes();
  expect(read().gm.blocks.draft.made).toBeGreaterThan(0);
  const chosen = document.querySelector<HTMLButtonElement>('[data-gm-draft-choice]')!.dataset.gmDraftChoice!;
  const pick = () => fireEvent.click(document.querySelector<HTMLButtonElement>(`[data-gm-draft-choice="${chosen}"]`)!);
  pick();
  const picked = bytes();
  const afterPick = read();
  expect(afterPick.draftClass.some((prospect: NbaProspect) => prospect.id === chosen)).toBe(false);
  expect(afterPick.league.teams.BOS.players).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: `nba-rookie-${chosen}`, rookieSeason: 2027, salary: expect.any(Number), years: expect.any(Number) }),
  ]));

  reopen(onClock);
  random.mockReturnValue(.34).mockClear();
  retryExact(onClock, picked, pick);
  const staff = () => fireEvent.click(document.querySelector<HTMLButtonElement>('[data-gm-draft-staff]')!);
  staff();
  const finished = bytes();
  const result = read();
  expect(result).toMatchObject({ phase: 'draft', picksLeft: 0, draftAiBatchesLeft: 0, league: { season: 2026 } });
  expect(result.league).not.toHaveProperty('ordinaryDraftArchive');
  expect(result.gm.blocks.draft.made).toBe(60);
  expect(result.league.cap).toBe(accepted.league.cap);
  expect(result.roundHistory).toEqual(accepted.roundHistory);
  expect(new Set(rookieIds(result.league)).size).toBe(60);
  expect(result.league.earnedDraftArchive, 'The accepted earned draft must retain its selections').toHaveLength(1);
  const [draftArchive] = result.league.earnedDraftArchive as NbaEarnedDraftEdition[];
  expect(draftArchive).toMatchObject({ v: 1, draftYear: 2027, firstSlot: 1, throughSlot: 60, totalSlots: 60 });
  expect(draftArchive.selections.map(row => row.overall)).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
  expect(draftArchive.selections.map(row => row.playerId).sort()).toEqual(rookieIds(result.league).sort());
  const prospects = new Map((accepted.draftClass as NbaProspect[]).map(prospect => [prospect.id, prospect]));
  for (const selection of draftArchive.selections) {
    const slot = result.gm.blocks.draft.slots[selection.overall - 1];
    const prospect = prospects.get(selection.prospectId)!;
    expect(selection).toEqual({ overall: slot.overall, round: slot.round, slot: slot.slot, team: slot.holder,
      prospectId: prospect.id, playerId: `nba-rookie-${prospect.id}`, name: prospect.name, position: prospect.pos });
    expect(result.league.teams[selection.team].players.find((player: { id: string }) => player.id === selection.playerId)?.name).toBe(selection.name);
  }
  expect(random).not.toHaveBeenCalled();

  reopen(picked);
  random.mockReturnValue(.94).mockClear();
  retryExact(picked, finished, staff);
  expect(random).not.toHaveBeenCalled();
  reopen(finished);
  expect(screen.getByRole('button', { name: 'Start offseason' })).toBeVisible();
  expect(document.querySelector('[data-gm-draft-choice]')).toBeNull();
  const summers = [];
  for (const seed of ['summer A', 'summer B']) {
    reopen(finished);
    random.mockImplementation(keyedRng(seed));
    startOffseason();
    const next = read();
    expect(next).toMatchObject({
      worldId: world, phase: 'hub', league: { season: 2027, cap: nbaNextCap(result.league.cap), draftRngVersion: 1, offseasonRngVersion: 1 },
    });
    expect(next.league.teams.BOS.players).toEqual(expect.arrayContaining([expect.objectContaining({ id: `nba-rookie-${chosen}` })]));
    const archive = next.league.roundArchive[0];
    expect(archive.rounds).toEqual(savedRounds(accepted.roundHistory.rounds));
    expect(archive.postseason.series).toEqual(accepted.postseason.series);
    expect(next.league.earnedDraftArchive).toEqual([draftArchive]);
    const reserves = Object.values((next.league as NbaLeague).teams)
      .flatMap(team => team.players.filter(player => player.id.startsWith(summerScope)));
    expect(reserves.length).toBeGreaterThan(0);
    expect(new Set(reserves.map(player => player.id)).size).toBe(reserves.length);
    summers.push(bytes());
  }
  expect(summers[0] === summers[1]).toBe(true);
  reopen(finished);
  random.mockImplementation(keyedRng('summer C'));
  const { attempts, writer } = refuseOnce();
  startOffseason();
  expect(screen.getByRole('alert')).toHaveTextContent('Franchise progress is not saved');
  expect(screen.queryByText('Play', { exact: true })).not.toBeInTheDocument();
  expect(bytes() === finished).toBe(true);
  expect(attempts.length === 1 && attempts[0] === summers[0]).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(attempts.length === 2 && attempts[1] === summers[0] && bytes() === summers[0]).toBe(true);
  writer.mockRestore();
  reopen(summers[0]);
  expect(read().league.season).toBe(2027);
  fireEvent.click(screen.getByText('Play', { exact: true }));
  for (let round = 1; round < NBA_ROUNDS; round++) fireEvent.click(screen.getByRole('button', { name: `Play Round ${round}` }));
  fireEvent.click(screen.getByRole('button', { name: 'Final stretch + playoffs' }));
  fireEvent.click(screen.getByRole('button', { name: /Say the right, empty things/ }));
  openDraft();
  await waitFor(() => expect(document.querySelector('[data-lottery-continue]')).toBeTruthy());
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-lottery-continue]')!);
  staff();
  startOffseason();
  const latest = bytes();
  reopen(latest);
  expect(read().league.season).toBe(2028);
  expect(read().league.earnedDraftArchive).toEqual([draftArchive, expect.objectContaining({ draftYear: 2028, totalSlots: 60 })]);
  fireEvent.click(screen.getByRole('button', { name: /Standings/ }));
  const history = within(screen.getByRole('region', { name: 'Earned draft history' }));
  const year = history.getByRole('combobox', { name: 'Draft year' });
  expect(year).toHaveValue('2028');
  fireEvent.change(year, { target: { value: '2027' } });
  const selected = within(history.getByRole('list', { name: '2027 earned draft selections' })).getAllByRole('listitem');
  expect(selected).toHaveLength(60);
  expect(selected[0]).toHaveTextContent(`#1 ${draftArchive.selections[0].name}`);
  expect(selected[59]).toHaveTextContent(`#60 ${draftArchive.selections[59].name}`);
  expect(bytes() === latest).toBe(true);
}, 30_000);

it('keeps ordinary draft classes, rival batches and recovery stable for a marked world', () => {
  const random = vi.spyOn(Math, 'random');
  const ordinary = JSON.parse(recap);
  delete ordinary.gm;
  const withoutDesk = JSON.stringify(ordinary);
  reopen(withoutDesk);
  random.mockReturnValue(.23).mockClear();
  openDraft();
  const opened = bytes();
  const first = read().draftClass[0] as NbaProspect;
  expect(read().league).not.toHaveProperty('ordinaryDraftArchive');
  expect(first.id.startsWith(`${scope}-ordinary-`)).toBe(true);
  expect(document.querySelector('[data-gm-earned-draft]')).toBeNull();
  const pick = (name: string) => fireEvent.click(screen.getByText(name, { exact: true }).closest('button')!);
  pick(first.name);
  const picked = bytes();
  expect(read().picksLeft).toBe(1);
  expect(rookieIds(read().league)).toHaveLength(6);
  expect(rookieIds(read().league)).toContain(`nba-rookie-${first.id}`);
  const [firstEdition] = read().league.ordinaryDraftArchive as NbaOrdinaryDraftEdition[];
  expect(firstEdition).toMatchObject({ v: 1, draftYear: 2027 });
  expect(firstEdition.selections).toHaveLength(6);
  expect(firstEdition.selections[0]).toMatchObject({ team: 'BOS', prospectId: first.id, rightRound: 1 });
  expectOrdinarySignings(JSON.parse(opened), read(), firstEdition.selections);

  reopen(withoutDesk);
  random.mockReturnValue(.79).mockClear();
  retryExact(withoutDesk, opened, openDraft);
  retryExact(opened, picked, () => pick(first.name));
  const second = read().draftClass[0] as NbaProspect;
  pick(second.name);
  const closed = bytes();
  expect(read()).toMatchObject({ phase: 'draft', picksLeft: 0, draftAiBatchesLeft: 0, league: { season: 2026 } });
  expect(rookieIds(read().league)).toHaveLength(12);
  expect(read().league).not.toHaveProperty('earnedDraftArchive');
  const [edition] = read().league.ordinaryDraftArchive as NbaOrdinaryDraftEdition[];
  expect(edition.selections.slice(0, 6)).toEqual(firstEdition.selections);
  expect(edition.selections).toHaveLength(12);
  expect(edition.selections[6]).toMatchObject({ team: 'BOS', prospectId: second.id, rightRound: 2 });
  expectOrdinarySignings(JSON.parse(picked), read(), edition.selections.slice(6));
  reopen(closed);
  expect(screen.getByRole('button', { name: 'Start offseason' })).toBeVisible();
  random.mockImplementation(keyedRng('ordinary summer A'));
  startOffseason();
  const summer = bytes();
  expect(read()).toMatchObject({ phase: 'hub', league: { season: 2027, offseasonRngVersion: 1 } });
  expect(read().league.ordinaryDraftArchive).toEqual([edition]);
  fireEvent.click(screen.getByRole('button', { name: /Standings/ }));
  expect(screen.queryByRole('region', { name: 'Earned draft history' })).toBeNull();
  const history = within(screen.getByRole('region', { name: 'Ordinary draft history' }));
  expect(history.getByText('Partial record. 12 recorded signings.')).toBeVisible();
  const archived = history.getAllByRole('listitem');
  expect(archived).toHaveLength(12);
  expect(archived[0]).toHaveTextContent(first.name);
  expect(archived[0]).toHaveTextContent('Boston Celtics · Round 1 right');
  expect(archived[6]).toHaveTextContent(second.name);
  reopen(closed);
  random.mockImplementation(keyedRng('ordinary summer B'));
  retryExact(closed, summer, startOffseason);

  const preArchive = JSON.parse(closed);
  delete preArchive.league.ordinaryDraftArchive;
  reopen(JSON.stringify(preArchive));
  startOffseason();
  expect(read().league).not.toHaveProperty('ordinaryDraftArchive');

  const inProgress = JSON.parse(picked);
  delete inProgress.league.ordinaryDraftArchive;
  reopen(JSON.stringify(inProgress));
  pick(second.name);
  expect(read().league.ordinaryDraftArchive).toEqual([{ ...edition, selections: edition.selections.slice(6) }]);

  const earlier = JSON.parse(closed);
  delete earlier.league.offseasonRngVersion;
  const earlierBytes = JSON.stringify(earlier);
  const earlierSchedules = [];
  for (const seed of ['earlier summer A', 'earlier summer B']) {
    reopen(earlierBytes);
    random.mockImplementation(keyedRng(seed)).mockClear();
    startOffseason();
    expect(random).toHaveBeenCalled();
    expect(read().league).not.toHaveProperty('offseasonRngVersion');
    earlierSchedules.push(read().league.schedule);
  }
  expect(earlierSchedules[0]).not.toEqual(earlierSchedules[1]);

  const empty = JSON.parse(picked);
  empty.draftClass = [];
  const missing = JSON.stringify(empty);
  reopen(missing);
  const recover = () => fireEvent.click(screen.getByRole('button', { name: 'Generate replacement class' }));
  recover();
  const replacement = bytes();
  expect(read().draftClass[0].id).toMatch(/replacement-1-1-/);
  expect(rookieIds(read().league)).toContain(`nba-rookie-${first.id}`);
  reopen(missing);
  random.mockReturnValue(.47).mockClear();
  retryExact(missing, replacement, recover);
  expect(random).not.toHaveBeenCalled();
}, 25_000);

it('keeps the original class stream for an existing postseason-version world', async () => {
  const random = vi.spyOn(Math, 'random');
  const older = JSON.parse(recap);
  delete older.league.draftRngVersion;
  delete older.league.offseasonRngVersion;
  const raw = JSON.stringify(older);
  const classes: NbaProspect[][] = [];
  for (const seed of ['old draft A', 'old draft B']) {
    reopen(raw);
    random.mockImplementation(keyedRng(seed)).mockClear();
    openDraft();
    expect(random.mock.calls.length).toBeGreaterThan(60);
    expect(read().league).not.toHaveProperty('draftRngVersion');
    expect(read().league.postseasonRngVersion).toBe(1);
    classes.push(read().draftClass);
    if (seed === 'old draft A') {
      await waitFor(() => expect(document.querySelector('[data-lottery-continue]')).toBeTruthy());
      fireEvent.click(document.querySelector<HTMLButtonElement>('[data-lottery-continue]')!);
      fireEvent.click(document.querySelector<HTMLButtonElement>('[data-gm-draft-staff]')!);
      expect(read().league.season).toBe(2027);
      expect(read().league).not.toHaveProperty('earnedDraftArchive');
    }
  }
  expect(classes[0].map(prospect => prospect.name)).not.toEqual(classes[1].map(prospect => prospect.name));
}, 20_000);

it('starts history at the actual cursor of a marked save already part way through its draft', async () => {
  reopen(recap);
  openDraft();
  await waitFor(() => expect(document.querySelector('[data-lottery-continue]')).toBeTruthy());
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-lottery-continue]')!);
  const old = read();
  const through = old.gm.blocks.draft.made as number;
  expect(through).toBeGreaterThan(0);
  delete old.league.earnedDraftArchive;
  reopen(JSON.stringify(old));
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-gm-draft-staff]')!);
  expect(read().league.earnedDraftArchive, 'Resumed drafts record the newly accepted slots').toHaveLength(1);
  const [partial] = read().league.earnedDraftArchive as NbaEarnedDraftEdition[];
  expect(partial).toMatchObject({ firstSlot: through + 1, throughSlot: 60, totalSlots: 60 });
  expect(partial.selections.map(selection => selection.overall)).toEqual(Array.from({ length: 60 - through }, (_, index) => index + through + 1));
  startOffseason();
  fireEvent.click(screen.getByRole('button', { name: /Standings/ }));
  const history = within(screen.getByRole('region', { name: 'Earned draft history' }));
  expect(history.getByText(`Partial record. Recorded slots ${through + 1} to 60 of 60.`)).toBeVisible();
  expect(within(history.getByRole('list')).getAllByRole('listitem')).toHaveLength(60 - through);
}, 20_000);

it.each(['draftRngVersion', 'offseasonRngVersion'])('holds exact bytes for an unsupported %s', version => {
  const league = initNbaLeague(keyedRng('unsupported NBA draft stream'));
  const raw = JSON.stringify({ worldId: world, league: { ...league, [version]: 2 }, myTeam: 'BOS', phase: 'hub' });
  localStorage.setItem(key, raw);
  const writer = vi.spyOn(Storage.prototype, 'setItem');
  render(<NbaFrontOfficeBoard />);
  expect(screen.getByRole('alert')).toHaveTextContent(/unsupported (draft|offseason) format/);
  expect(writer.mock.calls.some(([name]) => name === key)).toBe(false);
  expect(bytes() === raw).toBe(true);
});

it('accepts and retries the ordinary rival signings when the managed club has no rights', () => {
  const ordinary = JSON.parse(recap);
  delete ordinary.gm;
  ordinary.league.teams.BOS.picks = [];
  reopen(JSON.stringify(ordinary));
  openDraft();
  const opened = bytes();
  const finish = () => fireEvent.click(screen.getByRole('button', { name: 'Finish the draft' }));
  finish();
  const closed = bytes();
  const [edition] = read().league.ordinaryDraftArchive as NbaOrdinaryDraftEdition[];
  expect(edition.selections).toHaveLength(10);
  expect(edition.selections.every(pick => pick.team !== 'BOS')).toBe(true);
  expectOrdinarySignings(JSON.parse(opened), read(), edition.selections);
  reopen(opened);
  vi.spyOn(Math, 'random').mockReturnValue(.71);
  retryExact(opened, closed, finish);
  startOffseason();
  expect(read().league.ordinaryDraftArchive).toEqual([edition]);

  delete ordinary.league.draftRngVersion;
  delete ordinary.league.offseasonRngVersion;
  reopen(JSON.stringify(ordinary));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('legacy ordinary without owned rights'));
  openDraft();
  fireEvent.click(screen.getByRole('button', { name: 'Finish draft and offseason' }));
  expect(read()).toMatchObject({ phase: 'hub', league: { season: 2027 } });
  expect(read().league).not.toHaveProperty('ordinaryDraftArchive');
});
