import { afterEach, expect, it, vi } from 'vitest';
import {
  acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, domesticFinalView,
  FALLBACK_CLUBS as clubs, getCareerTotals, initCareer, readCareerPlayedLeague, readPendingPlayedLeague, type CareerState,
} from '@/lib/soccerCareerEngine';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { readDomesticFinal, type DomesticAction } from '@/lib/soccerCareerDomesticFinal';
import { playedLeagueStats } from '@/lib/soccerCareerPlayedLeague';
import { recordedClubGoals } from '@/lib/soccerCareerClubGoals';
import { clubCampaignAssistLimit, savedClubCampaignAssists, savedClubCampaignScoring } from '@/lib/soccerSeasonCompetitions';

afterEach(() => { vi.restoreAllMocks(); });

function seeded<T>(value: number, run: () => T): T {
  const original = Math.random;
  Math.random = () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
  try { return run(); } finally { Math.random = original; }
}

function reload(career: CareerState) {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(career, 1));
  if (!isSoccerCareerSave(saved)) throw Error('Save rejected after a final action');
  return saved as CareerState;
}

function closingDay(seed: number) {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-10-31T12:00:00Z'));
  const stats = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
  const youth = seeded(2311597295, () => initCareer('Alex', 'Germany', 'CM', '2020s', stats, 76, 2026, clubs, null, 88, null, null, 'Bayern Munich'));
  const offers = seeded(12309, () => advanceYouthYear(youth, clubs));
  const signed = seeded(12310, () => acceptOffer(offers, offers.pendingOffers.find(o => o.club.name === 'Bayern Munich')!));
  let state = seeded(seed, () => advanceProSeason(signed, clubs, true, false, false, true));
  expect(domesticFinalView(state, clubs)).toBeNull();
  for (let n = 0; n < 70; n++) {
    const v = readPendingPlayedLeague(state)!;
    if (v.state === 'finished') return reload(state);
    state = advanceCareerPlayedLeague(state, clubs,
      v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
        : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' }
          : v.tiebreak ? { kind: 'tiebreak', id: v.tiebreak.id } : { kind: 'next-decision' });
  }
  throw Error('League did not finish');
}

function act(c: CareerState, action: DomesticAction) {
  const next = seeded(11356, () => advanceCareerPlayedLeague(c, clubs, action));
  expect(next).not.toBe(c);
  const resumed = reload(next);
  expect(advanceCareerPlayedLeague(resumed, clubs, action)).toBe(resumed);
  return resumed;
}

function offered(state: CareerState) {
  const view = domesticFinalView(state, clubs);
  if (view?.kind !== 'offer') throw Error('No offer');
  expect(view.cup).toBe('DFB-Pokal');
  return view.fixture;
}

function answer(state: CareerState, choice: 'commit' | 'support') {
  const view = domesticFinalView(state, clubs);
  if (view?.kind !== 'playing' || !view.match.stop) throw Error('Expected a call to play');
  return act(state, { kind: 'cup-call', id: view.match.stop.id, choice });
}

it('a played goal changes the match and season once while the table and appearance budget stay fixed', () => {
  const day = closingDay(1388348217);
  const fixture = offered(day);
  const auto = seeded(11356, () => advanceCareerPlayedLeague(day, clubs, { kind: 'finish' })).seasons.at(-1)!;
  expect(auto.playedDomesticFinal).toBeUndefined();
  const start = act(day, { kind: 'cup-start', fixture });
  const results = (['commit', 'support'] as const).map(choice => {
    const second = answer(answer(start, choice), 'commit');
    const career = act(second, { kind: 'cup-confirm', fixture });
    const season = career.seasons.at(-1)!;
    expect(readCareerPlayedLeague(season)).toEqual(readCareerPlayedLeague(auto));
    expect(season.apps).toBe(auto.apps);
    expect(readDomesticFinal(season)?.mark.minutes).toBe(90);
    const goals = playedLeagueStats(season.playedLeague!)!.goals + readDomesticFinal(season)!.mark.scored;
    const club = season.clubCupRun && savedClubCampaignScoring(season.clubCupRun);
    const recorded = playedLeagueStats(season.playedLeague!)!.assists + readDomesticFinal(season)!.mark.assists;
    const limit = season.assists - recorded;
    expect(clubCampaignAssistLimit(season, 'saved')).toBe(limit);
    expect(clubCampaignAssistLimit({ ...season, leagueApps: season.leagueApps! + 1 }, 'saved')).toBeNull();
    if (club && season.clubCupRun) {
      const before = JSON.stringify(season);
      const run = season.clubCupRun;
      expect(savedClubCampaignAssists(run, season, club)).toBe(run.playerAssists);
      expect(run.playerAssists).toBeLessThanOrEqual(limit);
      expect(savedClubCampaignAssists({ ...run, playerAssists: limit + 1 }, season, club)).toBeNull();
      expect(JSON.stringify(season)).toBe(before);
    }
    expect(recordedClubGoals(career, season)).toBe(Math.max(season.goals, goals + (club?.goals ?? 0)));
    return [season.cupRun!.final!.for, season.cupRun!.final!.against, season.apps, season.goals];
  });
  expect(results).toEqual([[4, 1, 38, 6], [3, 1, 38, 5]]);
});

it('a saved shootout changes the cup winner and Supercup route, never player totals or the league', () => {
  const day = closingDay(1388356951);
  const fixture = offered(day);
  const normal = JSON.stringify(day);
  const start = act(day, { kind: 'cup-start', fixture });
  expect(advanceCareerPlayedLeague(start, clubs, { kind: 'finish' })).toBe(start);
  expect(advanceCareerPlayedLeague(start, clubs, { kind: 'cup-confirm', fixture })).toBe(start);
  const second = answer(answer(start, 'commit'), 'commit');
  const extra = act(second, { kind: 'cup-extra', fixture });
  const spot = answer(extra, 'commit');
  const damaged = reload(spot);
  damaged.pendingPlayedLeague!.cupLive!.game.calls.pop();
  expect(readPendingPlayedLeague(damaged)).toBeNull();
  expect(advanceCareerPlayedLeague(damaged, clubs, { kind: 'finish' })).toBe(damaged);
  const runs = (['left', 'centre'] as const).map(aim => {
    const kicks = act(spot, { kind: 'cup-kick', fixture, aim });
    expect(advanceCareerPlayedLeague(kicks, clubs, { kind: 'cup-confirm', fixture: 'stale' })).toBe(kicks);
    const career = act(kicks, { kind: 'cup-confirm', fixture });
    const season = career.seasons.at(-1)!;
    const win = aim === 'centre';
    expect(readCareerPlayedLeague(season)).toEqual(day.pendingPlayedLeague!.ledger);
    expect(season.cupRun!.final).toEqual({ for: 2, against: 2, legs: 1, scored: true, decidedBy: 'penalties',
      pensFor: win ? 8 : 2, pensAgainst: win ? 7 : 4 });
    expect(readDomesticFinal(season)?.mark).toMatchObject({ minutes: 120, scored: 2, assists: 0 });
    expect(getCareerTotals([season])).toMatchObject({ domesticCups: Number(win), goals: 7, apps: 37, assists: 4 });
    const winner = win ? 'Bayern Munich' : 'Dortmund';
    expect(career.phone?.world?.cups?.Bundesliga).toBe(winner);
    expect(career.events.some(e => e.includes('Won the DFB-Pokal'))).toBe(win);
    expect(career.germanSupercupQualification).toMatchObject({ status: 'ready', cupWinner: winner,
      entrants: [{ club: 'Bayern Munich', via: 'league-winner' }, { club: 'Dortmund', via: win ? 'league-runner-up' : 'dfb-pokal-winner' }] });
    return career;
  });
  expect(runs[0].phone?.world?.leagues).toEqual(runs[1].phone?.world?.leagues);
  expect(runs[0].phone?.world?.moves).toEqual(runs[1].phone?.world?.moves);
  expect(JSON.stringify(day)).toEqual(normal);
});
