import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import MlbFrontOfficeBoard from './MlbFrontOfficeBoard';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { archiveMlbFoRounds } from '@/lib/mlbFoRoundArchive';
import { readMlbDraftArchive, type MlbDraftEdition, type MlbDraftSigning } from '@/lib/mlbFoDraftArchive';
import { initMlbLeague, runMlbPlayoffs, MLB_ROUNDS, type MlbLeague, type MlbProspect } from '@/lib/mlbFrontOffice';
import { openMlbDesk } from '@/lib/mlbGmDesk';
import { keyedRng } from '@/lib/keyedRng';
import { hasPendingSaves } from '@/lib/safeStorage';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const key = 'mlb-front-office-save-v1';
const team = 'BOS';
const world = '00000000000000000000000000000011';
const scope = `mlb-winter-v1-${world}-2028`;
const bytes = () => localStorage.getItem(key)!;
const read = () => JSON.parse(bytes());
const openDraft = () => fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
const pick = (prospect: MlbProspect) => screen.getByText(prospect.name, { exact: true }).closest('button')!;
const rosterIds = (league: MlbLeague) => [...Object.values(league.teams).flatMap(club => club.players), ...league.freeAgents].map(player => player.id);
const openHistory = () => {
  fireEvent.click(screen.getByRole('button', { name: /Standings/ }));
  return within(screen.getByRole('region', { name: 'Draft history' }));
};

function expectDraftRights(before: MlbLeague, picks: MlbDraftSigning[]) {
  const rights = new Map(Object.values(before.teams).map(club => [club.abbr, [...club.picks]]));
  for (const pick of picks) expect(pick.rightRound).toBe(rights.get(pick.team)?.shift());
}

function reopen(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<MlbFrontOfficeBoard />);
  expect(bytes() === raw).toBe(true);
}

function fixture() {
  const ambient = vi.spyOn(Math, 'random').mockImplementation(keyedRng('MLB winter normal Boston start'));
  const mint = vi.spyOn(crypto, 'getRandomValues').mockImplementation(values => {
    if (values instanceof Uint32Array && values.length === 4) values.set([0, 0, 0, 17]);
    return values;
  });
  render(<MlbFrontOfficeBoard />);
  fireEvent.click(screen.getByRole('button', { name: /Boston Red Sox/ }));
  mint.mockRestore();
  const opened = read();
  expect(opened).toMatchObject({ worldId: world, league: { winterRngVersion: 1 } });

  const old = initMlbLeague(keyedRng('MLB winter earlier real archive'));
  old.round = MLB_ROUNDS;
  old.octoberScoring = 1;
  const previousOctober = runMlbPlayoffs(old, keyedRng('MLB winter earlier real October'), undefined, team);
  old.champions.push({ season: old.season, team: previousOctober.champion });
  const priorArchive = archiveMlbFoRounds(old, team, null, null, previousOctober);
  expect(priorArchive?.[0].postseason?.series).toHaveLength(11);

  const league: MlbLeague = { ...opened.league, season: 2027, round: MLB_ROUNDS, champions: old.champions,
    regularCalendar: createFoRegularCalendar('mlb', 2027), roundRuns: { v: 1, season: 2027, team, rounds: [] }, roundArchive: priorArchive };
  // A thin CPU rotation guarantees the accepted winter has actual reserve IDs to compare.
  const newYork = league.teams.NYY;
  const firstTwo = newYork.players.filter(player => player.pos === 'SP').slice(0, 2);
  newYork.players = newYork.players.filter(player => player.pos !== 'SP' || firstTwo.includes(player));
  reopen(JSON.stringify({ ...opened, league, gm: openMlbDesk(league, team), trust: 100, seasonsPlayed: 1 }));
  fireEvent.click(screen.getByText('Play', { exact: true }));
  ambient.mockImplementation(keyedRng('MLB winter actual final regular round'));
  fireEvent.click(screen.getByRole('button', { name: 'Final stretch + October' }));
  expect(read().postseason.series).toHaveLength(11);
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

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

it('retries class opening, managed selection and the combined winter exactly across documents and ambient streams', () => {
  const { recap, ambient, priorArchive } = fixture();
  reopen(recap);
  ambient.mockReturnValue(.15).mockClear();
  openDraft();
  const opened = bytes();
  const opening = read();
  expect(opening.league).not.toHaveProperty('draftArchive');
  const cls = opening.draftClass as MlbProspect[];
  expect(cls).toHaveLength(24);
  expect(cls.every(player => player.id.startsWith(`${scope}-class-opening-`))).toBe(true);
  expect(new Set(cls.map(player => player.id)).size).toBe(24);
  const first = cls[0];
  fireEvent.click(pick(first));
  const checkpoint = bytes();
  const signed = read();
  expect(signed).toMatchObject({ phase: 'draft', picksLeft: 1, draftBatchesLeft: 1 });
  const beforeDraft = new Set(rosterIds(JSON.parse(opened).league));
  expect(rosterIds(signed.league).filter(id => !beforeDraft.has(id))).toHaveLength(6);
  expect(signed.league.teams.BOS.players).toEqual(expect.arrayContaining([expect.objectContaining({ id: `mlb-rookie-${first.id}` })]));
  const [firstEdition] = readMlbDraftArchive(signed.league);
  expect(firstEdition).toMatchObject({ v: 1, draftYear: 2028 });
  expect(firstEdition.signings).toHaveLength(6);
  expect(firstEdition.signings[0]).toMatchObject({ team, prospectId: first.id, rightRound: 1 });
  expectDraftRights(opening.league, firstEdition.signings);
  const signedBy = Object.values(signed.league.teams as MlbLeague['teams']).flatMap(club =>
    club.players.filter(player => !beforeDraft.has(player.id)).map(player => [club.abbr, player.id, player.name, player.pos]));
  expect(firstEdition.signings.map(pick => [pick.team, pick.playerId, pick.name, pick.position]).sort()).toEqual(signedBy.sort());
  expect(firstEdition.signings.map(pick => pick.prospectId)).toEqual([first.id, ...cls.slice(1, 6).map(prospect => prospect.id)]);

  const next = signed.draftClass[0] as MlbProspect;
  const lastButton = pick(next);
  act(() => { fireEvent.click(lastButton); fireEvent.click(lastButton); });
  const rolled = bytes();
  const winter = read();
  expect(winter).toMatchObject({ phase: 'hub', worldId: world, league: { season: 2028, round: 1, winterRngVersion: 1 } });
  const ids = rosterIds(winter.league);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.filter(id => id.startsWith(`${scope}-reserve-`)).length).toBeGreaterThan(0);
  for (const selection of [first, next]) expect(ids.filter(id => id === `mlb-rookie-${selection.id}`)).toHaveLength(1);
  expect(winter.league.roundArchive[0]).toEqual(priorArchive![0]);
  expect(winter.league.roundArchive[1].postseason).toEqual({ champion: signed.postseason.champion, series: signed.postseason.series });
  expect(winter.league.roundArchive[1].roundRuns.rounds).toHaveLength(1);
  expect(winter.league.roundArchive[1].roundRuns).toEqual(signed.league.roundRuns);
  const [winterEdition] = readMlbDraftArchive(winter.league);
  expect(winterEdition).toMatchObject({ draftYear: 2028 });
  expect(winterEdition.signings).toHaveLength(12);
  expect(winterEdition.signings.slice(0, 6)).toEqual(firstEdition.signings);
  expect(winterEdition.signings[6]).toMatchObject({ team, prospectId: next.id, rightRound: 2 });
  expectDraftRights(signed.league, winterEdition.signings.slice(6));
  expect(winterEdition.signings.slice(6).map(pick => [pick.playerId, pick.name, pick.position])).toEqual(
    (signed.draftClass as MlbProspect[]).slice(0, 6).map(prospect => [`mlb-rookie-${prospect.id}`, prospect.name, prospect.pos]),
  );
  expect(ambient).not.toHaveBeenCalled();

  reopen(recap);
  ambient.mockReturnValue(.87).mockClear();
  retryExact(recap, opened, openDraft, () => expect(screen.queryByText(first.name, { exact: true })).toBeNull());
  retryExact(opened, checkpoint, () => fireEvent.click(pick(first)), () => expect(pick(first)).toBeVisible());
  reopen(checkpoint);
  retryExact(checkpoint, rolled, () => fireEvent.click(pick(next)), () => expect(pick(next)).toBeVisible());
  expect(ambient).not.toHaveBeenCalled();
  reopen(rolled);
  expect(screen.getByText('Play', { exact: true })).toBeVisible();
  expect(bytes() === rolled).toBe(true);
  const history = openHistory();
  expect(history.getByText('Partial record. 12 recorded signings.')).toBeVisible();
  const rows = within(history.getByRole('list', { name: '2028 draft signings' })).getAllByRole('listitem');
  expect(rows[0]).toHaveTextContent(first.name);
  expect(rows[0]).toHaveTextContent('Boston Red Sox · Round 1 right');
  expect(rows[6]).toHaveTextContent(next.name);
  expect(rows[6]).toHaveTextContent('Boston Red Sox · Round 2 right');
  expect(rows.some(row => /#\d/.test(row.textContent ?? ''))).toBe(false);

  const replacement = JSON.parse(checkpoint);
  replacement.draftClass = [];
  const missing = JSON.stringify(replacement);
  const rebuild = () => fireEvent.click(screen.getByRole('button', { name: 'Replace remaining draft board' }));
  reopen(missing);
  rebuild();
  const rebuilt = bytes();
  expect(read().draftClass[0].id).toMatch(/class-replacement-1-1-/);
  expect(rosterIds(read().league)).toContain(`mlb-rookie-${first.id}`);
  reopen(missing);
  ambient.mockReturnValue(.34).mockClear();
  retryExact(missing, rebuilt, rebuild, () => expect(screen.getByRole('button', { name: 'Replace remaining draft board' })).toBeVisible());
  expect(ambient).not.toHaveBeenCalled();
  expect(read().league.draftArchive).toEqual([firstEdition]);
});

it('finishes an unowned draft exactly and preserves ambient behavior in older R-shaped saves', () => {
  const { recap, ambient } = fixture();
  const noRights = JSON.parse(recap);
  delete noRights.gm;
  noRights.league.teams[team].picks = [];
  const finish = () => fireEvent.click(screen.getByRole('button', { name: 'Finish draft and run offseason' }));
  reopen(JSON.stringify(noRights));
  ambient.mockReturnValue(.62).mockClear();
  openDraft();
  const opened = bytes();
  finish();
  const completed = bytes();
  expect(read()).toMatchObject({ phase: 'hub', league: { season: 2028, winterRngVersion: 1 } });
  expect(read().league.teams.BOS.players.some((player: { id: string }) => player.id.startsWith('mlb-rookie-'))).toBe(false);
  expect(rosterIds(read().league).some(id => id.startsWith(`mlb-rookie-${scope}`))).toBe(true);
  const [rivals] = readMlbDraftArchive(read().league);
  expect(rivals.signings).toHaveLength(10);
  expect(rivals.signings.every(signing => signing.team !== team)).toBe(true);
  expectDraftRights(JSON.parse(opened).league, rivals.signings);
  expect(ambient).not.toHaveBeenCalled();
  reopen(opened);
  ambient.mockReturnValue(.12).mockClear();
  retryExact(opened, completed, finish, () => expect(screen.getByRole('button', { name: 'Finish draft and run offseason' })).toBeVisible());
  expect(ambient).not.toHaveBeenCalled();

  delete noRights.league.winterRngVersion;
  reopen(JSON.stringify(noRights));
  ambient.mockImplementation(keyedRng('MLB R comparison winter')).mockClear();
  openDraft();
  expect(read().draftClass[0].id).not.toContain('mlb-winter-v1');
  finish();
  expect(read().league.winterRngVersion).toBeUndefined();
  expect(read().league.postseasonRngVersion).toBe(1);
  expect(read().league).not.toHaveProperty('draftArchive');
  expect(ambient.mock.calls.length).toBeGreaterThan(100);
});

it('records only new signings in an older partial draft and leaves earlier unrecorded winters absent', () => {
  const { recap } = fixture();
  reopen(recap);
  openDraft();
  fireEvent.click(pick(read().draftClass[0]));
  const checkpoint = read();
  const oldPicks = new Set(readMlbDraftArchive(checkpoint.league)[0].signings.map(signing => signing.playerId));
  delete checkpoint.league.draftArchive;
  const partial = JSON.stringify(checkpoint);
  reopen(partial);
  const prospect = checkpoint.draftClass[0] as MlbProspect;
  fireEvent.click(pick(prospect));
  const finished = read();
  const [edition] = readMlbDraftArchive(finished.league);
  expect(edition.signings).toHaveLength(6);
  expect(edition.signings[0]).toMatchObject({ team, prospectId: prospect.id, rightRound: 2 });
  expect(edition.signings.some(signing => oldPicks.has(signing.playerId))).toBe(false);
  expect(finished.league.teams.BOS.players.some((player: { id: string }) => oldPicks.has(player.id))).toBe(true);
  reopen(bytes());
  expect(openHistory().getByText('Partial record. 6 recorded signings.')).toBeVisible();
  delete finished.league.draftArchive;
  const older = JSON.stringify(finished);
  reopen(older);
  expect(openHistory().getByText('No draft signings have been recorded for this franchise.')).toBeVisible();
  expect(bytes() === older).toBe(true);
});

it('keeps an accepted older peer signing when a pending final pick tries to retry', () => {
  const { recap } = fixture();
  reopen(recap);
  openDraft();
  fireEvent.click(pick(read().draftClass[0]));
  const before = bytes();
  const [candidate, other] = read().draftClass as MlbProspect[];
  fireEvent.click(pick(other));
  const olderPeer = read();
  const [peerEdition] = readMlbDraftArchive(olderPeer.league);
  expect(peerEdition.signings[6].prospectId).toBe(other.id);
  delete olderPeer.league.draftArchive;
  const peer = JSON.stringify(olderPeer);
  reopen(before);

  const set = Storage.prototype.setItem;
  const attempts: string[] = [];
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) { attempts.push(value); return; }
    set.call(this, name, value);
  });
  fireEvent.click(pick(candidate));
  expect(screen.getByRole('alert')).toHaveTextContent('Franchise progress is not saved');
  expect(bytes() === before && attempts.length === 1).toBe(true);
  const [proposed] = JSON.parse(attempts[0]).league.draftArchive as MlbDraftEdition[];
  expect(proposed.signings[6].prospectId).toBe(candidate.id);
  set.call(localStorage, key, peer);
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  expect(screen.getByRole('alertdialog')).toHaveTextContent('changed in another tab');
  expect(bytes() === peer && attempts.length === 1).toBe(true);
  expect(hasPendingSaves()).toBe(false);
});

it.each([{ version: 2, worldId: world }, { version: 1, worldId: undefined }])(
  'holds exact franchise bytes for unsupported winter stream metadata ($version)', ({ version, worldId }) => {
    const league = initMlbLeague(keyedRng('MLB unsupported winter'));
    const raw = JSON.stringify({ league: { ...league, winterRngVersion: version }, myTeam: team, worldId, phase: 'hub' });
    reopen(raw);
    expect(screen.getByRole('alert')).toHaveTextContent('This save uses an unsupported winter format. It is still stored.');
    expect(screen.queryByText('Play', { exact: true })).toBeNull();
    expect(bytes()).toBe(raw);
  },
);
