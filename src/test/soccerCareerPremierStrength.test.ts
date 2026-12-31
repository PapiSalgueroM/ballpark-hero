import { describe, expect, it, vi } from 'vitest';
import { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';
import { PLAYED_PREMIER_SCORING_2026_V2, advancePlayedLeague, openPlayedLeague, playedLeagueView, readPlayedLeague, type PlayedLeagueInput } from '@/lib/soccerCareerPlayedLeague';
import { PREMIER_CLOCK_V2 } from '@/lib/soccerCareerPremierMatchClock';
import { PREMIER_STRENGTH_V1, capturePremierStrength, premierMatchRates, premierClubEstimates } from '@/lib/soccerCareerPremierStrength';
import { FALLBACK_CLUBS, acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, initCareer, readCareerPlayedLeague, readPendingPlayedLeague } from '@/lib/soccerCareerEngine';
import { CHAMPIONSHIP_PROMOTION_2026, readPromotionReceipt } from '@/lib/soccerCareerChampionshipPromotion';
import { finishLeagueWorld, leagueWorldForYear } from '@/lib/soccerCareerLeagueWorld';
import { PLAYED_LEAGUE_PREPARATION } from '@/lib/soccerCareerMatchPreparation';

const members = PREMIER_FIXTURES_2026.clubs.map((club, index) => ({ club, strength: 52 + index }));
const indexOf = (club: string) => members.findIndex(member => member.club === club);
const input: PlayedLeagueInput = {
  league: 'Premier League', year: 2026, club: 'Arsenal', members, seed: 41, scoring: PLAYED_PREMIER_SCORING_2026_V2,
  player: { position: 'CM', goalShare: 0.2, assistShare: 0.2, appearances: Array(38).fill(null) },
};

describe('pinned Premier League club estimates', () => {
  it('captures bounded strengths independently of the match seed and shows verified and promoted provenance', () => {
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('global RNG'); });
    try {
      const strength = capturePremierStrength(members, 2026, 41);
      expect(strength?.version).toBe(PREMIER_STRENGTH_V1);
      expect(strength).toEqual(capturePremierStrength(members, 2026, 41));
      expect(strength).not.toEqual(capturePremierStrength(members, 2027, 41));
      expect(capturePremierStrength(members, 2025, 41)).toBeNull();
      const estimates = premierClubEstimates(strength!, members);
      expect(estimates.find(row => row.club === 'Arsenal')?.basis).toBe('prior-results');
      expect(estimates.filter(row => row.basis === 'prior-results')).toHaveLength(17);
      for (const club of ['Coventry City', 'Ipswich Town', 'Hull City']) expect(estimates.find(row => row.club === club)?.basis).toBe('promoted');
      const moved = capturePremierStrength(members, 2029, 41, ['Arsenal']);
      expect(premierClubEstimates(moved!, members)[indexOf('Arsenal')].basis).toBe('promoted');
      const next = capturePremierStrength(members, 2029, 41);
      expect(premierClubEstimates(next!, members)[indexOf('Coventry City')].basis).toBe('league-baseline');
    } finally {
      spy.mockRestore();
    }
  });

  it('uses both sides of the matchup and keeps the league schedule near its existing scoring rate', () => {
    const strength = capturePremierStrength(members, 2026, 41)!;
    const before = premierMatchRates(strength, 0, 1);
    const tougherDefense = structuredClone(strength);
    tougherDefense.clubs[1][1] -= 350;
    expect(premierMatchRates(tougherDefense, 0, 1)[0]).toBeLessThan(before[0]);
    const strongerAttack = structuredClone(strength);
    strongerAttack.clubs[0][0] += 350;
    expect(premierMatchRates(strongerAttack, 0, 1)[0]).toBeGreaterThan(before[0]);
    const rates = members.flatMap((_, home) => members.flatMap((__, away) => home === away ? [] : [premierMatchRates(strength, home, away)]));
    expect(rates).toHaveLength(380);
    const mean = (index: 0 | 1) => rates.reduce((sum, values) => sum + values[index], 0) / rates.length;
    expect(mean(0)).toBeCloseTo(1.525, 2);
    expect(mean(1)).toBeCloseTo(1.315, 2);
  });

  it('changes scoring on the same fixture RNG edition and preserves a saved match and team estimates on reload', () => {
    const strength = capturePremierStrength(members, 2026, 41)!;
    const old = openPlayedLeague(input)!;
    const opened = openPlayedLeague({ ...input, strength })!;
    expect(old.edition).toBe(opened.edition);
    expect(playedLeagueView(old)?.clubEstimates).toBeUndefined();
    expect(opened.strengthSeal).toBeTruthy();
    let a = old;
    let b = opened;
    for (let round = 0; round < 12; round++) {
      a = advancePlayedLeague(a);
      b = advancePlayedLeague(b);
    }
    expect(b.rounds.flatMap(round => round.scores)).not.toEqual(a.rounds.flatMap(round => round.scores));
    const saved = JSON.parse(JSON.stringify(b));
    expect(readPlayedLeague(saved)).toEqual(b);
    const comparison = playedLeagueView(saved)?.clubEstimates;
    expect(comparison?.own.club).toBe('Arsenal');
    expect(comparison?.opponent?.club).toBeTruthy();
    const altered = structuredClone(saved);
    altered.strength.clubs[0][0]++;
    expect(readPlayedLeague(altered)).toBeNull();
    expect(openPlayedLeague({ ...input, strength, scoring: undefined })).toBeNull();
  });

  it('changes only the saved clock and its seal before the first kick', () => {
    const strength = capturePremierStrength(members, 2026, 41)!;
    const old = openPlayedLeague({ ...input, strength })!;
    const next = openPlayedLeague({ ...input, strength, premierClock: PREMIER_CLOCK_V2 })!;
    expect(next.strengthSeal).not.toEqual(old.strengthSeal);
    expect({ ...old, premierClock: PREMIER_CLOCK_V2, strengthSeal: next.strengthSeal }).toEqual(next);
    expect(openPlayedLeague({ ...input, premierClock: PREMIER_CLOCK_V2 })).toBeNull();
    expect(readPlayedLeague({ ...old, premierClock: PREMIER_CLOCK_V2 })).toBeNull();
    expect(readPlayedLeague({ ...next, premierClock: 'unknown' })).toBeNull();
    expect(readPlayedLeague({ ...next, premierClock: undefined })).toBeNull();
    let a = old, b = next;
    for (let round = 0; round < 38; round++) {
      a = advancePlayedLeague(a);
      b = advancePlayedLeague(b);
    }
    const firstHalf = (s: typeof a) => s.rounds.map(row => row.goals.filter(g => g.minute <= 45));
    expect(firstHalf(a)).toEqual(firstHalf(b));
    expect(b.rounds).not.toEqual(a.rounds);
    for (const league of [a, b]) expect(readPlayedLeague(JSON.parse(JSON.stringify(league)))).toEqual(league);
  });

  it.each([undefined, PREMIER_CLOCK_V2] as const)('uses the actual eighth-place Championship winner as a promoted club on the next League matchday (clock %s)', clock => {
    const seeded = <T,>(seed: number, action: () => T) => {
      const random = vi.spyOn(Math, 'random').mockImplementation(() => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000));
      try { return action(); } finally { random.mockRestore(); }
    };
    const clubs = FALLBACK_CLUBS;
    const skills = { pace: 76, shooting: 76, passing: 76, dribbling: 76, defending: 76, physical: 76, reflexes: 76 };
    const youth = seeded(2311597295, () => initCareer('League Strength Audit', 'England', 'CM', '2020s', skills, 76, 2026, clubs, null, 88, null, null, 'Chelsea'));
    const offered = seeded(12309, () => advanceYouthYear(youth, clubs));
    const offer = offered.pendingOffers.find(one => one.club.name === 'Chelsea')!;
    expect(offer).toBeTruthy();
    const career = seeded(12310, () => acceptOffer(offered, offer));
    career.championshipPromotionRules = CHAMPIONSHIP_PROMOTION_2026;
    career.playedPremierStrength = PREMIER_STRENGTH_V1;
    if (clock) career.playedPremierClock = clock;
    career.playedLeaguePreparation = PLAYED_LEAGUE_PREPARATION;
    career.playedLeagueScoring = PLAYED_PREMIER_SCORING_2026_V2;
    career.playedLeagueCareer = true;
    const world = leagueWorldForYear(career, clubs, 2027)!;
    const upper = world.leagues['Premier League'].filter(club => club !== 'Chelsea');
    upper.unshift('Chelsea');
    let found = '';
    for (let index = 0; index < 160 && !found; index++) {
      const next = finishLeagueWorld(world, `Promotion to strength ${index}`, clubs, { league: 'Premier League', order: upper });
      const result = readPromotionReceipt(next.englishPromotion, 2027)!;
      const winner = result.playoffs.ties.at(-1)?.winner;
      if (winner !== result.seeds[5]) continue;
      found = winner;
      career.leagueWorld = next;
    }
    expect(found).toBeTruthy();
    const season = seeded(1388345438, () => advanceProSeason(career, clubs, true, false, false, true));
    const opened = season.pendingPlayedLeague?.ledger!;
    expect(opened.year).toBe(2028);
    expect(opened.premierClock).toBe(clock);
    expect(opened.members.map(member => member.club)).toEqual(career.leagueWorld!.leagues['Premier League']);
    const reopened = readPendingPlayedLeague(JSON.parse(JSON.stringify(season)));
    expect(reopened?.clubEstimates?.own).toBeTruthy();
    const promoted = career.leagueWorld!.movements.filter(move => move.to === 'Premier League');
    expect(promoted).toHaveLength(3);
    expect(promoted.some(move => move.club === found)).toBe(true);
    for (const incoming of promoted) {
      expect(premierClubEstimates(opened.strength!, opened.members).find(row => row.club === incoming.club)?.basis).toBe('promoted');
    }
    const altered = structuredClone(season);
    altered.pendingPlayedLeague!.ledger.strengthSeal = 'changed';
    expect(readPendingPlayedLeague(altered)).toBeNull();
    let played = season;
    for (let step = 0; step < 20 && played.pendingPlayedLeague; step++) {
      const view = readPendingPlayedLeague(played)!;
      played = seeded(7012 + step, () => advanceCareerPlayedLeague(played, clubs,
        view.pending ? { kind: 'goal', id: view.pending.id, choice: 'fast' }
          : view.tiebreak ? { kind: 'tiebreak', id: view.tiebreak.id }
            : view.state === 'finished' ? { kind: 'finish' } : { kind: 'next-decision' }));
    }
    const archive = played.seasons.find(row => row.playedLeague)!;
    expect(readCareerPlayedLeague(archive)?.strengthSeal).toBe(opened.strengthSeal);
    expect(readCareerPlayedLeague(archive)?.premierClock).toBe(clock);
    const swapped = structuredClone(archive);
    swapped.playedLeague!.premierClock = clock ? undefined : PREMIER_CLOCK_V2;
    expect(readCareerPlayedLeague(swapped)).toBeNull();
    const missing = structuredClone(archive);
    delete missing.playedLeague!.strength;
    delete missing.playedLeague!.strengthSeal;
    expect(readCareerPlayedLeague(missing)).toBeNull();
  });
});
