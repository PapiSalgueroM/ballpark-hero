import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { YouthInternationalPanel } from '@/components/soccer-career/YouthInternationalPanel';
import { playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns, youthInternationalOptions, youthKnockoutProgress, type YouthInternationalRun } from '@/lib/soccerCareerYouthInternational';
import type { CareerState } from '@/lib/soccerCareerEngine';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

function openCareer() {
  return initCareer('Academy International', 'Japan', 'ST', '2025', {
    pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25,
  }, 61, 2025, FALLBACK_CLUBS) satisfies CareerState;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('offers both published draws only to a player in the eligible cohort and a listed country', () => {
  const career = openCareer();
  expect(youthInternationalOptions(career).map(entry => entry.edition.id)).toEqual(['u20-2025', 'u17-2025']);
  const youngest = { ...career, age: 13, seasons: [{ ...career.seasons[0], age: 13 }] };
  expect(youthInternationalOptions(youngest)).toEqual([]);
  expect(youthInternationalOptions({ ...career, nationality: 'Scotland' })).toEqual([]);
  const dated = { ...career, seasons: [{ ...career.seasons[0], year: 2026 }] };
  expect(youthInternationalOptions(dated).map(entry => entry.edition.id)).toEqual(['u17-2026']);
});

it('commits published matchdays deterministically and refuses duplicates and altered scores', () => {
  const career = openCareer();
  vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('Youth results drew from the senior career stream'); });
  const first = playYouthInternationalRound(career, undefined, 'u20-2025', 1, 'balanced')!;
  expect(first[0].rounds[0].results).toHaveLength(12);
  const own = first[0].rounds[0].results.filter(result => result.playerGoals !== undefined);
  expect(own).toHaveLength(1);
  expect(first).toEqual(playYouthInternationalRound(career, undefined, 'u20-2025', 1, 'balanced'));
  expect(readYouthInternationalRuns(career, JSON.parse(JSON.stringify(first)))).toEqual(first);
  expect(playYouthInternationalRound(career, first, 'u20-2025', 1, 'attack')).toBeNull();
  expect(playYouthInternationalRound(career, first, 'u20-2025', 3, 'attack')).toBeNull();
  expect(playYouthInternationalRound(career, first, 'u17-2025', 1, 'attack')).toBeNull();
  const altered = structuredClone(first);
  altered[0].rounds[0].results[0].id = 'u20-2025:D:1:1';
  expect(readYouthInternationalRuns(career, altered)).toBeNull();
  expect(career.intStats.caps).toBe(0);
});

it('shows the exact saved youth result separately and lets the player choose a match approach', () => {
  const career = openCareer();
  const first = playYouthInternationalRound(career, undefined, 'u20-2025', 1, 'defend')!;
  const callback = vi.fn();
  const view = render(<YouthInternationalPanel career={{ ...career, youthInternationals: first }} disabled={false} onPlay={callback} />);
  const details = view.getByText('2025 U-20 World Cup', { selector: 'summary' }).closest('details')!;
  fireEvent.click(details.querySelector('summary')!);
  expect(within(details).getByText(/Youth appearances 1/)).toBeVisible();
  const published = youthInternationalOptions(career)[0].fixtures[0];
  const recorded = first[0].rounds[0].results.find(result => result.id === published.id)!;
  expect(within(details).getByRole('listitem')).toHaveTextContent(`${published.date} · ${published.home} ${recorded.homeGoals}-${recorded.awayGoals} ${published.away}`);
  fireEvent.change(within(details).getByRole('combobox', { name: 'Match approach' }), { target: { value: 'attack' } });
  fireEvent.click(within(details).getByRole('button', { name: 'Play group match 2' }));
  expect(callback).toHaveBeenCalledWith('u20-2025', 2, 'attack');
});

it('lets a 2015 USA player skip May and explains why a prior finals entry blocks October', () => {
  const opening = openCareer();
  const career = { ...opening, nationality: 'USA', seasons: [{ ...opening.seasons[0], year: 2015 }] };
  const onPlay = vi.fn();
  const view = render(<YouthInternationalPanel career={career} disabled={false} onPlay={onPlay} />);
  const details = view.getByText('2015 U-17 World Cup', { selector: 'summary' }).closest('details')!;
  fireEvent.click(details.querySelector('summary')!);
  const cup = within(details);
  expect(cup.getByText(/Choose one 2015 youth cup/)).toBeVisible();
  expect(cup.queryByText(/Start the earlier cup first/)).toBeNull();
  fireEvent.click(cup.getByRole('button', { name: 'Play group match 1' }));
  expect(onPlay).toHaveBeenCalledWith('u17-2015', 1, 'balanced');

  const earlier = playYouthInternationalRound(career, [], 'u20-2015', 1, 'balanced')!;
  view.rerender(<YouthInternationalPanel career={{ ...career, youthInternationals: earlier }} disabled={false} onPlay={onPlay} />);
  expect(cup.getByText('An earlier youth finals entry makes you ineligible for this cup.')).toBeVisible();
  expect(cup.queryByRole('button', { name: 'Play group match 1' })).toBeNull();
  expect(cup.queryByText(/Choose one 2015 youth cup/)).toBeNull();
});

it('plays both editions to the final in order and reopens the same records without changing senior caps', () => {
  const career = openCareer();
  const before = structuredClone(career.intStats);
  let runs: YouthInternationalRun[] = [];
  for (const [editionId, stages, fixtureCount] of [
    ['u20-2025', ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'], 16],
    ['u17-2025', ['round-of-32', 'round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'], 32],
  ] as const) {
    for (const round of [1, 2, 3]) runs = playYouthInternationalRound(career, runs, editionId, round, 'attack')!;
    for (const stage of stages) {
      expect(youthKnockoutProgress(runs.at(-1)!)?.next[0].stage).toBe(stage);
      runs = playYouthInternationalKnockout(career, runs, editionId, stage, 'balanced')!;
      expect(playYouthInternationalKnockout(career, runs, editionId, stage, 'balanced')).toBeNull();
    }
    const progress = youthKnockoutProgress(runs.at(-1)!)!;
    expect(progress.next).toEqual([]);
    expect(progress.played).toHaveLength(fixtureCount);
    expect(progress.played.find(game => game.fixture.stage === 'final')?.winner).toBe(progress.winner);
    const tied = progress.played.filter(({ result }) => result.homeRegulation === result.awayRegulation);
    expect(tied.length).toBeGreaterThan(0);
    for (const { result } of tied) {
      expect(result.extraTime).toBe(editionId === 'u20-2025' ? true : undefined);
      if (editionId === 'u17-2025') expect(result.homePenalties).not.toBe(result.awayPenalties);
    }
  }
  const bytes = serializeSoccerCareerSave({ ...career, youthInternationals: runs });
  const reopened = parseSoccerCareerSave(bytes) as CareerState;
  expect(readYouthInternationalRuns(reopened, reopened.youthInternationals)).toEqual(runs);
  expect(reopened.intStats).toEqual(before);
  expect(serializeSoccerCareerSave(reopened)).toBe(bytes);

  expect(readYouthInternationalRuns(career, [...runs].reverse())).toBeNull();
  const invalid = structuredClone(runs);
  invalid[1].knockout![0].results[0].extraTime = true;
  expect(readYouthInternationalRuns(career, invalid)).toBeNull();
  const incomplete = structuredClone(runs);
  incomplete[0].knockout!.pop();
  expect(readYouthInternationalRuns(career, incomplete)).toBeNull();
});
