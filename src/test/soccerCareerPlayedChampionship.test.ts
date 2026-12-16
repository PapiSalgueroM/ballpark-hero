import { createElement } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import {
  advanceCareerPlayedLeague, advanceProSeason, applyEventChoice, applyRehabChoice, calcAppearances, dismissAppealResult,
  dismissBallonDor, dismissDebut, dismissMoralDilemma, dismissNewspaper, dismissRivalryEvent, dismissSocialMediaPhase,
  dismissSummary, dismissWorldCup, FALLBACK_CLUBS, initCareer, playedLeagueOffer, readCareerPlayedLeagueView,
  readPendingPlayedLeague, stayAtClub, type CareerPlayedLeagueView, type CareerState, type PlayedCareerAction,
} from '@/lib/soccerCareerEngine';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { CHAMPIONSHIP_PROMOTION_2026 } from '@/lib/soccerCareerChampionshipPromotion';
import { CHAMPIONSHIP_FIXTURES_2026 } from '@/data/clubManagerChampionshipFixtures2026';

const clubs = FALLBACK_CLUBS;
const rating = 87;
const skills = { pace: rating, shooting: rating, passing: rating, dribbling: rating, defending: rating, physical: rating, reflexes: rating };
const version = 'played-championship-2026-27-v1' as const;

function seeded<T>(seed: number, act: () => T): T {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-08-01T12:00:00Z'));
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  try { return act(); }
  finally { random.mockRestore(); clock.mockRestore(); }
}

function seniorStart(club: string, year: number, player = 'Championship Proof') {
  const team = clubs.find(row => row.name === club)!;
  const academy = seeded(12334, () => initCareer(player, 'England', 'ST', '2020s', skills, rating,
    year - 1, clubs, null, 95, null, null, 'Wolves'));
  return {
    ...academy, phase: 'playing' as const, age: 21, currentClub: club, currentClubCountry: team.country,
    currentClubTier: team.tier, currentClubColor: team.color, currentLeague: team.league,
    playedChampionship: version, championshipPromotionRules: CHAMPIONSHIP_PROMOTION_2026,
  };
}

function expectPlayoffParticipation(view: CareerPlayedLeagueView, readOnly: boolean) {
  const screen = render(createElement(PlayedLeagueSeason, { view, disabled: true, readOnly }));
  try {
    fireEvent.click(screen.getByRole('button', { name: readOnly ? 'Fixtures' : 'Matchday' }));
    expect(screen.getByText('Play-off starts', { exact: true }).nextElementSibling).toHaveTextContent(/^4$/);
    expect(screen.getByText('Play-off minutes played', { exact: true }).nextElementSibling).toHaveTextContent(/^390$/);
  } finally {
    screen.unmount();
  }
}

describe('opening a played Championship Soccer Career', () => {
  it('offers the verified opening field and keeps the existing Premier League offer', () => {
    const wolves = seniorStart('Wolves', 2026);
    expect(playedLeagueOffer(wolves, clubs)).toEqual({ league: 'Championship', roundCount: 46 });
    expect(playedLeagueOffer(seniorStart('Arsenal', 2026), clubs)).toEqual({ league: 'Premier League', roundCount: 38 });
    expect(playedLeagueOffer(seniorStart('Wolves', 2025), clubs)).toBeNull();
    expect(playedLeagueOffer({ ...wolves, playedChampionship: undefined }, clubs)).toBeNull();
    expect(playedLeagueOffer({ ...wolves, championshipPromotionRules: undefined }, clubs)).toBeNull();
  });

  it('keeps the normal Fast season byte for byte when the new edition is available', () => {
    const wolves = seniorStart('Wolves', 2026);
    const legacy = seeded(74021, () => advanceProSeason({ ...wolves, playedChampionship: undefined }, clubs));
    const available = seeded(74021, () => advanceProSeason(wolves, clubs));
    expect(available.phase).not.toBe('played_league');
    expect(JSON.stringify({ ...available, playedChampionship: undefined })).toBe(JSON.stringify(legacy));
  });

  it('allows regular starters to exceed the 38-match Premier League ceiling', () => {
    const starter = seniorStart('Wolves', 2026);
    const counts = Array.from({ length: 32 }, (_, index) => ({
      short: seeded(3009 + index * 887, () => calcAppearances(87, 4, 21, starter).leagueApps),
      long: seeded(3009 + index * 887, () => calcAppearances(87, 4, 21, starter, undefined, 46).leagueApps),
    }));
    expect(counts.filter(count => count.long > 38).length).toBeGreaterThan(8);
    expect(counts.every(count => count.short <= 38 && count.long <= 46)).toBe(true);
  });

  it('opens the real fixture order and reloads the first match book', () => {
    const started = seeded(1388345438, () => advanceProSeason(seniorStart('Wolves', 2026), clubs, true, false, false, true));
    expect(started.phase).toBe('played_league');
    const view = readPendingPlayedLeague(started)!;
    expect(view).toMatchObject({ league: 'Championship', totalRounds: 46 });
    const fixtureNames = (row: typeof view.rounds[number]) => row.matches.map(fixture => [fixture.home, fixture.away]).sort();
    expect(fixtureNames(view.rounds[0])).toEqual(CHAMPIONSHIP_FIXTURES_2026.rounds[0].map(pair => [...pair]).sort());
    expect(fixtureNames(view.rounds[45])).toEqual(CHAMPIONSHIP_FIXTURES_2026.rounds[45].map(pair => [...pair]).sort());
    const appearances = started.pendingPlayedLeague!.ledger.player.appearances;
    expect(appearances).toHaveLength(46);
    expect(appearances.filter(Boolean)).toHaveLength(started.pendingPlayedLeague!.season.leagueApps!);
    const afterAdvance = advanceCareerPlayedLeague(started, clubs, { kind: 'round' });
    expect(readPendingPlayedLeague(afterAdvance)?.roundsPlayed).toBe(1);
    const { book, ...expected } = readPendingPlayedLeague(afterAdvance)!;
    const { book: restoredBook, ...restored } = readPendingPlayedLeague(JSON.parse(JSON.stringify(afterAdvance)))!;
    expect(restored).toEqual(expected);
    expect(restoredBook!.fixture(expected.rounds[0].matches[0].id)).toEqual(book!.fixture(expected.rounds[0].matches[0].id));
    expect(restoredBook!.leaders()).toEqual(book!.leaders());
  });
});

it('reopens the play-off winner and starts the promoted club’s 38-match Premier League season', () => {
  const start = { ...seniorStart('Wolves', 2026, 'Promotion Proof 4'), contractYearsLeft: 3 };
  let active = seeded(1388345438, () => advanceProSeason(start, clubs, false, false, false, true));
  for (let step = 0; step < 60; step++) {
    const view = readPendingPlayedLeague(active)!;
    const next = view.championshipPlayoff?.nextOwn;
    if (view.state === 'finished' && !next) break;
    const action: PlayedCareerAction = next ? { kind: 'championship-playoff', id: next.id, choice: 'balanced' }
      : view.pending ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
        : view.defensePending ? { kind: 'defense', id: view.defensePending.id, choice: 'fast' }
          : view.tiebreak ? { kind: 'tiebreak', id: view.tiebreak.id } : { kind: 'next-decision' };
    const updated = advanceCareerPlayedLeague(active, clubs, action);
    expect(updated).not.toBe(active);
    if (next) expect(readPendingPlayedLeague(updated)?.minutesPlayed).toBe(view.minutesPlayed);
    active = updated;
  }
  const end = readPendingPlayedLeague(active)!;
  expect(end).toMatchObject({ roundsPlayed: 46, ownPlace: 6, championshipPlayoff: { nextOwn: null, winner: 'Wolves' } });
  expect(end.championshipPlayoff!.playerTotals.apps).toBeGreaterThan(0);
  expect(end.championshipPlayoff!.fixtures.flatMap(match => match.player ? [match.player.minutes] : [])).toEqual([90, 90, 90, 120]);
  expect(end.championshipPlayoff!.playerParticipation).toEqual({ starts: 4, minutes: 390 });
  expectPlayoffParticipation(end, false);
  const leagueMinutes = active.pendingPlayedLeague!.ledger.rounds.reduce((total, { appearance }) =>
    total + (appearance ? appearance.offAt - appearance.onAt : 0), 0);
  expect(end.minutesPlayed).toBe(leagueMinutes);
  expect(leagueMinutes).toBeGreaterThan(0);
  const continued = seeded(972, () => {
    const finished = advanceCareerPlayedLeague(active, clubs, { kind: 'finish' });
    const savedBytes = serializeSoccerCareerSave(finished, 1);
    const reloaded = parseSoccerCareerSave(savedBytes);
    expect(isSoccerCareerSave(reloaded)).toBe(true);
    let state = reloaded as CareerState;
    const row = state.seasons.at(-1)!;
    const archivedView = readCareerPlayedLeagueView(row)!;
    expect(archivedView).toMatchObject({
      minutesPlayed: leagueMinutes, stats: { starts: end.stats.starts },
      championshipPlayoff: { winner: 'Wolves', playerParticipation: { starts: 4, minutes: 390 } },
    });
    expectPlayoffParticipation(archivedView, true);
    expect(serializeSoccerCareerSave(state, 1)).toBe(savedBytes);
    const incomplete = { ...row, playedChampionshipPlayoff: row.playedChampionshipPlayoff!.slice(0, -1) };
    expect(readCareerPlayedLeagueView(incomplete)).toBeNull();
    expect(state.leagueWorld?.movements).toContainEqual({ club: 'Wolves', from: 'Championship', to: 'Premier League', kind: 'promoted' });
    const proceed: Partial<Record<CareerState['phase'], (current: CareerState) => CareerState>> = {
      newspaper: dismissNewspaper, season_summary: current => dismissSummary(current, clubs),
      rehab_choice: current => applyRehabChoice(current, 1, clubs), transfer_window: stayAtClub,
      ballon_dor: current => dismissBallonDor(current, clubs), world_cup: current => dismissWorldCup(current, clubs),
      international_debut: current => dismissDebut(current, clubs), rivalry_event: current => dismissRivalryEvent(current, clubs),
      random_events: current => applyEventChoice(current, -1, clubs), social_media_action: current => dismissSocialMediaPhase(current, clubs),
      moral_dilemma: current => dismissMoralDilemma(current, clubs), red_card_appeal_result: current => dismissAppealResult(current, clubs),
    };
    for (let step = 0; step < 15 && state.phase !== 'playing'; step++) {
      const action = proceed[state.phase];
      expect(action, state.phase).toBeDefined();
      state = action!(state);
    }
    return state;
  });
  expect(continued).toMatchObject({ phase: 'playing', currentClub: 'Wolves' });
  expect(playedLeagueOffer(continued, clubs)).toEqual({ league: 'Premier League', roundCount: 38 });
  const next = seeded(1388345438, () => advanceProSeason(continued, clubs, false, false, false, true));
  expect(readPendingPlayedLeague(next)).toMatchObject({ league: 'Premier League', year: 2027, club: 'Wolves', totalRounds: 38 });
});
