import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import MlbFrontOfficeBoard from './MlbFrontOfficeBoard';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { archiveMlbFoRounds } from '@/lib/mlbFoRoundArchive';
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
  const cls = read().draftClass as MlbProspect[];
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
  expect(ambient.mock.calls.length).toBeGreaterThan(100);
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
