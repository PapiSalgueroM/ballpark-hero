import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear,
  FALLBACK_CLUBS as clubs, initCareer, readCareerPlayedLeague, readPendingPlayedLeague,
  type CareerState, type PlayedCareerAction,
} from '@/lib/soccerCareerEngine';
import { parseSoccerCareerSave, serializeSoccerCareerSave, isSoccerCareerSave } from '@/lib/soccerCareerSave';
import { CHAMPIONSHIP_SCORING_V1 } from '@/lib/soccerCareerChampionshipStrength';
import { CHAMPIONSHIP_PROMOTION_2026 } from '@/lib/soccerCareerChampionshipPromotion';
import { PLAYED_LEAGUE_PREPARATION } from '@/lib/soccerCareerMatchPreparation';
import { PLAYED_PREMIER_BOOK_V1 } from '@/lib/soccerCareerPlayedLeagueBook';
import { PREMIER_CLOCK_V2 } from '@/lib/soccerCareerPremierMatchClock';
import { PREMIER_STRENGTH_V1 } from '@/lib/soccerCareerPremierStrength';
import {
  openPlayedLeague, playedLeagueView, PLAYED_PREMIER_SCORING_2026_V2,
  type PlayedLeagueFixture, type PlayedLeagueInput,
} from '@/lib/soccerCareerPlayedLeague';
import { leagueForecast } from '@/lib/soccerCareerLeagueForecast';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function seeded<T>(seed: number, run: () => T): T {
  const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-10-31T12:00:00Z'));
  const rng = vi.spyOn(Math, 'random').mockImplementation(() => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296));
  try { return run(); } finally { rng.mockRestore(); now.mockRestore(); }
}

function start(club: string) {
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = seeded(2311597295, () => initCareer('Alex 18', 'England', 'CM', '2020s', stats, 76, 2026, clubs, null, 88, null, null, club));
  const offers = seeded(12309, () => advanceYouthYear(youth, clubs));
  const signed = seeded(12310, () => acceptOffer(offers, offers.pendingOffers.find(o => o.club.name === club)!));
  Object.assign(signed, { englishMatchStats: 1, playedPremierClock: PREMIER_CLOCK_V2, playedPremierStrength: PREMIER_STRENGTH_V1,
    playedLeagueBook: PLAYED_PREMIER_BOOK_V1, playedLeaguePreparation: PLAYED_LEAGUE_PREPARATION,
    championshipPromotionRules: CHAMPIONSHIP_PROMOTION_2026, playedChampionshipScoring: CHAMPIONSHIP_SCORING_V1,
    playedLeagueScoring: PLAYED_PREMIER_SCORING_2026_V2 });
  return seeded(1388345438, () => advanceProSeason(signed, clubs, true, false, false, true));
}

function reload(c: CareerState) {
  const loaded = parseSoccerCareerSave(serializeSoccerCareerSave(c, 1));
  if (!isSoccerCareerSave(loaded)) throw Error('The career did not reload');
  return loaded as CareerState;
}

it('uses the original clock venue adjustment even without estimates, and leaves unmarked saves alone', () => {
  const input: PlayedLeagueInput = {
    league: 'Premier League', year: 2026, seed: 41, club: 'Arsenal', scoring: PLAYED_PREMIER_SCORING_2026_V2,
    members: Array.from({ length: 20 }, (_, i) => ({ club: i ? 'Team ' + i : 'Arsenal', strength: 55 })),
    player: { position: 'CM', goalShare: .23, assistShare: .32, appearances: Array(38).fill(null) },
  };
  const old = openPlayedLeague(input)!;
  expect(playedLeagueView(old)!.nextOwn!.forecastRates).toBeUndefined();
  const marked = openPlayedLeague({ ...input, englishShots: 'premier-1' })!;
  const match = playedLeagueView(marked)!.nextOwn!;
  expect(match.forecastClock).toBe('premier-clock-v1');
  expect(match.forecastRates![0]).toBeCloseTo(1.525);
  expect(match.forecastRates![1]).toBeCloseTo(1.315);
  expect(match.forecastPreparation).toBeUndefined();
  const fixed = openPlayedLeague({ ...input, scoring: undefined, englishShots: 'premier-1' })!;
  const dated = playedLeagueView(fixed)!.nextOwn!;
  expect(dated.forecastClock).toBeUndefined();
  expect(dated.forecastRates).toEqual([1.45, 1.17]);
});

it('explains the first training decision and retains the original chance after rest and reload', () => {
  const before = start('Arsenal');
  const view = readPendingPlayedLeague(before)!;
  expect(view.preparation?.phase).toBe('choose');
  const { rerender } = render(<PlayedLeagueSeason view={view} disabled={false} />);
  fireEvent.click(screen.getByText('Match forecast'));
  expect(screen.getByText(/Training and rest can change your minutes/)).toBeVisible();
  const numbers = within(screen.getByText('Match forecast').closest('details')!).getAllByRole('definition').map(node => node.textContent);
  expect(numbers).toHaveLength(3);
  expect(numbers).toEqual(['80%', '14%', '6%']);
  const rest = reload(advanceCareerPlayedLeague(before, clubs, { kind: 'prepare', choice: 'recover' }));
  const ready = readPendingPlayedLeague(rest)!;
  expect(ready.nextOwn).toEqual(view.nextOwn);
  expect(ready.preparation!.phase).not.toBe('choose');
  rerender(<PlayedLeagueSeason view={ready} disabled={false} />);
  expect(within(screen.getByText('Match forecast').closest('details')!).getAllByRole('definition').map(node => node.textContent)).toEqual(numbers);
});

it.each(['Arsenal', 'Middlesbrough'])('keeps every forecast in the saved %s career and its read-only report', club => {
  let career = start(club);
  const premier = club === 'Arsenal';
  const projected = new Map<string, number[]>();
  const forecast = (m: PlayedLeagueFixture) => leagueForecast(m.forecastRates!, m.home === club, m.forecastClock);
  for (let step = 0; career.pendingPlayedLeague && step < 70; step++) {
    const view = readPendingPlayedLeague(career)!;
    const m = view.nextOwn;
    if (m) {
      expect(m.forecastClock).toBe(premier ? PREMIER_CLOCK_V2 : undefined);
      expect(!!m.forecastPreparation).toBe(premier && m.round <= 3);
      if (!projected.has(m.id)) projected.set(m.id, forecast(m));
      expect(forecast(m)).toEqual(projected.get(m.id));
    }
    const cue = view.preparation?.current?.moment;
    const action: PlayedCareerAction = view.preparation?.phase === 'choose' ? { kind: 'prepare', choice: 'recover' }
      : view.preparation?.phase === 'moment' && cue ? { kind: 'preparation-decision', id: cue.id, choice: cue.choices[0] }
        : view.pending ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
          : view.defensePending ? { kind: 'defense', id: view.defensePending.id, choice: 'fast' }
            : view.tiebreak ? { kind: 'tiebreak', id: view.tiebreak.id }
              : view.state === 'finished' ? { kind: 'finish' } : { kind: 'round' };
    career = seeded(7234 + step, () => advanceCareerPlayedLeague(career, clubs, action));
  }
  expect(career.pendingPlayedLeague).toBeFalsy();
  expect(projected.size).toBe(premier ? 38 : 46);
  const season = reload(career).seasons.at(-1)!;
  const record = readCareerPlayedLeague(season)!;
  expect(JSON.stringify(record)).not.toContain('forecast');
  const view = playedLeagueView(record)!;
  for (const { matches } of view.rounds) {
    const own = matches.filter(m => m.forecastRates);
    expect(own).toHaveLength(1);
    expect(forecast(own[0])).toEqual(projected.get(own[0].id));
  }
  render(<PlayedLeagueSeason view={view} disabled={false} readOnly />);
  fireEvent.click(screen.getByRole('button', { name: 'Matchday' }));
  const summary = screen.getByText('Before kickoff').closest('summary')!;
  fireEvent.click(summary);
  const report = within(summary.closest('details')!);
  const last = view.rounds.at(-1)!.matches.find(m => m.forecastRates)!;
  expect(report.getAllByRole('definition').map(el => parseInt(el.textContent!, 10))).toEqual(projected.get(last.id));
  expect(screen.queryByText('Match forecast')).toBeNull();
  expect(screen.queryByText('Play matchday')).toBeNull();
});
