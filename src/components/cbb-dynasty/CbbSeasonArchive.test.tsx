import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CbbDynastyBoard from '@/components/cbb-dynasty/CbbDynastyBoard';
import { CBB_ROUNDS, CBB_SCHOOL_MAP, initCbb, poyRace, runMarch, simCbbRound, type CbbState, type MarchResult } from '@/lib/cbbDynasty';
import { readCbbSeasonArchive, retainCbbSeason } from '@/lib/cbbSeasonArchive';
import type { CollegeSeatState } from '@/lib/collegeSeatBind';
import { keyedRng } from '@/lib/keyedRng';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

type Save = { st: CbbState & CollegeSeatState; phase: string; march?: { result: MarchResult } | null };
const key = 'cbb-dynasty-save-v1';
const raw = () => localStorage.getItem(key)!;
const save = (): Save => JSON.parse(raw());
const store = (held: Save) => localStorage.setItem(key, JSON.stringify(held));
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const times = (from: ParentNode) => Array.from(from.querySelectorAll('time'), node => node.getAttribute('datetime'));

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

function playRegular(to: number, from = 1) {
  for (let round = from; round <= to; round++) click('Play Round ' + round);
}

function openArchive(year = 2026) {
  fireEvent.click(screen.getByText('Past seasons', { exact: true }));
  fireEvent.click(screen.getByText('Duke · ' + year, { exact: true }));
  return screen.getByRole('list', { name: 'Duke ' + year + ' schedule results' });
}

it('plays through Jan 14 with the exact six-round result and holds a silent write refusal', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('cbb-window-open'));
  const opening = render(<CbbDynastyBoard />);
  click(/^Duke Prestige/);
  const before = raw();
  expect(save().st.mySlate).toEqual([]);
  click('Schedule');
  const upcoming = screen.getByRole('list', { name: 'Upcoming round windows' });
  expect(within(upcoming).getAllByRole('listitem')).toHaveLength(CBB_ROUNDS);
  expect(times(upcoming)).toEqual([
    '2026-11-02', '2026-11-05', '2026-11-16', '2026-11-19', '2026-11-30', '2026-12-03',
    '2026-12-14', '2026-12-17', '2026-12-28', '2026-12-31', '2027-01-11', '2027-01-14',
    '2027-01-25', '2027-01-28', '2027-02-08', '2027-02-11', '2027-02-22', '2027-02-25',
    '2027-03-01', '2027-03-06',
  ]);
  expect(upcoming).not.toHaveTextContent(/vs| at /);
  expect(raw()).toBe(before);
  opening.unmount();

  const manual = render(<CbbDynastyBoard />);
  click('Play');
  const games = keyedRng('cbb-window-games');
  let manualDraws = 0;
  random.mockImplementation(() => { manualDraws += 1; return games(); });
  playRegular(6);
  const expected = raw();
  expect(save().st.round).toBe(7);
  expect(save().st.mySlate).toHaveLength(12);
  expect(save().st.ratingHistory?.map(review => review.round)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(manualDraws).toBeGreaterThan(0);
  manual.unmount();

  localStorage.setItem(key, before);
  const batch = render(<CbbDynastyBoard />);
  click('Play');
  const dates = screen.getByRole('combobox', { name: 'Last round to play' });
  expect(within(dates).queryByRole('option', { name: /Round 10/ })).toBeNull();
  fireEvent.change(dates, { target: { value: '6' } });
  expect(dates).toHaveDisplayValue('Thu 14 Jan · Round 6');
  expect(raw()).toBe(before);
  const rerun = keyedRng('cbb-window-games');
  let batchDraws = 0;
  random.mockImplementation(() => { batchDraws += 1; return rerun(); });
  const write = Storage.prototype.setItem;
  const attempts: string[] = [];
  let blocked = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) {
      attempts.push(value);
      if (blocked) return;
    }
    write.call(this, name, value);
  });
  click('Play through date');
  expect(attempts).toEqual([expected]);
  expect(raw()).toBe(before);
  expect(screen.getByRole('alert')).toHaveTextContent('Your dynasty could not be saved');
  expect(screen.queryByText('Around the country')).toBeNull();
  expect(screen.queryByRole('region', { name: /Round [1-6] results/ })).toBeNull();
  expect(times(batch.container)).toEqual([]);
  expect(batchDraws).toBe(manualDraws);
  blocked = false;
  click('Retry save');
  expect(attempts).toEqual([expected, expected]);
  expect(raw()).toBe(expected);
  expect(batchDraws).toBe(manualDraws);
  expect(screen.getByRole('button', { name: 'Play Round 7' })).toBeVisible();
  expect(times(batch.container)).toEqual(['2027-01-25', '2027-01-28']);
  batch.unmount();
  const reloaded = render(<CbbDynastyBoard />);
  click('Play');
  expect(times(reloaded.container)).toEqual(['2027-01-25', '2027-01-28']);
  expect(screen.getByRole('button', { name: 'Play Round 7' })).toBeVisible();
  expect(raw()).toBe(expected);
  expect(attempts).toHaveLength(2);
}, 20_000);

it('retains twenty games and the complete March results under the original school through recruiting and rollover', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cbb-archive-real-board'));
  const first = render(<CbbDynastyBoard />);
  click(/^Duke Prestige/);
  click('Play');
  playRegular(9);
  expect(screen.queryByRole('button', { name: 'Play through date' })).toBeNull();
  click('Final round + March');
  const accepted = save();
  expect(accepted.phase).toBe('recap');
  expect(screen.getByText(/National Player of the Year:/)).toBeInTheDocument();
  const [archive] = readCbbSeasonArchive(accepted.st);
  expect(archive).toEqual({
    version: 1, season: 2026, school: 'DUKE', regular: accepted.st.mySlate,
    confFinals: accepted.march!.result.confFinals, bracket: accepted.march!.result.bracket,
    champion: accepted.march!.result.champion, calendar: { version: 1, opening: '2026-11-02' },
  });
  expect(archive.regular).toHaveLength(20);
  expect(archive.confFinals).toHaveLength(6);
  expect(archive.bracket).toHaveLength(31);
  const closed = raw();
  first.unmount();
  const recap = render(<CbbDynastyBoard />);
  expect(screen.getByText(/National Player of the Year:/)).toBeInTheDocument();
  expect(raw()).toBe(closed);
  click('Hit the recruiting trail');
  expect(save().st.completedSeasons).toEqual([archive]);
  click('Close the class, run it back');
  expect(save().st).toMatchObject({ season: 2027, round: 1, mySlate: [], completedSeasons: [archive],
    calendar: { version: 1, opening: '2027-11-01' } });
  const next = raw();
  recap.unmount();
  const rolled = render(<CbbDynastyBoard />);
  click('Schedule');
  expect(times(screen.getByRole('list', { name: 'Upcoming round windows' })).slice(0, 2)).toEqual(['2027-11-01', '2027-11-04']);
  const regular = openArchive();
  const items = within(regular).getAllByRole('listitem');
  expect(items).toHaveLength(20);
  const finalRegular = archive.regular.at(-1)!;
  expect(items.at(-1)).toHaveTextContent(`Round 10 · ${finalRegular.home ? 'vs' : 'at'} ${CBB_SCHOOL_MAP.get(finalRegular.opp)?.name} · ${finalRegular.won ? 'W' : 'L'} ${finalRegular.us}-${finalRegular.them}`);
  expect(times(items[0])).toEqual(['2026-11-02', '2026-11-05']);
  expect(times(items.at(-1)!)).toEqual(['2027-03-01', '2027-03-06']);
  const postseason = screen.getByRole('list', { name: '2026 postseason results' });
  expect(within(postseason).getAllByRole('listitem')).toHaveLength(37);
  expect(within(postseason).getByText(/National Championship/)).toHaveTextContent(CBB_SCHOOL_MAP.get(archive.champion)!.name + ' won');
  expect(times(postseason)).toEqual([]);
  expect(raw()).toBe(next);

  // A damaged archived clock cannot erase accepted scores or acquire a replacement date.
  const postResults = within(postseason).getAllByRole('listitem').map(item => item.textContent);
  rolled.unmount();
  for (const invalid of [undefined, { version: 1 as const, opening: '2026-11-03' }]) {
    const undatedSave = save();
    undatedSave.st.completedSeasons![0].calendar = invalid;
    store(undatedSave);
    const undatedBytes = raw();
    const reopened = render(<CbbDynastyBoard />);
    click('Schedule');
    const undated = openArchive();
    expect(times(undated)).toEqual([]);
    expect(within(undated).getAllByRole('listitem')).toHaveLength(20);
    expect(within(undated).getAllByText(/Round 10.*\d+-\d+/)).toHaveLength(2);
    const reopenedPostseason = screen.getByRole('list', { name: '2026 postseason results' });
    expect(within(reopenedPostseason).getAllByRole('listitem').map(item => item.textContent)).toEqual(postResults);
    expect(raw()).toBe(undatedBytes);
    reopened.unmount();
  }

  // Replaying an already accepted receipt cannot duplicate it, and an ungraded year
  // it chose to sit out or an old school's scores cannot acquire a coached receipt.
  retainCbbSeason(accepted.st, accepted.march!.result);
  expect(accepted.st.completedSeasons).toHaveLength(1);
  const unsettled: Save = JSON.parse(closed);
  delete unsettled.st.completedSeasons;
  const stint = unsettled.st.seat!.career.stints.at(-1)!;
  expect(stint.grades).toHaveLength(1);
  stint.grades = [];
  retainCbbSeason(unsettled.st, unsettled.march!.result);
  expect(unsettled.st.completedSeasons).toBeUndefined();
  stint.grades = accepted.st.seat!.career.stints.at(-1)!.grades;
  stint.team = 'UNC';
  retainCbbSeason(unsettled.st, unsettled.march!.result);
  expect(unsettled.st.completedSeasons).toBeUndefined();
}, 25_000);

it('keeps older and damaged active calendars undated while normal games remain playable', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cbb-archive-legacy'));
  const start = render(<CbbDynastyBoard />);
  click(/^Duke Prestige/);
  click('Play');
  playRegular(1);
  const admitted = raw();
  start.unmount();
  for (const invalid of [undefined, { version: 1 as const, opening: '2026-11-03' }]) {
    const held: Save = JSON.parse(admitted);
    held.st.calendar = invalid;
    store(held);
    const before = raw();
    const reopened = render(<CbbDynastyBoard />);
    click('Schedule');
    expect(times(reopened.container)).toEqual([]);
    expect(screen.queryByRole('list', { name: 'Upcoming round windows' })).toBeNull();
    click('Play');
    expect(times(reopened.container)).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Play through date' })).toBeNull();
    expect(raw()).toBe(before);
    click('Play Round 2');
    expect(save().st.mySlate?.slice(0, 2)).toEqual(held.st.mySlate);
    expect(save().st.mySlate).toHaveLength(4);
    expect(save().st.calendar).toEqual(invalid);
    reopened.unmount();
  }
});

it('keeps the actual postseason from a pre-schedule season without inventing games or dates', () => {
  const rng = keyedRng('older-cbb-closed');
  const st = initCbb('DUKE', rng);
  for (let round = 1; round <= CBB_ROUNDS; round++) {
    st.round = round;
    simCbbRound(st, rng);
  }
  const result = runMarch(st, rng);
  const poy = poyRace(st, rng);
  st.titles.push({ season: st.season, team: result.champion });
  st.poyWinners.push(poy[0].name);
  st.seasonsPlayed += 1;
  if (result.champion === st.myTeam) st.myTitles += 1;
  expect(st.depth).toBeUndefined();
  expect(st.mySlate).toBeUndefined();
  expect(result.confFinals.length + result.bracket.length).toBe(37);

  const lostRegularLog = { ...st, depth: 1 };
  retainCbbSeason(lostRegularLog, result);
  expect(lostRegularLog.completedSeasons).toBeUndefined();

  const bytes = JSON.stringify({ st, phase: 'recap', recruits: null, portal: null, march: { result, poy } });
  localStorage.setItem(key, bytes);
  vi.spyOn(Math, 'random').mockImplementation(rng);
  const recap = render(<CbbDynastyBoard />);
  expect(screen.getByText(/National Player of the Year:/)).toBeInTheDocument();
  expect(raw()).toBe(bytes);
  click('Hit the recruiting trail');
  const [archive] = readCbbSeasonArchive(save().st);
  expect(archive).toEqual({ version: 1, season: 2026, school: 'DUKE', regular: [], postseasonOnly: true,
    champion: result.champion, confFinals: result.confFinals, bracket: result.bracket });
  click('Close the class, run it back');
  expect(save().st).toMatchObject({ season: 2027, depth: 1, mySlate: [], completedSeasons: [archive] });
  const next = raw();
  recap.unmount();

  const reopened = render(<CbbDynastyBoard />);
  click('Schedule');
  fireEvent.click(screen.getByText('Past seasons', { exact: true }));
  fireEvent.click(screen.getByText('Duke · 2026', { exact: true }));
  expect(screen.getByText('This season saved only the postseason scores.')).toBeVisible();
  expect(screen.queryByRole('list', { name: 'Duke 2026 schedule results' })).toBeNull();
  const bracket = screen.getByRole('list', { name: '2026 postseason results' });
  expect(within(bracket).getAllByRole('listitem')).toHaveLength(37);
  expect(within(bracket).getByText(/National Championship/)).toHaveTextContent(CBB_SCHOOL_MAP.get(result.champion)!.name + ' won');
  expect(times(reopened.container)).toEqual([]);
  expect(raw()).toBe(next);

  const invalid = save().st;
  delete invalid.completedSeasons![0].postseasonOnly;
  expect(readCbbSeasonArchive(invalid)).toEqual([]);
  expect(raw()).toBe(next);
}, 20_000);
