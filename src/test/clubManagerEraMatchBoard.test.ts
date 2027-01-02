import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  autoPickXI, beginLeagueCoachSeason, clubDefFor, ensureAllEraRosters, eraClubDefFor, FORMATIONS,
  leaguePosition, loadCareer, playNextEntry, pressPatience, registerLeagueOverrides, seasonExpectation,
  startCareer, trimCareer, wageBill, wageCapOf, withUpcomingMatchAvailability, type CareerState,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { keyedRng } from '@/lib/keyedRng';

beforeAll(async () => { await ensureAllEraRosters(); });
afterEach(() => {
  vi.restoreAllMocks();
  registerLeagueOverrides(null);
});

function seed() {
  let tick = Date.UTC(2026, 7, 1);
  vi.spyOn(Date, 'now').mockImplementation(() => tick++);
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('era-board-pair'));
}
function reload(s: CareerState) {
  const next = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(next).toBeTruthy();
  expect(next.eraMatchBoard).toBe(s.eraMatchBoard);
  return next;
}
function begin(club: string, era: string, modernLookup = false) {
  seed();
  return beginLeagueCoachSeason(startCareer(club, era, undefined, undefined, undefined, undefined, {
    ...CAREER_RULES, ...(modernLookup ? { eraMatchBoard: undefined } : {}),
  }));
}

function firstLeagueResult(initial: CareerState) {
  let s = reload(initial);
  for (let i = 0; i < 10; i++) {
    const mood = s.press?.mood ?? 50;
    const xiIds = autoPickXI(withUpcomingMatchAvailability(s).squad, FORMATIONS[s.formationIndex], true);
    const turn = playNextEntry({ ...s, xiIds }, { skipHalftime: true });
    expect(turn.blocked).toBeUndefined();
    s = turn.state;
    const last = s.resultLog.at(-1);
    if (!turn.report || !last || last.competition !== 'league') continue;
    expect(wageBill(s)).toBeLessThanOrEqual(wageCapOf(s));
    const definition = s.eraMatchBoard === 1 ? eraClubDefFor(s.clubName, s.eraId, s) : clubDefFor(s.clubName);
    const position = leaguePosition(s);
    const rank = seasonExpectation(s, definition);
    const result = last.res === 'W' ? 4 : last.res === 'D' ? 0.5 : -4.5;
    const raw = result + Math.min(2, Math.max(-2, (rank - position) * 0.25));
    const patience = [0, 1.3, 1.15, 1, 0.85][definition.tier];
    const swing = Math.round((raw < 0 ? raw * patience * pressPatience(mood) : raw) * 10) / 10;
    expect(turn.report.confidenceDelta).toBe(swing);
    expect(reload(s).boardConfidence).toBe(s.boardConfidence);
    return { rank, tier: definition.tier, opponent: last.opp, score: last.score, position, swing };
  }
  throw Error('No league result');
}

it.each([
  ['Norwich City', 19, 4, 9, 4], ['Aston Villa', 13, 3, 9, 2], ['West Brom', 17, 3, 15, 4],
] as const)('uses the agreed 2015 definition for %s and keeps earlier worlds on their rules', (club, rank, tier, oldRank, oldTier) => {
  const old = begin(club, 'era2015', true);
  expect(old.eraMatchBoard).toBeUndefined();
  const legacy = firstLeagueResult(old);
  expect(legacy).toMatchObject({ rank: oldRank, tier: oldTier });
  const fresh = begin(club, 'era2015');
  expect(fresh.eraMatchBoard).toBe(1);
  const result = firstLeagueResult(fresh);
  expect(result).toMatchObject({ rank, tier, opponent: legacy.opponent, score: legacy.score, position: legacy.position });
  expect(reload(old).eraMatchBoard).toBeUndefined();
});

it.each(['era2005', 'era2010', 'era2020'])('keeps the selected year through the match and the next load in %s', era => {
  const s = begin('Everton', era);
  expect(s.eraMatchBoard).toBe(1);
  firstLeagueResult(s);
});

it('keeps modern and daily starts unchanged and rejects an unsupported edition', () => {
  const current = begin('Everton', 'now');
  expect(reload(current).eraMatchBoard).toBeUndefined();
  const daily = startCareer('Everton', 'era2015', undefined, undefined, undefined, undefined,
    { noWorldComps: true, eraMatchBoard: 1 });
  expect(daily.eraMatchBoard).toBeUndefined();
  const historic = begin('Everton', 'era2015');
  for (const damaged of [{ ...trimCareer(historic), eraMatchBoard: 2 }, { ...trimCareer(current), eraMatchBoard: 1 }]) {
    expect(loadCareer(JSON.stringify(damaged))).toBeNull();
  }
});

it.each([true, false])('carries the world rule through a job change, legacy %s', old => {
  const start = begin('Everton', 'era2015', old);
  const appointment = { ...start, jobHunt: {
    open: { club: 'Norwich City', league: 'premier2015', tier: 4 as const, season: 1,
      week: start.week, matchesLeft: 0, roll: 0, status: 'accepted' as const },
    cooldowns: [], sentSeason: 1, sent: 1, summerMove: null,
  } };
  const joined = joinClubNow(appointment)!;
  expect(joined.clubName).toBe('Norwich City');
  expect(reload(joined).eraMatchBoard).toBe(old ? undefined : 1);
});
