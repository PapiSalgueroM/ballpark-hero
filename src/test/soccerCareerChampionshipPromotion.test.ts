import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { FALLBACK_CLUBS, type CareerState, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { CHAMPIONSHIP_PROMOTION_2026, readPromotionReceipt, simulateChampionshipPromotion, type ChampionshipPromotionReceipt } from '@/lib/soccerCareerChampionshipPromotion';
import { finishLeagueWorld, leagueWorldOrder, leagueWorldZone, prepareLeagueWorld, readChampionshipPromotion, recordLeagueWorldSeason, settleLeagueWorld } from '@/lib/soccerCareerLeagueWorld';
import { buildSoccerSeasonCtx, SOCCER } from '@/lib/season/soccer';
import { deriveSeason, tableAt } from '@/lib/season/core';

const clubs = Array.from({ length: 24 }, (_, index) => `Club ${index + 1}`);
const [one, two, three, four, five, six, seven, eight] = clubs;
const receipt: ChampionshipPromotionReceipt = {
  rules: CHAMPIONSHIP_PROMOTION_2026,
  season: 2026,
  automatic: [one, two],
  seeds: [three, four, five, six, seven, eight],
  fixtures: [
    { stage: 'eliminator', home: five, away: eight, regulation: [0, 1] },
    { stage: 'eliminator', home: six, away: seven, regulation: [2, 1] },
    { stage: 'semi', leg: 1, home: eight, away: three, regulation: [2, 1] },
    { stage: 'semi', leg: 1, home: six, away: four, regulation: [1, 0] },
    { stage: 'semi', leg: 2, home: three, away: eight, regulation: [1, 0], extraTime: [1, 1], penalties: [4, 5] },
    { stage: 'semi', leg: 2, home: four, away: six, regulation: [1, 1] },
    { stage: 'final', home: eight, away: six, regulation: [0, 0], extraTime: [1, 0] },
  ],
};
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

function example() {
  const saved = JSON.parse(readFileSync('scripts/data/careerLeagueWorldSaves1100.json', 'utf8')).saves.find((s: { id: string }) => s.id === 'ere').state;
  const career: CareerState = {
    ...saved, currentClub: 'Middlesbrough', currentLeague: 'Championship', currentClubCountry: 'England',
    leagueWorld: undefined, championshipPromotionRules: CHAMPIONSHIP_PROMOTION_2026, phone: undefined, seasons: [], awards: [], events: [],
  };
  prepareLeagueWorld(career, FALLBACK_CLUBS, 2026);
  const row: SeasonRecord = {
    year: 2026, age: 24, club: career.currentClub, clubCountry: 'England', clubTier: career.currentClubTier,
    apps: 30, leagueApps: 28, goals: 5, assists: 4, cleanSheets: 0, yellowCards: 2, redCards: 0, rating: 6.9,
    leagueTitle: false, leagueFinish: 8, leagueSize: 24, domesticCup: false, championsLeague: false,
    worldCup: false, ballonDor: false, ballonDorRank: null, type: 'playing',
    intApps: 0, intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
  };
  return { career, row };
}

describe('Championship 2026/27 six-team promotion', () => {
  it('reseeds after an upset, plays extra time when only away goals differ and settles Wembley', () => {
    const decoded = readPromotionReceipt(receipt, 2026);
    expect(decoded?.automatic).toEqual([one, two]);
    expect(decoded?.playoffs.ties.filter(tie => tie.stage === 'semi').map(tie => [tie.home, tie.away, tie.winner]))
      .toEqual([[eight, three, eight], [six, four, six]]);
    expect(decoded?.playoffs.ties[2]).toMatchObject({ homeGoals: 3, awayGoals: 3, aet: true, pens: true });
    expect(decoded?.playoffs.ties[4]).toMatchObject({ stage: 'final', winner: eight, aet: true });
  });

  it('discards impossible fixtures and corrupt score receipts', () => {
    const invalid = [
      { ...receipt, season: 2025 },
      { ...receipt, automatic: [one, eight] },
      { ...receipt, fixtures: receipt.fixtures.slice(0, -1) },
      { ...receipt, fixtures: receipt.fixtures.map((match, index) => index === 4 ? { ...match, penalties: [4, 4] } : match) },
      { ...receipt, fixtures: receipt.fixtures.map((match, index) => index === 4 ? { ...match, penalties: [5, 2] } : match) },
      { ...receipt, fixtures: receipt.fixtures.map((match, index) => index === 0 ? { ...match, regulation: [0, 25] } : match) },
      { ...receipt, fixtures: receipt.fixtures.map((match, index) => index === 0 ? { ...match, extraTime: [1, 0] } : match) },
      { ...receipt, fixtures: receipt.fixtures.map((match, index) => index === 2 ? { ...match, home: six } : match) },
    ];
    for (const item of invalid) expect(readPromotionReceipt(item, 2026)).toBeNull();
    expect(readPromotionReceipt(null, 2026)).toBeNull();
  });

  it('takes two automatic clubs and seven fixtures from a distinct 24-club table without the global RNG', () => {
    const rng = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('global RNG'); });
    try {
      const saved = simulateChampionshipPromotion(clubs, 'seed', 2026);
      expect(saved?.fixtures).toHaveLength(7);
      expect(saved).toEqual(simulateChampionshipPromotion(clubs, 'seed', 2026));
      expect(readPromotionReceipt(clone(saved), 2026)?.playoffs.seeds).toEqual(clubs.slice(2, 8));
      expect(simulateChampionshipPromotion(clubs.slice(0, 23), 'seed', 2026)).toBeNull();
      expect(simulateChampionshipPromotion([one, ...clubs.slice(0, -1)], 'seed', 2026)).toBeNull();
      expect(simulateChampionshipPromotion(clubs, 'seed', 2025)).toBeNull();
    } finally {
      rng.mockRestore();
    }
  });

  it('reopens the bracket and regular-season top eight and moves only the three promoted clubs', () => {
    const { career, row } = example();
    recordLeagueWorldSeason(career, FALLBACK_CLUBS, row);
    const before = clone(career.leagueWorld!);
    settleLeagueWorld(career, FALLBACK_CLUBS, row);
    const saved = readChampionshipPromotion(clone(row));
    expect(saved?.playoffs.seeds[5]).toBe(row.club);
    const winner = saved!.playoffs.ties.at(-1)!.winner;
    expect(row.leagueWorld?.movements?.map(m => m.club)).toEqual([...saved!.automatic, winner]);
    expect(leagueWorldZone(row.leagueWorld!, saved)).toMatchObject({ side: 'top', count: 2, clubs: saved!.automatic });
    expect(career.leagueWorld!.leagues['Premier League']).toContain(winner);
    expect(career.leagueWorld!.leagues.Championship).not.toContain(winner);
    expect(career.leagueWorld!.year).toBe(before.year + 1);
    const replay = deriveSeason(SOCCER, row, buildSoccerSeasonCtx(career, FALLBACK_CLUBS, row));
    expect(replay?.mode).toBe('table');
    expect(tableAt(replay!, 46).slice(0, 8).map(standing => replay!.labels[standing.slot].name)).toEqual([...saved!.automatic, ...saved!.playoffs.seeds]);
    const settled = clone(career.leagueWorld);
    settleLeagueWorld(career, FALLBACK_CLUBS, row);
    expect(career.leagueWorld).toEqual(settled);
    prepareLeagueWorld(career, FALLBACK_CLUBS, 2027);
    expect(career.currentLeague).toBe(winner === row.club ? 'Premier League' : 'Championship');
  });

  it('rejects a valid-looking bracket from another year or one that disagrees with the recorded promotion', () => {
    const { career, row } = example();
    recordLeagueWorldSeason(career, FALLBACK_CLUBS, row);
    settleLeagueWorld(career, FALLBACK_CLUBS, row);
    const original = readChampionshipPromotion(row)!;
    const stale = clone(row);
    stale.leagueWorld!.englishPromotion!.season = row.year + 1;
    const contradictory = clone(row);
    const last = contradictory.leagueWorld!.englishPromotion!.fixtures.at(-1)!;
    last.regulation = original.playoffs.ties.at(-1)!.winner === last.home ? [0, 1] : [1, 0];
    delete last.extraTime;
    delete last.penalties;
    expect(readPromotionReceipt(contradictory.leagueWorld!.englishPromotion, row.year)).toBeTruthy();
    expect(readChampionshipPromotion(contradictory)).toBeNull();
    expect(readChampionshipPromotion(stale)).toBeNull();
    expect(buildSoccerSeasonCtx(career, FALLBACK_CLUBS, stale)).not.toHaveProperty('zone');
    expect(buildSoccerSeasonCtx(career, FALLBACK_CLUBS, contradictory)).not.toHaveProperty('zone');
  });

  it('rejects a final that disagrees with the incoming Premier League field', () => {
    const { career, row } = example();
    row.club = career.currentClub = 'Arsenal';
    row.leagueSize = 20;
    recordLeagueWorldSeason(career, FALLBACK_CLUBS, row);
    settleLeagueWorld(career, FALLBACK_CLUBS, row);
    const saved = readChampionshipPromotion(row)!;
    const last = row.leagueWorld!.englishPromotion!.fixtures.at(-1)!;
    expect(saved.playoffs.ties.at(-1)?.winner).toBeTruthy();
    last.regulation = saved.playoffs.ties.at(-1)!.winner === last.home ? [0, 1] : [1, 0];
    delete last.extraTime;
    delete last.penalties;
    expect(readPromotionReceipt(row.leagueWorld!.englishPromotion, row.year)).toBeTruthy();
    expect(readChampionshipPromotion(row)).toBeNull();
  });

  it('retains legacy promotion and settles skipped seasons under pinned rules', () => {
    const { career, row } = example();
    const world = career.leagueWorld!;
    const legacy = { ...world, championshipPromotionRules: undefined };
    expect(finishLeagueWorld(legacy, career.playerName, FALLBACK_CLUBS).englishPromotion).toBeUndefined();
    expect(finishLeagueWorld(legacy, career.playerName, FALLBACK_CLUBS).movements.filter(move => move.from === 'Championship').map(move => move.club))
      .toEqual(leagueWorldOrder(world, 'Championship', career.playerName, FALLBACK_CLUBS).slice(0, 3));
    prepareLeagueWorld(career, FALLBACK_CLUBS, 2029);
    expect(career.leagueWorld?.englishPromotion?.season).toBe(2028);
    expect(readChampionshipPromotion(row)).toBeNull();
  });

  it('holds a rival at its exact seed without changing the two recorded derby results', () => {
    const { career, row } = example();
    row.club = career.currentClub = 'Blackburn Rovers';
    row.derbies = [{ rival: 'Burnley', name: 'East Lancashire derby', kind: 'derby', meetings: [
      { home: true, gf: 0, ga: 1, played: true, goals: 0 },
      { home: false, gf: 1, ga: 1, played: true, goals: 0 },
    ] }];
    const order = career.leagueWorld!.leagues.Championship.filter(name => name !== row.club && name !== 'Burnley');
    order.splice(2, 0, 'Burnley');
    order.splice(7, 0, row.club);
    recordLeagueWorldSeason(career, FALLBACK_CLUBS, row, order);
    settleLeagueWorld(career, FALLBACK_CLUBS, row, order);
    const replay = deriveSeason(SOCCER, row, buildSoccerSeasonCtx(career, FALLBACK_CLUBS, row));
    expect(replay?.mode).toBe('table');
    expect(tableAt(replay!, 46).slice(0, 8).map(standing => replay!.labels[standing.slot].name)).toEqual(order.slice(0, 8));
    expect(replay!.games.filter(match => match.fixedKey === 'Burnley').map(match => [match.home, match.us, match.them]).sort())
      .toEqual([[false, 1, 1], [true, 0, 1]]);
  });
});
