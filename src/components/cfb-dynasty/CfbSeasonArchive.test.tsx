import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CfbDynastyBoard from '@/components/cfb-dynasty/CfbDynastyBoard';
import { CFB_ROUNDS, type CfbPlayoffGame, type CfbState } from '@/lib/cfbDynasty';
import { keyedRng } from '@/lib/keyedRng';
import { backupKeysOf, routeSaveEntry } from '@/lib/brokenSaveRecovery';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: vi.fn() }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));

type Save = {
  st: CfbState;
  phase: string;
  postseason?: { ccgs: CfbPlayoffGame[]; bracket: CfbPlayoffGame[]; champion: string } | null;
};
const key = 'cfb-dynasty-save-v1';
const raw = () => localStorage.getItem(key)!;
const save = (): Save => JSON.parse(raw());
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

function playRegular() {
  click('Play');
  for (let week = 1; week < CFB_ROUNDS; week++) click('Play Week ' + week);
}

function startAlabama() {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cfb-season-receipt-real-board'));
  const view = render(<CfbDynastyBoard />);
  click(/^Alabama Prestige/);
  playRegular();
  return view;
}

function expect2026Archive() {
  fireEvent.click(screen.getByText('Past seasons', { exact: true }));
  fireEvent.click(screen.getByText('Alabama · 2026', { exact: true }));
  const schedule = within(screen.getByRole('list', { name: 'Alabama 2026 schedule results' }));
  const postseason = within(screen.getByRole('list', { name: '2026 postseason results' }));
  expect(schedule.getAllByRole('listitem')).toHaveLength(12);
  const first = schedule.getAllByRole('listitem')[0];
  expect(first).toHaveTextContent('Week 1 · vs USC · W 24-21');
  expect(first.querySelector('time')).toHaveAttribute('datetime', '2026-08-29');
  expect(postseason.getAllByRole('listitem')).toHaveLength(15);
  expect(postseason.getByText('National Championship · Texas 6, Ohio State 44 · Ohio State won')).toBeVisible();
}

it('writes one exact accepted archive, retains it through recruiting and season two, and adds the 24-team playoffs', () => {
  const view = startAlabama();
  const priorWeek = raw();
  const write = Storage.prototype.setItem;
  const drafts: string[] = [];
  let refuse = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) {
      drafts.push(value);
      if (refuse) throw new DOMException('Quota', 'QuotaExceededError');
    }
    write.call(this, name, value);
  });
  click('Final week + the Playoff');
  expect(raw()).toBe(priorWeek);
  expect(save().st.completedSeasons).toBeUndefined();
  expect(screen.getByRole('button', { name: 'Retry save' })).toBeVisible();
  expect(drafts).toHaveLength(1);
  refuse = false;
  click('Retry save');
  expect(drafts).toEqual([drafts[0], drafts[0]]);
  expect(raw()).toBe(drafts[0]);
  const accepted = save();
  expect(accepted.phase).toBe('recap');
  expect(screen.getByText('Title game: Ohio State beat Texas 44-6')).toBeInTheDocument();
  const archive = accepted.st.completedSeasons![0];
  expect(archive).toEqual({
    version: 1, season: 2026, school: 'ALA', regular: accepted.st.mySlate,
    ccgs: accepted.postseason!.ccgs, bracket: accepted.postseason!.bracket, champion: 'OSU',
    calendar: { version: 1, opening: '2026-08-29' },
  });

  click('Hit the recruiting trail');
  expect(save().postseason).toBeNull();
  expect(save().st.completedSeasons).toEqual([archive]);
  const recruiting = raw();
  expect2026Archive();
  expect(raw()).toBe(recruiting);
  click('Close the class, run it back');
  expect(save().st).toMatchObject({ season: 2027, round: 1, mySlate: [], completedSeasons: [archive],
    calendar: { version: 1, opening: '2027-08-28' } });
  const nextSeason = raw();
  view.unmount();
  render(<CfbDynastyBoard />);
  click('Schedule');
  expect2026Archive();
  expect(raw()).toBe(nextSeason);

  playRegular();
  click('Final week + the Playoff');
  const expanded = save();
  const history = expanded.st.completedSeasons!;
  expect(history).toHaveLength(2);
  expect(history[0]).toEqual(archive);
  expect(history[1]).toMatchObject({
    season: 2027, regular: expanded.st.mySlate, ccgs: expanded.postseason!.ccgs, bracket: expanded.postseason!.bracket,
  });
  expect(history[1].ccgs).toHaveLength(4);
  expect(history[1].bracket).toHaveLength(23);
}, 20_000);

it('books twelve simulated dates, holds them through Week 1 and keeps an earlier undated save exact', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cfb-season-receipt-real-board'));
  const view = render(<CfbDynastyBoard />);
  click(/^Alabama Prestige/);
  click('Schedule');
  expect(screen.getByText('Simulated dates')).toBeVisible();
  const dates = () => Array.from(view.container.querySelectorAll('time'), node => node.getAttribute('datetime'));
  const expected = [
    '2026-08-29', '2026-09-05', '2026-09-12', '2026-09-19', '2026-10-03', '2026-10-10',
    '2026-10-17', '2026-10-24', '2026-10-31', '2026-11-14', '2026-11-21', '2026-11-28',
  ];
  expect(dates()).toEqual(expected);
  const opening = raw();
  click('Play');
  click('Play Week 1');
  expect(save().st.mySlate?.[0]).toMatchObject({ round: 1, opp: 'USC', us: 24, them: 21 });
  expect(save().st.calendar).toEqual(JSON.parse(opening).st.calendar);
  click('Schedule');
  expect(dates()).toEqual(expected);

  const held = save();
  delete held.st.calendar;
  const earlier = JSON.stringify(held);
  view.unmount();
  localStorage.setItem(key, earlier);
  const reopened = render(<CfbDynastyBoard />);
  click('Schedule');
  expect(reopened.container.querySelector('time')).toBeNull();
  expect(screen.queryByText('Simulated dates')).toBeNull();
  expect(raw()).toBe(earlier);
});

it('plays through a chosen date with the same outcomes as six weekly advances and retries the same bytes', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('cfb-date-advance-opening'));
  const opening = render(<CfbDynastyBoard />);
  click(/^Alabama Prestige/);
  const before = raw();
  opening.unmount();

  const weekly = render(<CfbDynastyBoard />);
  click('Play');
  random.mockImplementation(keyedRng('cfb-date-advance-games'));
  for (let week = 1; week <= 6; week++) click('Play Week ' + week);
  const expected = raw();
  expect(save().st.round).toBe(7);
  expect(save().st.mySlate).toHaveLength(6);
  weekly.unmount();

  localStorage.setItem(key, before);
  render(<CfbDynastyBoard />);
  click('Play');
  const dates = screen.getByRole('combobox', { name: 'Last week to play' });
  expect(within(dates).queryByRole('option', { name: /Week 12/ })).toBeNull();
  fireEvent.change(dates, { target: { value: '6' } });
  expect(dates).toHaveDisplayValue('Sat 10 Oct · Week 6');
  expect(raw()).toBe(before);
  random.mockImplementation(keyedRng('cfb-date-advance-games'));
  const write = Storage.prototype.setItem;
  const attempts: string[] = [];
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) {
      attempts.push(value);
      if (attempts.length === 1) throw new DOMException('Quota', 'QuotaExceededError');
    }
    write.call(this, name, value);
  });
  click('Play through date');
  expect(attempts).toEqual([expected]);
  expect(raw()).toBe(before);
  click('Retry save');
  expect(attempts).toEqual([expected, expected]);
  expect(raw()).toBe(expected);
  expect(screen.getByRole('button', { name: 'Play Week 7' })).toBeVisible();
}, 20_000);

it('keeps an older held recap exact on opening and carries its recorded scores to full recruiting', () => {
  const view = startAlabama();
  click('Final week + the Playoff');
  const earlier = save();
  const [archive] = earlier.st.completedSeasons!;
  delete earlier.st.completedSeasons;
  const bytes = JSON.stringify(earlier);
  view.unmount();
  localStorage.setItem(key, bytes);
  render(<CfbDynastyBoard />);
  expect(screen.getByText('Title game: Ohio State beat Texas 44-6')).toBeInTheDocument();
  expect(raw()).toBe(bytes);
  click('Open full recruiting office');
  expect(save().postseason).toBeNull();
  expect(save().st.completedSeasons).toEqual([archive]);
  expect2026Archive();
});

it('preserves an earlier missing recap without inventing scores and withholds a conflicting completed receipt', () => {
  startAlabama();
  click('Final week + the Playoff');
  const closed = save();
  const archive = closed.st.completedSeasons![0];
  delete closed.postseason;
  delete closed.st.completedSeasons;
  const bytes = JSON.stringify(closed);
  cleanup();
  localStorage.setItem(key, bytes);
  render(<CfbDynastyBoard />);
  const entry = routeSaveEntry('/cfb-dynasty')!;
  expect(backupKeysOf(entry, localStorage).map(backup => localStorage.getItem(backup))).toContain(bytes);
  expect(save().phase).toBe('recruit');
  expect(save().st.completedSeasons).toBeUndefined();
  expect(screen.queryByText('Past seasons')).toBeNull();

  const recruiting = save();
  const contradiction = { ...archive, bracket: archive.bracket.map(game =>
    game.name === 'National Championship' ? { ...game, hs: game.as + 1 } : game) };
  recruiting.st.completedSeasons = [contradiction];
  const damaged = JSON.stringify(recruiting);
  cleanup();
  localStorage.setItem(key, damaged);
  render(<CfbDynastyBoard />);
  expect(screen.queryByText('Past seasons')).toBeNull();
  expect(raw()).toBe(damaged);
});
