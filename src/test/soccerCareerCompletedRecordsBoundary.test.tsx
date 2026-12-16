import fs from 'node:fs';
import path from 'node:path';
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import '@/components/SaveMovedNotice';

// Only shell and transport seams are replaced. Page, engine, codec and fence remain real.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn(), loading: false }) }));
vi.mock('@/lib/completions', async original => ({ ...(await original<Record<string, unknown>>()),
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(), getCurrentPlayerName: () => 'Records Fixture' }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn(), message: vi.fn(), dismiss: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => {
  const chain = (): unknown => new Proxy(() => undefined, {
    get(_target, prop) {
      if (prop === 'then') return (ok: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null, count: 0 }).then(ok);
      if (typeof prop === 'symbol') return undefined;
      return () => chain();
    }, apply() { return chain(); },
  });
  return { supabase: { from: () => chain(), rpc: () => chain(), functions: { invoke: async () => ({ data: null, error: null }) } },
    SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key' };
});
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/game/PostGameStats', () => ({ default: () => null }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/auth/AuthModal', () => ({ AuthModal: () => null }));
vi.mock('@/components/soccer-career/AppearanceBuilder', () => ({ default: () => null }));
vi.mock('@/components/soccer-career/PlayerAvatar', () => ({ default: () => null }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: any) => <select value={value} onChange={event => onValueChange(event.target.value)}>{children}</select>,
  SelectContent: ({ children }: any) => <>{children}</>, SelectItem: ({ value }: any) => <option value={value}>{value}</option>,
  SelectGroup: ({ children }: any) => <>{children}</>, SelectLabel: () => null, SelectTrigger: () => null, SelectValue: () => null,
}));

import * as E from '@/lib/soccerCareerEngine';
import { backupKeysOf, offeredBackup } from '@/lib/brokenSaveRecovery';
import { SOCCER_CAREER_SAVE } from '@/data/continueSaves';
import { soccerCareerSaveLockName } from '@/lib/careerSaveLock';
import { readCompletedRecords, SC_CAREER_RECORDS_LOCK } from '@/lib/soccerCareerCompletedRecords';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave, SOCCER_CAREER_SAVE_VERSION } from '@/lib/soccerCareerSave';
import SoccerCareer from '@/pages/SoccerCareer';

const KEY = 'soccerCareerSave', RECORDS = 'soccerCareerRecords:v1', OTHER = 'records-boundary-unrelated';
const EMPTY_BOOK = '{"version":1,"nextSequence":1,"records":[]}';
const club: E.ClubData = { id: 'boundary-fiction', name: 'Boundary Fixture FC', country: 'England',
  tier: 1, color: '#123456', league: 'Boundary Fixture League' };
let mainFault: 'none' | 'ignore' | 'alter' | 'throw' = 'none', recordsRefuse = false, removalIgnored = false;
let copyRefused = false;
let attempts: string[] = [], writes = 0, mainFaults = 0, recordAttempts = 0, recordRefusals = 0, removeAttempts = 0;
let nativeSet: typeof Storage.prototype.setItem;

function completed(): E.CareerState {
  const start = E.initCareer('Boundary Keeper', 'England', 'CM', '2020-24',
    { pace: 75, shooting: 75, passing: 75, dribbling: 75, defending: 75, physical: 75, reflexes: 75 },
    75, 2020, [club], null, 90);
  const season: E.SeasonRecord = { year: 2028, age: 24, club: club.name, clubCountry: club.country, clubTier: 1,
    apps: 32, goals: 17, assists: 8, cleanSheets: 4, yellowCards: 2, redCards: 0, rating: 7.9, ovr: 75,
    leagueTitle: true, domesticCup: false, championsLeague: false, worldCup: false,
    ballonDor: false, ballonDorRank: null, type: 'playing',
    intApps: 4, intGoals: 2, intAssists: 1, intRating: 7.5, tournament: null, tournamentResult: null };
  const playing = { ...start, age: 24, currentClub: club.name, currentClubCountry: club.country,
    currentClubTier: 1, currentClubColor: club.color, currentLeague: club.league,
    phase: 'playing' as const, retired: false, seasons: [...start.seasons, season],
    intStats: { ...start.intStats, caps: 4, goals: 2, assists: 1 } };
  let state = E.choosePostRetirement(E.manualRetire(playing), 'retire', [club]);
  // Stabilize this declared fixture through the same real codec/repair path used on mount.
  for (let i = 0; i < 2; i++) state = E.repairCareer(parseSoccerCareerSave(serializeSoccerCareerSave(state)) as E.CareerState);
  return state;
}
function resetCounters() { attempts = []; writes = 0; mainFaults = 0; recordAttempts = 0; recordRefusals = 0; removeAttempts = 0; }
function mount(raw: string, mode: typeof mainFault = 'none', refuseRecords = false) {
  expect(isSoccerCareerSave(parseSoccerCareerSave(raw)), 'SC_RECORD_BOUNDARY_REAL_SOURCE').toBe(true);
  mainFault = 'none'; recordsRefuse = false; removalIgnored = false; copyRefused = false;
  nativeSet.call(localStorage, KEY, raw); nativeSet.call(localStorage, RECORDS, EMPTY_BOOK);
  resetCounters(); mainFault = mode; recordsRefuse = refuseRecords;
  return render(<HelmetProvider><MemoryRouter initialEntries={['/soccer-career']}><SoccerCareer /></MemoryRouter></HelmetProvider>);
}
async function attempted() {
  await waitFor(() => expect(attempts.length, 'SC_RECORD_BOUNDARY_REAL_WRITE_ATTEMPT').toBeGreaterThan(0));
}
function ordinaryConfirm(view: ReturnType<typeof render>) {
  fireEvent.click(view.getAllByRole('button', { name: /New Career$/ })[0]);
  const dialog = within(document.body).getByRole('dialog', { name: 'Start a new career?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Keep Copy & Start Over' }));
  return dialog;
}
const discardButton = (dialog: HTMLElement) => within(dialog).queryByRole('button', { name: 'Start over without the summary' });
const stillCareer = (view: ReturnType<typeof render>) => view.queryAllByRole('button', { name: /New Career$/ }).length > 0;
function raw(name: string, observations: unknown) {
  const value = { case: name, fixture: 'Real Page/engine/codec/fence; explicit fictional completed career and declared Storage faults, not natural gameplay', observations };
  const dir = process.env.SC_CAREER_RECORDS_BOUNDARY_RAW;
  if (dir) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' }); }
  console.info('SC_CAREER_RECORDS_BOUNDARY_RAW ' + JSON.stringify(value));
}
function otherHeld() { expect(localStorage.getItem(OTHER), 'SC_RECORD_BOUNDARY_UNRELATED_KEY').toBe('untouched'); }

function holdCareerLocks() {
  const descriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');
  const held = new Set<string>();
  const requests: { name: string; grant: () => void }[] = [];
  const admitted: string[] = [];
  const grant = (name?: string): boolean => {
    const index = requests.findIndex(request => !held.has(request.name) && (!name || request.name === name));
    if (index < 0) return false;
    const [request] = requests.splice(index, 1);
    request.grant();
    return true;
  };
  Object.defineProperty(navigator, 'locks', { configurable: true, value: {
    request(name: string, _options: unknown, callback: () => unknown) {
      return new Promise((resolve, reject) => requests.push({ name, grant: () => {
        admitted.push(name);
        held.add(name);
        Promise.resolve(callback()).then(resolve, reject).finally(() => { held.delete(name); });
      } }));
    },
  } });
  const drain = async () => {
    for (let pass = 0; pass < 8; pass++) await act(async () => { while (grant()) { /* grant each free lock */ } });
    expect(requests).toHaveLength(0);
    expect(held.size).toBe(0);
  };
  const restore = () => {
    if (descriptor) Object.defineProperty(navigator, 'locks', descriptor);
    else Reflect.deleteProperty(navigator, 'locks');
  };
  return { admitted, grant, held, drain, restore };
}

beforeEach(() => {
  localStorage.clear(); localStorage.setItem(OTHER, 'untouched'); vi.clearAllMocks(); resetCounters();
  mainFault = 'none'; recordsRefuse = false; removalIgnored = false;
  window.history.replaceState({}, '', '/soccer-career');
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 10, 3, 12));
  vi.spyOn(Math, 'random').mockReturnValue(0.52);
  vi.stubGlobal('requestAnimationFrame', () => 1); vi.stubGlobal('cancelAnimationFrame', () => undefined);
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  nativeSet = Storage.prototype.setItem;
  const nativeRemove = Storage.prototype.removeItem;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
    if (key === KEY) {
      attempts.push(value);
      if (mainFault !== 'none') {
        mainFaults++;
        if (mainFault === 'ignore') return;
        if (mainFault === 'alter') { nativeSet.call(this, key, value + ' '); return; }
        throw new DOMException('Controlled source-save refusal', 'QuotaExceededError');
      }
    }
    if (key === RECORDS) {
      recordAttempts++;
      if (recordsRefuse) { recordRefusals++; throw new DOMException('Controlled records refusal', 'QuotaExceededError'); }
    }
    if (copyRefused && key.startsWith(KEY + '.broken-')) throw new DOMException('Controlled backup refusal', 'QuotaExceededError');
    nativeSet.call(this, key, value);
    if (key === KEY) writes++;
  });
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, key: string) {
    if (key === KEY) { removeAttempts++; if (removalIgnored) return; }
    nativeRemove.call(this, key);
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); window.history.replaceState({}, '', '/'); });

describe('Soccer Career completed record storage boundaries', () => {
  it('retains both records when different retired slots request admission together', async () => {
    const sibling = 'soccerCareerSave-slot-2';
    const firstRaw = serializeSoccerCareerSave(completed(), SOCCER_CAREER_SAVE_VERSION);
    const secondRaw = serializeSoccerCareerSave({ ...completed(), playerName: 'Second Boundary Keeper' }, SOCCER_CAREER_SAVE_VERSION);
    nativeSet.call(localStorage, KEY, firstRaw);
    nativeSet.call(localStorage, sibling, secondRaw);
    nativeSet.call(localStorage, RECORDS, EMPTY_BOOK);
    const locks = holdCareerLocks();
    const getItem = Storage.prototype.getItem;
    let firstRead = false;
    const reader = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key) {
      const raw = getItem.call(this, key);
      if (key === RECORDS && locks.held.has(soccerCareerSaveLockName(KEY)) && !firstRead) {
        firstRead = true;
        // A separately granted sibling can finish its read/write while this tab still has the old read.
        // With a shared archive lock the sibling has not been granted its slot lock yet.
        locks.grant(soccerCareerSaveLockName(sibling));
      }
      return raw;
    });
    try {
      const page = (saveKey: string, saved: string) => render(<HelmetProvider><MemoryRouter initialEntries={['/soccer-career']}>
        <SoccerCareer entry={{ saveKey, saved }} />
      </MemoryRouter></HelmetProvider>);
      const first = page(KEY, firstRaw), second = page(sibling, secondRaw);
      await locks.drain();
      expect(firstRead).toBe(true);
      expect(first.container.querySelector('[data-soccer-admitted]')).not.toBeNull();
      expect(second.container.querySelector('[data-soccer-admitted]')).not.toBeNull();
      expect(localStorage.getItem(KEY)).toBe(firstRaw);
      expect(localStorage.getItem(sibling)).toBe(secondRaw);
      const archive = readCompletedRecords(localStorage);
      expect(archive.status).toBe('known');
      if (archive.status !== 'known') throw new Error('Completed archive could not be read');
      expect(archive.records.map(record => record.profile[0]).sort()).toEqual(['Boundary Keeper', 'Second Boundary Keeper']);
      expect(archive.records.map(record => record.ackSequence).sort()).toEqual([1, 2]);
      expect(locks.admitted).toEqual([SC_CAREER_RECORDS_LOCK, soccerCareerSaveLockName(KEY),
        SC_CAREER_RECORDS_LOCK, soccerCareerSaveLockName(sibling)]);
      otherHeld();
    } finally {
      reader.mockRestore();
      locks.restore();
    }
  });

  it('takes the shared archive lock before the slot for a record retry and restart', async () => {
    const locks = holdCareerLocks();
    try {
      const source = serializeSoccerCareerSave(completed(), SOCCER_CAREER_SAVE_VERSION);
      const view = mount(source, 'none', true);
      await locks.drain();
      expect(recordRefusals).toBe(1);
      expect(localStorage.getItem(KEY)).toBe(source);
      expect(localStorage.getItem(RECORDS)).toBe(EMPTY_BOOK);
      recordsRefuse = false;
      fireEvent.click(view.getByRole('button', { name: 'Retry record' }));
      expect(localStorage.getItem(RECORDS)).toBe(EMPTY_BOOK);
      await locks.drain();
      const archived = localStorage.getItem(RECORDS);
      expect(readCompletedRecords(localStorage)).toMatchObject({ status: 'known', nextSequence: 2 });

      ordinaryConfirm(view);
      expect(localStorage.getItem(KEY)).toBe(source);
      await locks.drain();
      expect(localStorage.getItem(KEY)).toBeNull();
      const backup = offeredBackup(SOCCER_CAREER_SAVE, localStorage);
      expect(backup).not.toBeNull();
      expect(localStorage.getItem(backup!)).toBe(source);
      expect(localStorage.getItem(RECORDS)).toBe(archived);
      expect(locks.admitted).toEqual(Array.from({ length: 3 }, () => [SC_CAREER_RECORDS_LOCK, soccerCareerSaveLockName(KEY)]).flat());
      otherHeld();
    } finally { locks.restore(); }
  });

  it.each(['ignore', 'alter'] as const)('rejects a nonthrowing %s source write before archive or discard', async mode => {
    // Pretty valid JSON differs from the real canonical serializer, so ignored writes cannot accidentally match.
    const original = JSON.stringify(completed(), null, 2);
    const view = mount(original, mode);
    await attempted();
    const dialog = ordinaryConfirm(view);
    const observations = { mode, attempted: attempts.length, actualFaults: mainFaults, successfulWrites: writes,
      storedMatchesAttempt: localStorage.getItem(KEY) === attempts[attempts.length - 1],
      sourcePresent: localStorage.getItem(KEY) !== null, archiveAttempts: recordAttempts,
      bookHeld: localStorage.getItem(RECORDS) === EMPTY_BOOK, discardOffered: !!discardButton(dialog), careerStillVisible: stillCareer(view) };
    raw('source-' + mode, observations);
    expect(mainFaults, 'SC_RECORD_BOUNDARY_ACTUAL_NONTHROWING_FAULT').toBeGreaterThan(0); otherHeld();
    expect(observations, 'SC_RECORD_BOUNDARY_SOURCE_READBACK_' + mode.toUpperCase()).toMatchObject({
      successfulWrites: 0, storedMatchesAttempt: false, sourcePresent: true, archiveAttempts: 0,
      bookHeld: true, discardOffered: false, careerStillVisible: true });
  });

  it('refuses restart when an existing current acknowledgement no longer matches disk', async () => {
    const view = mount(serializeSoccerCareerSave(completed()));
    await attempted();
    expect(writes, 'SC_RECORD_BOUNDARY_INITIAL_ACK').toBeGreaterThan(0);
    const before = { main: attempts.length, archive: recordAttempts, book: localStorage.getItem(RECORDS) };
    const replacement = serializeSoccerCareerSave({ ...completed(), playerName: 'Other Saved Player' });
    nativeSet.call(localStorage, KEY, replacement);
    const dialog = ordinaryConfirm(view);
    const observations = { sourceHeld: localStorage.getItem(KEY) === replacement, careerStillVisible: stillCareer(view),
      extraMainAttempts: attempts.length - before.main, extraArchiveAttempts: recordAttempts - before.archive,
      bookHeld: localStorage.getItem(RECORDS) === before.book, discardOffered: !!discardButton(dialog) };
    raw('source-mismatch', observations); otherHeld();
    expect(observations, 'SC_RECORD_BOUNDARY_SOURCE_MISMATCH').toEqual({ sourceHeld: true, careerStillVisible: true,
      extraMainAttempts: 0, extraArchiveAttempts: 0, bookHeld: true, discardOffered: false });
  });

  it('keeps the current career mounted when removal returns without deleting its bytes', async () => {
    const view = mount(serializeSoccerCareerSave(completed()));
    await attempted();
    const before = localStorage.getItem(KEY);
    removalIgnored = true;
    ordinaryConfirm(view);
    const observations = { actualRemoveAttempts: removeAttempts, sourceHeld: localStorage.getItem(KEY) === before,
      careerStillVisible: stillCareer(view), creationVisible: view.queryByRole('heading', { name: 'Create Your Player' }) !== null };
    raw('ignored-removal', observations);
    expect(removeAttempts, 'SC_RECORD_BOUNDARY_REAL_REMOVE_FAULT').toBeGreaterThan(0); otherHeld();
    expect(observations, 'SC_RECORD_BOUNDARY_REMOVAL_READBACK').toMatchObject({ sourceHeld: true, careerStillVisible: true, creationVisible: false });
  });

  it('keeps the exact playable career in the recovery list when starting over', async () => {
    const view = mount(serializeSoccerCareerSave(completed()));
    await attempted();
    const before = localStorage.getItem(KEY);
    expect(before).not.toBeNull();
    ordinaryConfirm(view);
    expect(localStorage.getItem(KEY)).toBeNull();
    const backup = offeredBackup(SOCCER_CAREER_SAVE, localStorage);
    expect(backup).not.toBeNull();
    expect(localStorage.getItem(backup!)).toBe(before);
  });

  it('refuses to clear the career when the browser rejects its recovery copy', async () => {
    const view = mount(serializeSoccerCareerSave(completed()));
    await attempted();
    const before = localStorage.getItem(KEY);
    expect(before).not.toBeNull();
    const existing = backupKeysOf(SOCCER_CAREER_SAVE, localStorage);
    copyRefused = true;
    ordinaryConfirm(view);
    expect(localStorage.getItem(KEY)).toBe(before);
    expect(stillCareer(view)).toBe(true);
    expect(backupKeysOf(SOCCER_CAREER_SAVE, localStorage)).toEqual(existing);
    expect(removeAttempts).toBe(0);
  });

  it('allows explicit archive discard only after refusal with a valid current acknowledgement', async () => {
    const view = mount(serializeSoccerCareerSave(completed()), 'none', true);
    await attempted();
    const validDialog = ordinaryConfirm(view), validDiscard = discardButton(validDialog);
    if (validDiscard) fireEvent.click(validDiscard);
    const valid = { offered: !!validDiscard, actualArchiveRefusals: recordRefusals, successfulMainWrites: writes,
      sourceRemoved: localStorage.getItem(KEY) === null, bookHeld: localStorage.getItem(RECORDS) === EMPTY_BOOK };
    const original = attempts[attempts.length - 1];
    cleanup();
    const failedView = mount(original, 'throw', true);
    await attempted();
    const failedDialog = ordinaryConfirm(failedView), failedDiscard = discardButton(failedDialog);
    if (failedDiscard) fireEvent.click(failedDiscard);
    const failed = { actualMainRefusals: mainFaults, successfulMainWrites: writes,
      attemptedBytesAlreadyStored: attempts.every(value => value === original),
      sourceHeld: localStorage.getItem(KEY) === original, archiveAttempts: recordAttempts,
      discardOffered: !!failedDiscard, careerStillVisible: stillCareer(failedView) };
    raw('explicit-discard', { valid, failed }); otherHeld();
    expect(valid.actualArchiveRefusals, 'SC_RECORD_BOUNDARY_REAL_ARCHIVE_REFUSAL').toBeGreaterThan(0);
    expect(failed.actualMainRefusals, 'SC_RECORD_BOUNDARY_REAL_MAIN_REFUSAL').toBeGreaterThan(0);
    expect(failed.attemptedBytesAlreadyStored, 'SC_RECORD_BOUNDARY_IDENTICAL_BYTES_ARE_NOT_ACK').toBe(true);
    expect(valid, 'SC_RECORD_BOUNDARY_VALID_ACK_DISCARD').toMatchObject({ offered: true, sourceRemoved: true, bookHeld: true });
    expect(failed, 'SC_RECORD_BOUNDARY_FAILED_ACK_NO_DISCARD').toMatchObject({
      successfulMainWrites: 0, sourceHeld: true, archiveAttempts: 0, discardOffered: false, careerStillVisible: true });
  });
});
