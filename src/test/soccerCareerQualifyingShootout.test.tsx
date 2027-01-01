import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import SeasonCompetitionPanel from '@/components/soccer-career/SeasonCompetitionPanel';
import {
  bookmarkKey, cupBookmark, cupReplayKey, savedCupBookmarks, type CupBookmark,
} from '@/components/soccer-career/cupBookmarks';
import {
  acceptOffer, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS as clubs, initCareer, type CareerState,
} from '@/lib/soccerCareerEngine';
import { playCareerQualifier } from '@/lib/soccerCareerCupEntry';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { qualifyingShootout, runningAggregate, savedCupReplay } from '@/lib/soccerCareerCupPlayback';
import type { PathCall } from '@/lib/soccerEuropeanQualifying';
import { savedSeasonCompetitions, savedQualifyingTie } from '@/lib/soccerSeasonCompetitions';

const slot = 'soccerCareerSave-slot-2';
afterEach(() => {
  cleanup();
  localStorage.clear();
});

function reload(career: CareerState) {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(career, 1));
  expect(isSoccerCareerSave(saved)).toBe(true);
  return saved as CareerState;
}

function play(club: 'Monaco' | 'Lille', calls: PathCall[]) {
  let n = 2311597295;
  const rng = vi.spyOn(Math, 'random').mockImplementation(() =>
    ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296));
  try {
    const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
    const fourth = club === 'Lille';
    const start = initCareer(fourth ? 'Alex Fox' : 'Jo Fields', 'France', 'ST', '2010s', stats, 81,
      fourth ? 2022 : 2020, clubs, null, 88, null, null, club, undefined, true);
    const offers = reload(advanceYouthYear({ ...start, historicalLigue1: 1, historicalLeagueFields: 1,
      frenchOpeningEntry: 1, europeanAccess: 2, ...(fourth && { frenchFourthEntry: 1 }) }, clubs));
    let current = reload(acceptOffer(offers, offers.pendingOffers.find(o => o.isHomegrown)!));
    for (const [i, call] of calls.entries()) current = reload(playCareerQualifier(current, i, call));
    return reload(advanceProSeason(current, clubs));
  } finally {
    rng.mockRestore();
  }
}

function report(career = play('Monaco', ['contain', 'attack'])) {
  const row = career.seasons.at(-1)!;
  const competition = savedSeasonCompetitions(career, row).find(c => c.id === 'qualifying')!;
  return { career, row, competition };
}

function panel(data: ReturnType<typeof report>, saveSlot = slot, bookmark?: CupBookmark) {
  return <SeasonCompetitionPanel {...data} slot={saveSlot} bookmark={bookmark} fixtureIndex={1}
    navigation={null} exitLabel="Close" onClose={() => {}} />;
}

const shootout = () => within(screen.getByRole('region', { name: 'Qualifying shootout' }));
const press = (name: string) => fireEvent.click(shootout().getByRole('button', { name }));
// Captured before kick-by-kick playback was available. Existing bookmarks use the four original steps.
const bookmark: CupBookmark = { year: 2022, cup: 'qualifying', game: 1, at: 3, id: 'n3kik4.n5aqoh' };

it('reads the 2022 PSV kicks in venue order without changing the Monaco steps or their bookmark', () => {
  const { career, row, competition } = report();
  const replay = savedCupReplay(career, row, competition, 1);
  const leg = savedQualifyingTie(career, row)!.ties[0].legs[1];
  expect(leg.shootout).toEqual({ kicks: '11111010', score: [4, 2] });
  expect(qualifyingShootout(career, row, competition, 1)).toEqual({ home: 'PSV', away: 'Monaco', ...leg.shootout });
  expect(replay.steps).toEqual([
    { label: 'First leg', score: [0, 1] },
    { label: '90 minutes', score: [1, 0] },
    { label: 'After extra time', score: [2, 1] },
    { label: 'Penalty result', score: [2, 4], shootout: true },
  ]);
  expect(runningAggregate(replay.steps, replay.returnLeg, 3)).toEqual([2, 2]);
  expect(cupBookmark(cupReplayKey(slot, career, row, competition, 1, replay.steps), 3)).toEqual(bookmark);
});

it('keeps both 2024 Lille shootouts separate and skips a playoff settled without kicks', () => {
  const { career, row, competition } = report(play('Lille', ['attack', 'contain', 'attack', 'balance']));
  expect(competition.matches.map(m => m.opponent)).toEqual(['Fenerbahçe', 'Fenerbahçe', 'Union Saint-Gilloise', 'Union Saint-Gilloise']);
  const leg = savedQualifyingTie(career, row)!.ties[1].legs[1];
  expect(leg.shootout).toBeDefined();
  for (const i of [0, 2]) expect(qualifyingShootout(career, row, competition, i)).toBeNull();
  expect(qualifyingShootout(career, row, competition, 1)).toEqual({
    home: 'Fenerbahçe', away: 'Lille', kicks: '110110010', score: [2, 3],
  });
  expect(qualifyingShootout(career, row, competition, 3)).toEqual({ home: leg.home, away: leg.away, ...leg.shootout });
  const win = report(play('Lille', ['attack', 'contain', 'attack', 'attack']));
  expect(win.competition.matches[3].result).toBe('Through');
  expect(qualifyingShootout(win.career, win.row, win.competition, 3)).toBeNull();
});

it('does not infer kicks from a score, an incomplete path or contradictory match records', () => {
  const { career, row, competition } = report();
  const run = row.clubCupRun!;
  const path = run.qualifying!;
  for (const i of [-1, 0, 1.5, 2, 3]) expect(qualifyingShootout(career, row, competition, i)).toBeNull();
  expect(qualifyingShootout(career, row, { ...competition, id: 'club' }, 1)).toBeNull();
  expect(qualifyingShootout({ ...career, seasons: [row] }, row, competition, 1)).toBeNull();
  for (const qualifying of [undefined, { ...path, calls: path.calls.slice(0, 1) },
    { ...path, calls: path.calls.concat(path.calls) }, { ...path, seed: path.seed + 1 }]) {
    const stale = { ...row, clubCupRun: { ...run, qualifying } };
    expect(qualifyingShootout(career, stale, competition, 1)).toBeNull();
  }
  const [first, second] = competition.matches;
  for (const matches of [
    [first], [second, first], [{ ...first, goalsAgainst: 2 }, second], [{ ...first, opponent: 'Lyon' }, second],
    [first, { ...second, round: first.round }], [first, { ...second, home: true }], [first, { ...second, goalsFor: 3 }],
    [first, { ...second, result: 'Through' }], [first, { ...second, note: '4-2 on penalties' }],
  ]) expect(qualifyingShootout(career, row, { ...competition, matches }, 1)).toBeNull();
  render(panel({ career, row: { ...row, clubCupRun: undefined }, competition }));
  expect(screen.queryByRole('region', { name: 'Qualifying shootout' })).toBeNull();
});

it('shows only taken kicks, counts from Monaco’s side and keeps both untaken kicks out of the result', () => {
  const data = report();
  const before = JSON.stringify(data);
  render(panel(data));
  const review = shootout();
  expect(review.queryByRole('status')).toBeNull();
  press('Replay shootout');
  const status = review.getByRole('status');
  expect(status).toHaveTextContent('PSV take the first kick');
  expect(review.getByRole('button', { name: 'Previous kick' })).toBeDisabled();
  expect(review.getAllByText(/Pending/)).toHaveLength(10);
  const next = review.getByRole('button', { name: 'Next kick' });
  const lists = ['PSV', 'Monaco'].map(club => within(review.getByRole('list', { name: club + ' penalties' })));
  const kicks = [
    'PSV scored · 0–1', 'Monaco scored · 1–1', 'PSV scored · 1–2', 'Monaco scored · 2–2',
    'PSV scored · 2–3', 'Monaco missed · 2–3', 'PSV scored · 2–4', 'Monaco missed · 2–4',
  ];
  for (const [i, kick] of kicks.entries()) {
    fireEvent.click(next);
    expect(status).toHaveTextContent('Kick ' + (i + 1) + ' · ' + kick);
    expect(lists[i % 2].getByRole('listitem', { current: 'step' })).toHaveTextContent('Kick ' + (1 + Math.floor(i / 2)));
    expect(review.queryAllByText(/Scored|Missed/)).toHaveLength(i + 1);
    if (i < kicks.length - 1) {
      expect(review.getAllByText(/Pending/)).toHaveLength(9 - i);
      expect(status).not.toHaveTextContent('won on penalties');
    }
  }
  expect(status).toHaveTextContent('PSV won on penalties.');
  expect(review.getAllByText(/Not taken/)).toHaveLength(2);
  expect(review.queryByText(/your kick/i)).toBeNull();
  press('Previous kick');
  expect(status).toHaveTextContent('Kick 7 · PSV scored · 2–4');
  expect(status).not.toHaveTextContent('won on penalties');
  press('Show all kicks');
  expect(status).toHaveTextContent('PSV won on penalties.');
  press('Replay again');
  expect(review.getAllByText(/Pending/)).toHaveLength(10);
  press('Close shootout replay');
  expect(review.queryByRole('status')).toBeNull();
  expect(JSON.stringify(data)).toBe(before);
});

it('resumes an old bookmark on reload and resets the kick display across fixtures and slots', () => {
  const data = report();
  const raw = serializeSoccerCareerSave(data.career, 1);
  const marks = JSON.stringify([bookmark]);
  const other = 'soccer';
  localStorage.setItem(slot, raw);
  localStorage.setItem(bookmarkKey(slot), marks);
  localStorage.setItem(bookmarkKey(other), marks);
  const restored = report(reload(data.career));
  const moments = savedCupBookmarks(slot, restored.career);
  expect(moments).toHaveLength(1);
  expect(moments[0]).toMatchObject({ mark: bookmark, step: { label: 'Penalty result', score: [2, 4] } });
  expect(savedCupBookmarks(other, restored.career)).toEqual([]);
  const view = render(panel(restored, slot, moments[0].mark));
  const replay = screen.getByRole('region', { name: 'Cup replay' });
  expect(replay).toHaveTextContent('2-2 on aggregate');
  expect(replay).toHaveTextContent('4 of 4');
  press('Replay shootout');
  press('Next kick');
  expect(replay).toHaveTextContent('Penalty result');
  expect(replay).toHaveTextContent('2-4');
  fireEvent.click(screen.getByRole('button', { name: /Previous game/ }));
  expect(screen.queryByRole('region', { name: 'Qualifying shootout' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Next game/ }));
  press('Replay shootout');
  expect(shootout().getByRole('status')).toHaveTextContent('PSV take the first kick');
  press('Show all kicks');
  view.rerender(panel(restored, other));
  expect(shootout().getByRole('button', { name: 'Replay shootout' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region', { name: 'Cup replay' })).toBeNull();
  expect(localStorage.getItem(slot)).toBe(raw);
  for (const name of [slot, other]) expect(localStorage.getItem(bookmarkKey(name))).toBe(marks);
});
