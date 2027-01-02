import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import SoccerSeasonCentre from '@/components/soccer-career/SoccerSeasonCentre';
import { CupPlayback } from '@/components/soccer-career/CupPlayback';
import {
  bookmarkKey, changeCupBookmark, cupBookmark, cupReplayKey, matchesReplay, readCupBookmarks, savedCupBookmarks,
} from '@/components/soccer-career/cupBookmarks';
import { FALLBACK_CLUBS, type CareerState, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { recordCupMoments } from '@/lib/soccerCareerCupMoments';
import { savedCupSteps, type CupStep } from '@/lib/soccerCareerCupPlayback';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { cupSeason } from './fixtures/soccerSeasonCompetitions1173';

const slot = 'soccerCareerSave-slot-2';
const other = 'soccer';
const key = bookmarkKey(slot);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

function example() {
  const row: SeasonRecord = { ...structuredClone(cupSeason), leagueTitle: true, leagueFinish: 1, leagueSize: 20 };
  const cup = row.cupRun!;
  cup.moments = recordCupMoments(cup, row.year, row.club, 'cup-check', true)!;
  const career = {
    playerName: 'Test player', nationality: 'England', position: 'ST', seasons: [row], awards: [], events: [],
    overall: 85, age: row.age, currentClub: row.club, currentClubCountry: row.clubCountry,
    currentClubTier: row.clubTier, currentClubColor: '#ef4444', phase: 'season_summary',
    pendingSummary: row, pendingBallonDor: null, lastUCLResult: null,
    phone: { world: { year: row.year, leagues: {}, ucl: '' } },
  } as unknown as CareerState;
  const cupInfo = savedSeasonCompetitions(career, row).find(c => c.id === 'domestic')!;
  const steps = savedCupSteps(career, row, cupInfo, 3);
  const identity = cupReplayKey(slot, career, row, cupInfo, 3, steps);
  return { row, career, cupInfo, steps, identity };
}

function seasons(career: CareerState, resumeGame = slot) {
  return render(<MemoryRouter><SoccerSeasonCentre career={career} clubs={FALLBACK_CLUBS} row={null}
    resumeGame={resumeGame} mode="watch" onClose={() => {}} /></MemoryRouter>);
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const bookmark = 'Bookmark this moment';
const progress = () => within(screen.getByRole('region', { name: 'Cup replay' })).getByRole('progressbar');
const readStep = () => Number(progress().getAttribute('value')) - 1;

it('opens a saved final from Season replays, paused at its exact kick and with club stats untouched', () => {
  const { career, steps } = example();
  const before = JSON.stringify(career);
  localStorage.setItem(slot, before);
  const resume = 'seasonCentre:v1:' + slot;
  const league = JSON.stringify({ key: 'leave alone', year: 2027, md: 14, speed: 1, stable: true });
  localStorage.setItem(resume, league);
  const first = seasons(career);
  fireEvent.click(first.container.querySelector('[data-replay-row="0"]')!);
  fireEvent.click(first.container.querySelector('[data-centre-competition="domestic"]')!);
  fireEvent.click(first.container.querySelector('[data-centre-cup-open="3"]')!);
  click('Replay cup tie');
  click('Skip to end');
  click('Previous moment');
  const at = readStep();
  expect(steps[at].shootout).toBe(true);
  click(bookmark);
  expect(button(bookmark)).toHaveAttribute('aria-pressed', 'true');
  click('Previous moment');
  click(bookmark);
  click('Close cup replay');
  expect(screen.getAllByRole('button', { name: /Jump to/ })).toHaveLength(2);
  click(new RegExp('Jump to .*Moment ' + (at + 1) + '$'));
  expect(readStep()).toBe(at);
  first.unmount();
  expect(localStorage.getItem(key)).not.toContain(career.playerName);
  expect(localStorage.getItem(resume)).toBe(league);
  expect(localStorage.getItem(slot)).toBe(before);
  expect(JSON.stringify(career)).toBe(before);
  const second = seasons(JSON.parse(before));
  click('Saved cup moments (2) Last saved · 2027 · Arsenal vs Newcastle');
  click('Back to seasons');
  click('Saved cup moments (2) Last saved · 2027 · Arsenal vs Newcastle');
  click(new RegExp('Moment ' + (at + 1) + '$'));
  expect(readStep()).toBe(at);
  expect(screen.getByRole('heading', { name: steps[at].label })).toBeInTheDocument();
  expect(button('Play')).toBeEnabled();
  expect(button(bookmark)).toHaveAttribute('aria-pressed', 'true');
  click(bookmark);
  expect(button(bookmark)).toHaveAttribute('aria-pressed', 'false');
  click('Previous moment');
  click(bookmark);
  second.unmount();
  expect(localStorage.getItem(key)).toBeNull();
  expect(localStorage.getItem(slot)).toBe(before);
  expect(localStorage.getItem(resume)).toBe(league);
  seasons(career);
  expect(screen.queryByRole('button', { name: /Saved cup moments/ })).toBeNull();
});

it('keeps same-minute actions separate and cancels auto play when a moment is saved', () => {
  vi.useFakeTimers();
  const { career, row, cupInfo } = example();
  const steps: CupStep[] = [
    { label: 'Leg 1 · 44′ · Shot saved', score: [1, 1] },
    { label: 'Leg 2 · 44′ · Shot saved', score: [1, 1] },
    { label: 'Leg 2 · 44′ · Shot saved', score: [1, 1] },
    { label: 'Leg 2 · Full-time', score: [1, 1] },
  ];
  const identity = cupReplayKey(slot, career, row, cupInfo, 3, steps);
  render(<CupPlayback identity={identity} steps={steps} club={row.club} opponent="Away">{null}</CupPlayback>);
  click('Replay cup tie');
  for (let i = 0; i < 3; i++) {
    if (i) click('Next moment');
    click('Play');
    act(() => vi.advanceTimersByTime(3000));
    click(bookmark);
    act(() => vi.advanceTimersByTime(7000));
    expect(readStep()).toBe(i);
    expect(button('Play')).toBeEnabled();
  }
  expect(readCupBookmarks(slot).map(mark => mark.at)).toEqual([2, 1, 0]);
  click('Close cup replay');
  click(/Jump to .*Moment 2$/);
  expect(readStep()).toBe(1);
});

it('binds bookmarks to the slot, player, competition, match and entire recorded sequence', () => {
  const { identity, steps, career, row, cupInfo } = example();
  const next = cupReplayKey(other, career, row, cupInfo, 3, steps);
  const first = cupBookmark(identity, 1);
  changeCupBookmark(identity, 1, true);
  localStorage.setItem(bookmarkKey(other), localStorage.getItem(key)!);
  expect(savedCupBookmarks(other, career)).toEqual([]);
  changeCupBookmark(next, 1, true);
  expect(savedCupBookmarks(other, career)).toHaveLength(1);
  expect(savedCupBookmarks(slot, { ...career, playerName: 'Different player' })).toEqual([]);
  expect(savedCupBookmarks(slot, { ...career, seasons: [{ ...row, cupRun: undefined }] })).toEqual([]);
  const altered = [...steps.slice(0, -1), { ...steps.at(-1)!, label: 'Changed' }];
  const changed = cupReplayKey(slot, career, row, cupInfo, 3, altered);
  expect(matchesReplay(first, changed, steps.length)).toBe(false);
  for (const mark of [{ ...first, game: 1 }, { ...first, cup: 'club' as const }, { ...first, at: 3 },
    { ...first, at: steps.length }, { ...first, year: first.year - 1 }]) {
    expect(matchesReplay(mark, identity, steps.length)).toBe(false);
  }
  changeCupBookmark(next, 1, false);
  expect(savedCupBookmarks(other, career)).toEqual([]);
  expect(savedCupBookmarks(slot, career)).toHaveLength(1);
});

it('ignores broken bookmarks and never uses their text or attempts to rebuild a missing shot log', () => {
  const { career, identity } = example();
  const mark = cupBookmark(identity, 1);
  const invalid = [null, true, {}, 'bad', { ...mark, at: -1 }, { ...mark, cup: 'constructor' },
    { ...mark, at: 0.5 }, { ...mark, game: Number.MAX_SAFE_INTEGER }, { ...mark, id: 'not-valid' }];
  for (const bad of ['{', 'null', 'null'.repeat(20000), JSON.stringify(Array(257).fill(mark)), JSON.stringify(invalid)]) {
    localStorage.setItem(key, bad);
    expect(savedCupBookmarks(slot, career)).toEqual([]);
    expect(localStorage.getItem(key)).toBe(bad);
  }
  localStorage.setItem(key, JSON.stringify([mark, { ...mark, name: 'fake', text: 'invented' }, null]));
  expect(readCupBookmarks(slot)).toEqual([mark]);
  expect(savedCupBookmarks(slot, career)).toHaveLength(1);
  delete career.seasons[0].cupRun!.moments;
  expect(savedCupBookmarks(slot, career)).toEqual([]);
});

it.each(['getItem', 'setItem', 'removeItem'] as const)('does not claim to have saved or removed a blocked bookmark on %s', method => {
  const { identity, row, steps } = example();
  if (method === 'removeItem') changeCupBookmark(identity, 0, true);
  const before = localStorage.getItem(key);
  render(<CupPlayback identity={identity} steps={steps} club={row.club} opponent="Away">{null}</CupPlayback>);
  vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new Error('Disabled'); });
  click('Replay cup tie');
  click(bookmark);
  expect(screen.getByRole('alert')).toHaveTextContent('Can’t update bookmarks');
  expect(button(bookmark)).toHaveAttribute('aria-pressed', String(method === 'removeItem'));
  click('Next moment');
  expect(readStep()).toBe(1);
  vi.restoreAllMocks();
  expect(localStorage.getItem(key)).toBe(before);
});

it('merges a later action from another tab and updates a visible bookmark on storage changes', () => {
  const { identity, steps, row } = example();
  render(<CupPlayback identity={identity} steps={steps} club={row.club} opponent="Away">{null}</CupPlayback>);
  click('Replay cup tie');
  changeCupBookmark(identity, 1, true);
  click(bookmark);
  expect(readCupBookmarks(slot).map(m => m.at)).toEqual([0, 1]);
  changeCupBookmark(identity, 0, false);
  act(() => window.dispatchEvent(new StorageEvent('storage', { key })));
  expect(button(bookmark)).toHaveAttribute('aria-pressed', 'false');
  expect(readCupBookmarks(slot).map(m => m.at)).toEqual([1]);
});

it('never overwrites an unreadable list, silently refused write or full collection', () => {
  const { identity } = example();
  localStorage.setItem(key, '{');
  expect(changeCupBookmark(identity, 0, true)).toBe('blocked');
  expect(localStorage.getItem(key)).toBe('{');
  const full = JSON.stringify(Array.from({ length: 256 }, (_, at) => cupBookmark(identity, at)));
  localStorage.setItem(key, full);
  expect(changeCupBookmark(identity, 256, true)).toBe('full');
  expect(localStorage.getItem(key)).toBe(full);
  expect(changeCupBookmark(identity, 1, false)).toHaveLength(255);
  expect(changeCupBookmark(identity, 256, true)).toHaveLength(256);
  const previous = localStorage.getItem(key);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => undefined);
  expect(changeCupBookmark(identity, 3, false)).toBe('blocked');
  expect(localStorage.getItem(key)).toBe(previous);
});

it('opens the right match in an older season and ignores a bookmark orphaned by a changed career', () => {
  const { identity, career, row } = example();
  changeCupBookmark(identity, 1, true);
  const later = { ...row, year: row.year + 1, age: row.age + 1, cupRun: undefined, domesticCup: false };
  const longer = { ...career, seasons: [row, later] };
  const held = savedCupBookmarks(slot, longer);
  expect(held).toHaveLength(1);
  expect(held[0].row).toBe(row);
  expect(savedCupBookmarks(slot, { ...longer, seasons: [later] })).toEqual([]);
  expect(savedCupBookmarks(slot, { ...longer, seasons: [{ ...row, club: 'Other team' }, later] })).toEqual([]);
  const view = seasons(longer);
  click('Saved cup moments (1) Last saved · 2027 · Arsenal vs Newcastle');
  click(/2027.*Arsenal vs Newcastle.*Moment 2$/);
  expect(readStep()).toBe(1);
  click('Close cup replay');
  click(/All games/);
  fireEvent.click(view.container.querySelector('[data-centre-cup-open="3"]')!);
  expect(screen.queryByRole('region', { name: 'Cup replay' })).toBeNull();
  click('Replay cup tie');
  expect(readStep()).toBe(0);
});
