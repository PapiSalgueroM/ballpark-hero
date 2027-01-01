import { afterEach, expect, it, vi } from 'vitest';
import { deriveSeason, disagreements } from '@/lib/season/core';
import { SOCCER, buildSoccerSeasonCtx } from '@/lib/season/soccer';
import { historicalLaLigaMembers } from '@/lib/soccerCareerHistoricalLaLiga';
import { advancePlayedLeague, openPlayedLeague, playedLeagueView, readPlayedLeague,
  type PlayedLeagueInput } from '@/lib/soccerCareerPlayedLeague';
import { completedDiscipline, emptyDiscipline, settleSpanishCards, spanishCardPlan, validSpanishRules,
  type PersonalCard, type SpanishCardRules } from '@/lib/soccerCareerSpanishDiscipline';
import { savedSeasonAvailability } from '@/lib/soccerCareerSeasonHistory';
import { matchMark } from '@/lib/soccerCareerLiveMatch';
import { advanceProSeason, acceptOffer, initCareer, FALLBACK_CLUBS, type CareerState, type SeasonRecord } from '@/lib/soccerCareerEngine';

afterEach(() => vi.restoreAllMocks());

const club = 'Real Madrid';
const opening = (seed = 553): PlayedLeagueInput => ({
  league: 'La Liga', club, year: 2024, seed, spanishCalendar: 'laliga-v1', spanishShots: 'laliga-1',
  members: historicalLaLigaMembers(2024, club)!.map(name => ({ club: name, strength: 70 })),
  player: { position: 'CB', goalShare: .05, assistShare: .06, appearances: Array(38).fill({ onAt: 1, offAt: 91 }) },
  spanishDiscipline: { v: 1 },
});
const yell: PersonalCard = { minute: 9, kind: 'yellow' };
const double: PersonalCard[] = [yell, { minute: 54, kind: 'second-yellow' }];
const four = { ...emptyDiscipline(), yellowCards: 4, cycle: 4 };

it('counts cards only from their own minute, without charging the second yellow twice', () => {
  const played = { position: 'CB', goals: [], plays: [], home: true, appearance: { onAt: 1, offAt: 55 },
    personalDiscipline: { yellowsBefore: 4, cards: double } };
  expect(matchMark(played, 8)).toMatchObject({ value: 6 });
  expect(matchMark(played, 8)).not.toHaveProperty('discipline');
  expect(matchMark(played, 9)).toMatchObject({ value: 5.7, discipline: -3 });
  expect(matchMark(played, 53)).toMatchObject({ value: 5.8, discipline: -3 });
  expect(matchMark(played, 54)).toMatchObject({ value: 4.3, discipline: -18, minutes: 54 });
  expect(matchMark(played, 90)).toEqual(matchMark(played, 54));
  expect(matchMark({ ...played, appearance: null }, 90)).toBeNull();
});

it('preserves four cautions through a double booking, its one-game ban and the next five-card cycle', () => {
  const out = settleSpanishCards(four, { yellowsBefore: 4, cards: double }, false);
  expect(out).toEqual({ ban: 'second-yellow', after: { yellowCards: 6, redCards: 1, cycle: 4, suspensions: 0 } });
  const served = settleSpanishCards(out.after, { yellowsBefore: 4, cards: [], suspended: out.ban }, false);
  expect(served).toEqual({ ban: undefined, after: { ...out.after, suspensions: 1 } });
  const fifth = settleSpanishCards(served.after, { yellowsBefore: 4, cards: [yell], back: true }, false);
  expect(fifth).toEqual({ ban: 'five-yellows', after: { yellowCards: 7, redCards: 1, cycle: 0, suspensions: 1 } });
  expect(four.cycle).toBe(4);
});

it('waives only the last-day fifth yellow, leaving both types of dismissal in force', () => {
  const last = (cards: PersonalCard[]) => settleSpanishCards(four, { yellowsBefore: 4, cards }, true);
  expect(last([yell])).toEqual({ ban: undefined, after: { ...four, yellowCards: 5, cycle: 0 } });
  expect(last(double).ban).toBe('second-yellow');
  expect(last([{ minute: 90, kind: 'red' }]).ban).toBe('red');
});

it('keeps the original schedule, score draw, opponent and future weeks independent of card visibility', () => {
  const input = opening();
  const old = openPlayedLeague({ ...input, spanishDiscipline: undefined })!;
  const fresh = openPlayedLeague(input)!;
  expect(fresh.edition).toBe(old.edition);
  expect(spanishCardPlan(old)).toBeUndefined();
  expect(readPlayedLeague(JSON.parse(JSON.stringify(old)))).toEqual(old);
  const initial = playedLeagueView(fresh)!;
  expect(initial.nextOwn?.personalDiscipline).toEqual({ cards: [], yellowsBefore: 0 });
  const reports = initial.rounds.flatMap(r => r.matches.filter(m => m.personalDiscipline));
  expect(reports).toEqual([initial.nextOwn]);
  const one = advancePlayedLeague(fresh);
  expect(one.rounds[0].scores).toEqual(advancePlayedLeague(old).rounds[0].scores);
  expect(completedDiscipline(one)).toEqual({ ...emptyDiscipline(), redCards: 1 });
  expect(completedDiscipline(fresh)).toEqual(emptyDiscipline());
  expect(JSON.stringify(one)).not.toContain('personalDiscipline');
});

it('rejects a longer shift, post-red credit, substituted rules, missing seal and a forged suspended appearance', () => {
  const one = advancePlayedLeague(openPlayedLeague(opening())!);
  const row = one.rounds[0];
  expect(row.appearance).toEqual({ onAt: 1, offAt: 36 });
  const replay = (change: object) => readPlayedLeague(JSON.parse(JSON.stringify({ ...one, ...change })));
  expect(replay({})).toEqual(one);
  expect(replay({ rounds: [{ ...row, appearance: { ...row.appearance, offAt: 91 } }] })).toBeNull();
  expect(replay({ rounds: [{ ...row, goals: [{ ...row.goals[0], credit: 'assist' }, ...row.goals.slice(1)] }] })).toBeNull();
  expect(replay({ spanishDiscipline: { v: 1, captain: 'rally' } })).toBeNull();
  expect(replay({ spanishDisciplineSeal: undefined })).toBeNull();
  expect(replay({ spanishDiscipline: undefined })).toBeNull();
  const two = advancePlayedLeague(one);
  expect(two.rounds[1].appearance).toBeNull();
  expect(replay({ rounds: [row, { ...two.rounds[1], appearance: { onAt: 1, offAt: 91 } }] })).toBeNull();
  expect(completedDiscipline(two)).toEqual({ ...emptyDiscipline(), redCards: 1, suspensions: 1 });
});

it('gates the edition, league, carried reason and captain choice on saved input', () => {
  expect(openPlayedLeague({ ...opening(), spanishShots: undefined })).toBeNull();
  expect(validSpanishRules({ v: 1 }, 'La Liga', 2023)).toBe(false);
  expect(validSpanishRules({ v: 1 }, 'Ligue 1', 2025)).toBe(false);
  expect(validSpanishRules({ v: 1 }, 'Segunda Division', 2026)).toBe(false);
  for (const invalid of [null, { v: 2 }, { v: 1, openingBan: 'five-yellows' }, { v: 1, captain: false }, { v: 1, extra: 1 }]) {
    expect(openPlayedLeague({ ...opening(), spanishDiscipline: invalid as SpanishCardRules })).toBeNull();
  }
  expect(validSpanishRules({ v: 1, openingBan: 'red', captain: false } as unknown as SpanishCardRules, 'Segunda Division', 2026)).toBe(false);
});

it('counts a carried suspension once even if the first game was already unavailable', () => {
  const input = opening();
  const player = { ...input.player, appearances: [null, ...input.player.appearances.slice(1)] };
  const league = openPlayedLeague({ ...input, player, spanishDiscipline: { v: 1, openingBan: 'second-yellow' } })!;
  const plan = spanishCardPlan(league)!;
  expect(plan[0]).toMatchObject({ appearance: null, report: { suspended: 'second-yellow', cards: [] }, after: { suspensions: 1 } });
  expect(plan[1].report.back).toBe(true);
  expect(plan[1].report.suspended).toBeUndefined();
  expect(plan[2].report.back).toBeUndefined();
});

it('adds league and other served bans in saved history without inventing an old count', () => {
  const bans = (raw: Partial<SeasonRecord>) => savedSeasonAvailability(raw as SeasonRecord).suspensionMatches;
  expect(bans({})).toBeNull();
  expect(bans({ suspensionMatches: 3 })).toBe(3);
  expect(bans({ leagueSuspensions: 1 })).toBe(1);
  expect(bans({ suspensionMatches: 3, leagueSuspensions: 2 })).toBe(5);
  expect(bans({ suspensionMatches: 3, leagueSuspensions: -1 })).toBe(3);
});

it.each([false, true])('rejects an invented red, then replays a recorded opener alongside two club bans, severe injury %s', severe => {
  vi.spyOn(Math, 'random').mockReturnValue(severe ? 0.01 : 0.7);
  const skills = { pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90, reflexes: 90 };
  const initial = initCareer('Madrid Review', 'Brazil', 'ST', '2020s', skills, 90, 2025, FALLBACK_CLUBS, null, 99);
  const signed = acceptOffer(initial, { club: FALLBACK_CLUBS.find(c => c.name === club)!, contractYears: 5, wage: 400000, transferFee: 0 });
  const state = advanceProSeason({ ...signed, phase: 'playing', age: 25, rival: null, spanishDiscipline: 1,
    spanishMatchStats: 1, pendingSpanishDismissal: 'red', pendingSuspensionMatches: 2 }, FALLBACK_CLUBS, true, false, false, severe);
  expect(state.pendingSpanishDismissal).toBeUndefined();
  expect(state.pendingSuspensionMatches).toBeUndefined();
  const actual = state.seasons.at(-1)!;
  expect(actual.leagueSuspensions).toBeUndefined();
  const season = { ...actual, leagueSuspensions: 1, apps: actual.apps - 1, leagueApps: actual.leagueApps! - 1 };
  expect(season).toMatchObject({ leagueSuspensions: 1, suspensionMatches: 2, injurySevere: severe });
  expect(season.playedLeague).toBeUndefined();
  const ctx = buildSoccerSeasonCtx(state, FALLBACK_CLUBS, season);
  const replay = deriveSeason(SOCCER, season, ctx)!;
  expect(disagreements(SOCCER, season, ctx, replay)).toEqual([]);
  expect(replay.games.filter(g => !g.fixed).slice(0, 3).map(g => g.why)).toEqual(['suspended', 'suspended', 'suspended']);
  expect(savedSeasonAvailability(season).suspensionMatches).toBe(3);
});

it('reserves the opening day before placing a played derby, preserving both its results and the old fixture draw', () => {
  const row: SeasonRecord = {
    club: 'Barcelona', clubCountry: 'Spain', clubTier: 1, year: 2026, type: 'playing', age: 25,
    apps: 37, leagueApps: 34, goals: 10, assists: 5, rating: 7.2, cleanSheets: 0, yellowCards: 1, redCards: 0,
    injury: null, injuryWeeks: 0, injurySevere: false, leagueTitle: false, domesticCup: false,
    championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: null, intApps: 0, intGoals: 0,
    intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
    derbies: [{ rival: club, name: 'El Clasico', kind: 'rivalry', meetings: [true, false].map(home =>
      ({ home, gf: 1, ga: 0, goals: 0, played: true })) }],
  };
  const player = { playerName: 'Jose1', position: 'ST', seasons: [row], awards: [] } as unknown as CareerState;
  const ctx = buildSoccerSeasonCtx(player, FALLBACK_CLUBS, row);
  const old = deriveSeason(SOCCER, row, ctx)!;
  expect(old.games[0]).toMatchObject({ fixedKey: club, played: true });
  const updated = { ...row, leagueSuspensions: 1 };
  const replay = deriveSeason(SOCCER, updated, ctx)!;
  expect(replay.games[0]).toMatchObject({ why: 'suspended', played: false });
  expect(replay.games.filter(g => g.fixedKey === club).map(g => [g.played, g.home, g.us, g.them]))
    .toEqual([[true, true, 1, 0], [true, false, 1, 0]]);
  expect(disagreements(SOCCER, updated, ctx, replay)).toEqual([]);
  expect(deriveSeason(SOCCER, row, ctx)).toEqual(old);
});
