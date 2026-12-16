import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CbbDynastyBoard from '@/components/cbb-dynasty/CbbDynastyBoard';
import { CBB_ROUNDS, CBB_SCHOOL_MAP, initCbb, poyRace, runMarch, simCbbRound, type CbbState, type MarchResult } from '@/lib/cbbDynasty';
import { readCbbActiveMarch, readCbbSeasonArchive, readCbbSeasonReports, retainCbbSeason } from '@/lib/cbbSeasonArchive';
import { createCbbPostseasonCalendar, createCbbSeasonCalendar, type CbbPostseasonCalendar } from '@/lib/cbbSeasonCalendar';
import { advanceCbbMarch, startCbbMarch } from '@/lib/cbbMarchProgress';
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
const march2027: CbbPostseasonCalendar = { version: 1, windows: [
  { stage: 'Conference finals', from: '2027-03-13', through: '2027-03-14' },
  { stage: 'Round of 32', from: '2027-03-20', through: '2027-03-21' },
  { stage: 'Sweet 16', from: '2027-03-25', through: '2027-03-26' },
  { stage: 'Elite Eight', from: '2027-03-27', through: '2027-03-28' },
  { stage: 'Final Four', from: '2027-04-03', through: '2027-04-03' },
  { stage: 'National Championship', from: '2027-04-05', through: '2027-04-05' },
] };
const marchDates = march2027.windows.flatMap(({ from, through }) => from === through ? [from] : [from, through]);
const marchList = () => screen.getByRole('list', { name: 'Modeled postseason windows' });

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

it('keeps the six accepted postseason windows and all results through final-round refusal, recruiting and rollover', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('cbb-archive-real-board'));
  const first = render(<CbbDynastyBoard />);
  click(/^Duke Prestige/);
  expect(save().st.postseasonCalendar).toEqual(march2027);
  click('Play');
  playRegular(9);
  expect(screen.queryByRole('button', { name: 'Play through date' })).toBeNull();
  const beforeFinal = raw();
  first.unmount();

  const earlier = save();
  delete earlier.st.postseasonCalendar;
  store(earlier);
  const older = render(<CbbDynastyBoard />);
  click('Play');
  let earlierDraws = 0;
  const oldMarch = keyedRng('cbb-archive-same-march');
  random.mockImplementation(() => { earlierDraws += 1; return oldMarch(); });
  click('Final round + March');
  const olderRecap = raw();
  expect(save().st.completedSeasons![0].postseasonCalendar).toBeUndefined();
  expect(screen.queryByRole('list', { name: 'Modeled postseason windows' })).toBeNull();
  older.unmount();
  const reloadedEarlier = render(<CbbDynastyBoard />);
  expect(screen.getByText(/National Player of the Year:/)).toBeInTheDocument();
  expect(screen.queryByRole('list', { name: 'Modeled postseason windows' })).toBeNull();
  expect(raw()).toBe(olderRecap);
  reloadedEarlier.unmount();

  localStorage.setItem(key, beforeFinal);
  const dated = render(<CbbDynastyBoard />);
  click('Play');
  let datedDraws = 0;
  const rng = keyedRng('cbb-archive-same-march');
  random.mockImplementation(() => { datedDraws += 1; return rng(); });
  const write = Storage.prototype.setItem;
  const attempts: string[] = [];
  let refuse = true;
  const writeSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) {
      attempts.push(value);
      if (refuse) return;
    }
    write.call(this, name, value);
  });
  click('Final round + March');
  expect(attempts).toHaveLength(1);
  expect(raw()).toBe(beforeFinal);
  expect(screen.queryByRole('list', { name: 'Modeled postseason windows' })).toBeNull();
  expect(screen.queryByText(/National Player of the Year:/)).toBeNull();
  expect(datedDraws).toBe(earlierDraws);
  refuse = false;
  click('Retry save');
  expect(attempts).toEqual([raw(), raw()]);
  expect(datedDraws).toBe(earlierDraws);
  writeSpy.mockRestore();
  const accepted = save();
  expect(accepted.phase).toBe('recap');
  expect(screen.getByText(/National Player of the Year:/)).toBeInTheDocument();
  expect(times(marchList())).toEqual(marchDates);
  expect(within(marchList()).getAllByRole('listitem').map(item => item.textContent?.split(' · ')[0]))
    .toEqual(march2027.windows.map(window => window.stage));
  const comparable = save();
  delete comparable.st.postseasonCalendar;
  delete comparable.st.completedSeasons![0].postseasonCalendar;
  expect(JSON.stringify(comparable)).toBe(olderRecap);

  const [archive] = readCbbSeasonArchive(accepted.st);
  expect(archive).toEqual({
    version: 1, season: 2026, school: 'DUKE', regular: accepted.st.mySlate,
    confFinals: accepted.march!.result.confFinals, bracket: accepted.march!.result.bracket,
    champion: accepted.march!.result.champion, calendar: { version: 1, opening: '2026-11-02' }, postseasonCalendar: march2027,
  });
  expect(archive.regular).toHaveLength(20);
  expect(archive.confFinals).toHaveLength(6);
  expect(archive.bracket).toHaveLength(31);
  const [report] = readCbbSeasonReports(accepted.st);
  const edition = { sport: 'basketball', competition: 'cbb-dynasty', startYear: 2026, worldId: accepted.st.worldId };
  expect(report.regular.map(({ match }) => [match.round, match.home, match.homeScore, match.away, match.awayScore]))
    .toEqual(archive.regular.map(game => game.home ? [game.round, 'DUKE', game.us, game.opp, game.them]
      : [game.round, game.opp, game.them, 'DUKE', game.us]));
  const marchReport = [...report.march.confFinals, ...report.march.bracket];
  expect(marchReport.map(game => [game.home, game.homeScore, game.away, game.awayScore, game.winner]))
    .toEqual([...archive.confFinals, ...archive.bracket].map(game => [game.home, game.hs, game.away, game.as, game.winner]));
  expect(marchReport.map(game => game.round)).toEqual([
    ...Array(6).fill(11), ...Array(16).fill(12), ...Array(8).fill(13), ...Array(4).fill(14), 15, 15, 16,
  ]);
  const matches = [...report.regular.map(row => row.match), ...marchReport];
  expect(new Set(matches.map(match => match.id)).size).toBe(57);
  for (const match of matches) {
    expect(match).toMatchObject({ kind: 'MatchCompleted', version: 1, edition });
    expect(match).not.toHaveProperty('date');
  }
  const closed = raw();
  dated.unmount();
  const recap = render(<CbbDynastyBoard />);
  expect(screen.getByText(/National Player of the Year:/)).toBeInTheDocument();
  expect(times(marchList())).toEqual(marchDates);
  expect(raw()).toBe(closed);
  click('Hit the recruiting trail');
  expect(save().st.completedSeasons).toEqual([archive]);
  click('Close the class, run it back');
  expect(save().st).toMatchObject({ season: 2027, round: 1, mySlate: [], completedSeasons: [archive],
    calendar: { version: 1, opening: '2027-11-01' } });
  expect(save().st.postseasonCalendar?.windows.at(-1)).toEqual({ stage: 'National Championship', from: '2028-04-03', through: '2028-04-03' });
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
  expect(times(marchList())).toEqual(marchDates);
  expect(raw()).toBe(next);

  // A damaged archived clock cannot erase accepted scores or acquire a replacement date.
  const postResults = within(postseason).getAllByRole('listitem').map(item => item.textContent);
  rolled.unmount();
  for (const invalid of [undefined, { version: 1 as const, opening: '2026-11-03' }]) {
    const undatedSave: Save = JSON.parse(next);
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
    expect(times(marchList())).toEqual(marchDates);
    expect(raw()).toBe(undatedBytes);
    reopened.unmount();
  }
  const altered = structuredClone(march2027);
  altered.windows[5].through = '2027-04-06';
  for (const invalid of [undefined, altered]) {
    const undatedMarch: Save = JSON.parse(next);
    undatedMarch.st.completedSeasons![0].postseasonCalendar = invalid;
    store(undatedMarch);
    const undatedBytes = raw();
    const reopened = render(<CbbDynastyBoard />);
    click('Schedule');
    const stillDated = openArchive();
    expect(times(stillDated).slice(0, 2)).toEqual(['2026-11-02', '2026-11-05']);
    expect(screen.queryByRole('list', { name: 'Modeled postseason windows' })).toBeNull();
    const heldPostseason = screen.getByRole('list', { name: '2026 postseason results' });
    expect(within(heldPostseason).getAllByRole('listitem').map(item => item.textContent)).toEqual(postResults);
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
  const [report] = readCbbSeasonReports(save().st);
  expect(report.regular).toEqual([]);
  for (const match of [...report.march.confFinals, ...report.march.bracket]) {
    expect(match.edition).toEqual({ sport: 'basketball', competition: 'cbb-dynasty', startYear: 2026 });
    expect(match).not.toHaveProperty('date');
  }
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

it('keeps other played rounds readable if a round names a malformed participant', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cbb-scored-regular-edition'));
  const first = render(<CbbDynastyBoard />);
  click(/^Duke Prestige/);
  click('Play');
  playRegular(2);
  const held = save();
  const firstRound = held.st.mySlate!.slice(0, 2);
  first.unmount();
  held.st.mySlate![2].opp = held.st.myTeam;
  store(held);
  const bytes = raw();
  render(<CbbDynastyBoard />);
  click('Play');
  expect(screen.queryByRole('region', { name: 'Round 2 results' })).toBeNull();
  const report = screen.getByRole('region', { name: 'Round 1 results' });
  const scores = within(report).getAllByRole('listitem');
  expect(scores).toHaveLength(2);
  for (const [i, game] of firstRound.entries()) {
    expect(scores[i]).toHaveTextContent(CBB_SCHOOL_MAP.get(game.opp)!.name);
    expect(scores[i]).toHaveTextContent(`${game.won ? 'W' : 'L'} ${game.us}-${game.them}`);
  }
  expect(raw()).toBe(bytes);
  click('Schedule');
  expect(screen.queryByText(/R2 (vs|at)/)).toBeNull();
  expect(raw()).toBe(bytes);
}, 20_000);

it('withholds a final with an eliminated participant from the ordinary recap and stored archive', () => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('cbb-scored-postseason-edition'));
  const first = render(<CbbDynastyBoard />);
  click(/^Duke Prestige/);
  click('Play');
  playRegular(9);
  click('Final round + March');
  const held = save();
  expect(readCbbSeasonReports(held.st)).toHaveLength(1);
  const firstRoundSeed = structuredClone(held.st);
  firstRoundSeed.completedSeasons![0].bracket[0].awaySeed = firstRoundSeed.completedSeasons![0].bracket[0].homeSeed;
  expect(readCbbSeasonReports(firstRoundSeed)).toHaveLength(0);
  const mismatchedField = structuredClone(held.march!.result);
  [mismatchedField.field[0], mismatchedField.field[1]] = [mismatchedField.field[1], mismatchedField.field[0]];
  expect(readCbbActiveMarch(held.st, mismatchedField)).toBeUndefined();
  expect(screen.getByText(/^Title game:/)).toBeInTheDocument();
  first.unmount();

  for (const book of [held.march!.result, held.st.completedSeasons![0]]) {
    const final = book.bracket.at(-1)!;
    const side = final.winner === final.home ? 'away' : 'home';
    const semifinal = book.bracket.slice(-3, -1).find(game => game.winner === final[side])!;
    const eliminated = semifinal.home === semifinal.winner ? 'away' : 'home';
    expect(final[side]).not.toBe(semifinal[eliminated]);
    final[side] = semifinal[eliminated];
    final[side === 'home' ? 'homeSeed' : 'awaySeed'] = semifinal[eliminated === 'home' ? 'homeSeed' : 'awaySeed'];
  }
  store(held);
  const bytes = raw();
  expect(readCbbSeasonReports(save().st)).toHaveLength(0);
  render(<CbbDynastyBoard />);
  expect(screen.getByText('Postseason results are unavailable for this save.')).toBeVisible();
  expect(screen.queryByText(/^Title game:/)).toBeNull();
  expect(screen.queryByRole('list', { name: 'Modeled postseason windows' })).toBeNull();
  expect(raw()).toBe(bytes);
  click('Hit the recruiting trail');
  expect(save().phase).toBe('recruit');
  expect(screen.queryByText('Past seasons', { exact: true })).toBeNull();
  expect(save().st.completedSeasons).toEqual(held.st.completedSeasons);
}, 20_000);

it('plays only reached March stages and retries the exact scored draft before the original season close', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('cbb-stage-start'));
  const opening = render(<CbbDynastyBoard />);
  click(/^Duke Prestige/);
  click('Play');
  playRegular(9);
  const beforeFinal = raw();
  opening.unmount();

  const bulk = render(<CbbDynastyBoard />);
  click('Play');
  const baselineRng = keyedRng('cbb-stage-final');
  let bulkDraws = 0;
  random.mockImplementation(() => { bulkDraws++; return baselineRng(); });
  click('Final round + March');
  const expected = raw();
  expect(save().st.completedSeasons?.[0].bracket).toHaveLength(31);
  bulk.unmount();

  localStorage.setItem(key, beforeFinal);
  const started = render(<CbbDynastyBoard />);
  click('Play');
  const stagedRng = keyedRng('cbb-stage-final');
  let stagedDraws = 0;
  random.mockImplementation(() => { stagedDraws++; return stagedRng(); });
  click('Start dated postseason');
  const initial = raw();
  const march = () => screen.getByRole('region', { name: 'Dated postseason' });
  expect(save()).toMatchObject({ phase: 'postseason', march: null, st: { titles: [], marchProgress: { confFinals: [], bracket: [], field: [] } } });
  expect(save().st.mySlate).toHaveLength(20);
  expect(within(screen.getByRole('region', { name: 'Round 10 results' })).getByRole('list', { name: 'Your results' }).children).toHaveLength(2);
  expect(times(march())).toEqual(['2027-03-13', '2027-03-14']);
  expect(screen.queryByRole('button', { name: /Recruiting trail/i })).toBeNull();
  expect(screen.queryByRole('list', { name: 'National bracket results' })).toBeNull();
  expect(stagedDraws).toBe(bulkDraws);

  const write = Storage.prototype.setItem;
  const attempts: string[] = [];
  let blocked = true;
  const storage = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
    if (name === key) {
      attempts.push(value);
      if (blocked) return;
    }
    write.call(this, name, value);
  });
  click('Play Conference finals');
  expect(attempts).toHaveLength(1);
  expect(raw()).toBe(initial);
  expect(screen.getByRole('alert')).toHaveTextContent('Your dynasty could not be saved');
  expect(screen.queryByRole('list', { name: 'Conference finals results' })).toBeNull();
  blocked = false;
  click('Retry save');
  expect(attempts).toEqual([attempts[0], attempts[0]]);
  expect(raw()).toBe(attempts[0]);
  expect(within(march()).getByRole('list', { name: 'Conference finals results' }).children).toHaveLength(6);
  expect(save().st.marchProgress?.bracket).toEqual([]);
  const afterConference = raw();
  storage.mockRestore();
  started.unmount();

  const resumed = render(<CbbDynastyBoard />);
  expect(raw()).toBe(afterConference);
  expect(times(march())).toEqual(['2027-03-20', '2027-03-21']);
  for (const [index, reached] of [16, 24, 28, 30].entries()) {
    const { stage } = march2027.windows[index + 1];
    click('Play ' + stage);
    expect(save().st.marchProgress?.bracket).toHaveLength(reached);
    expect(save().st.titles).toEqual([]);
    expect(save().st.completedSeasons?.length ?? 0).toBe(0);
    expect(within(march()).getByRole('list', { name: 'National bracket results' }).children).toHaveLength(reached);
    const { from, through } = march2027.windows[index + 2];
    expect(times(march())).toEqual(from === through ? [from] : [from, through]);
  }
  click('Play National Championship');
  expect(raw()).toBe(expected);
  expect(stagedDraws).toBe(bulkDraws);
  expect(stagedRng()).toBe(baselineRng());
  expect(save().st.marchProgress).toBeUndefined();
  expect(screen.getByText(/National Player of the Year:/)).toBeInTheDocument();
  resumed.unmount();

  const completed = render(<CbbDynastyBoard />);
  expect(screen.getByText(/^Title game:/)).toBeInTheDocument();
  expect(raw()).toBe(expected);
  const archive = save().st.completedSeasons![0];
  click('Hit the recruiting trail');
  click('Close the class, run it back');
  expect(save().st).toMatchObject({ season: 2027, round: 1, completedSeasons: [archive] });
  expect(save().st.marchProgress).toBeUndefined();
  completed.unmount();
  const nextSeason = raw();
  render(<CbbDynastyBoard />);
  click('Schedule');
  expect(openArchive().children).toHaveLength(20);
  expect(screen.getByRole('list', { name: '2026 postseason results' }).children).toHaveLength(37);
  expect(raw()).toBe(nextSeason);
}, 20_000);

it('withholds a damaged unclosed postseason prefix or tape without replaying the regular season', () => {
  const random = keyedRng('cbb-stage-invalid');
  const st = initCbb('DUKE', random, { depth: true, badges: true });
  st.calendar = createCbbSeasonCalendar(st.season);
  st.postseasonCalendar = createCbbPostseasonCalendar(st.season);
  for (let round = 1; round <= CBB_ROUNDS; round++) {
    st.round = round;
    simCbbRound(st, random, true);
  }
  expect(startCbbMarch(st, random)).toBe(true);
  expect(advanceCbbMarch(st)).toEqual({});
  expect(advanceCbbMarch(st)).toEqual({});
  const progressed = JSON.stringify(st);
  const withoutCalendar = JSON.parse(progressed) as CbbState;
  delete withoutCalendar.postseasonCalendar;
  store({ st: withoutCalendar, phase: 'postseason', march: null });
  const beforeUndated = raw();
  const undated = render(<CbbDynastyBoard />);
  const opened = screen.getByRole('region', { name: 'Dated postseason' });
  expect(times(opened)).toEqual([]);
  expect(within(opened).getByRole('list', { name: 'National bracket results' }).children).toHaveLength(16);
  expect(raw()).toBe(beforeUndated);
  click('Play Sweet 16');
  expect(save().st.marchProgress?.bracket).toHaveLength(24);
  expect(save().st.postseasonCalendar).toBeUndefined();
  undated.unmount();
  for (const damage of [
    (state: CbbState) => { state.marchProgress!.draws.pop(); },
    (state: CbbState) => { state.marchProgress!.bracket[0].away = state.marchProgress!.bracket[0].home; },
  ]) {
    const invalid = JSON.parse(progressed) as CbbState;
    damage(invalid);
    const frozen = JSON.stringify(invalid);
    expect(advanceCbbMarch(invalid)).toBeNull();
    expect(JSON.stringify(invalid)).toBe(frozen);
    store({ st: invalid, phase: 'postseason', march: null });
    const before = raw();
    const loaded = render(<CbbDynastyBoard />);
    click('Play');
    expect(screen.getByRole('alert')).toHaveTextContent('Postseason progress is unavailable');
    expect(screen.queryByRole('button', { name: 'Final round + March' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Play Sweet 16' })).toBeNull();
    expect(raw()).toBe(before);
    loaded.unmount();
  }
});
