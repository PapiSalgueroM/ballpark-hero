import { describe, expect, it } from 'vitest';
import { historicEuropeanField, historicLeagueDraw, type HistoricEuropeanField } from '@/lib/clubManagerEraLeaguePhase';
import { clubCupEntry } from '@/lib/soccerCareerCupEntry';
import { HISTORICAL_ACCESS_YEAR, historicalGroupVisitors, visitorAssociation } from '@/lib/clubManagerEuropeanVisitors';
import { slateFixtureOf } from '@/lib/uclLeaguePhase';
import { evaluateWorldComp, type WorldCompBind, type WorldCompSlice } from '@/lib/worldCompetition';

const names = (n: number, prefix: string) => Array.from({ length: n }, (_, i) => prefix + i);
const direct = names(16, 'earned');
const period = names(16, 'outside');
const extra = names(8, 'next');
const country = (club: string) => club.startsWith('suspended') ? 'Russia' : club;
const sample: HistoricEuropeanField = {
  direct, domestic: [...direct, ...extra], period, additional: extra, country, excluded: [],
};

describe('A former participant watching the groups after a move', () => {
  const bind: WorldCompBind = {
    sim: () => [1, 1],
    tie: () => ({ legs: 2, awayGoals: false, deciderScale: 1, etScale: 1 }),
  };
  const slice: WorldCompSlice = {
    v: 1, s: 3, f: 'g8', seed: 17, clubs: names(32, 'team'), str: Array(32).fill(75), seen: 1,
    groupScores: { 'team0|team1': [2, 0], 'team1|team0': [4, 2], 'team2|team3': [0, 3] },
  };
  it('keeps completed scores, hides the future and plays the return leg separately', () => {
    const initial = JSON.stringify(slice);
    const first = evaluateWorldComp(slice, 1, bind);
    expect(first.nights[0].fixtures.slice(0, 2)).toEqual([
      { home: 'team0', away: 'team1', hg: 2, ag: 0 },
      { home: 'team2', away: 'team3', hg: 0, ag: 3 },
    ]);
    expect(first.groups![0].rows.map(r => [r.club, r.pts])).toEqual([
      ['team3', 3], ['team0', 3], ['team1', 0], ['team2', 0],
    ]);
    expect(first.nights[3].fixtures[0]).toEqual({ home: 'team1', away: 'team0' });
    const fourth = evaluateWorldComp(slice, 4, bind);
    expect(fourth.nights[3].fixtures[0]).toEqual({ home: 'team1', away: 'team0', hg: 1, ag: 1 });
    expect(fourth.nights[0]).toEqual(first.nights[0]);
    expect(JSON.stringify(slice)).toBe(initial);
  });
  it('ignores invalid scores and reads old spectator saves without a result history', () => {
    const reset = { ...slice, groupScores: undefined };
    const invalid: WorldCompSlice = { ...slice, groupScores: { 'team0|team1': [-1, 0], 'team2|team3': [4, 1.5] } };
    expect(evaluateWorldComp(invalid, 2, bind)).toEqual(evaluateWorldComp(reset, 2, bind));
    const hidden = evaluateWorldComp(slice, 0, bind);
    expect(hidden.nights[0].fixtures.every(f => f.hg === undefined && f.ag === undefined)).toBe(true);
  });
});

describe('Eligibility for the last two seasons with groups', () => {
  it('matches the player career admission cutoff and retains the preceding edition', () => {
    const club = { name: 'Zenit', country: 'Russia', league: 'Russian Premier League', tier: 2 };
    const history = { seasons: [], lastUCLResult: null };
    expect(clubCupEntry(history, 2021, club).status).toBe('draw');
    expect(historicalGroupVisitors(2021)).toBeNull();
    expect(HISTORICAL_ACCESS_YEAR).toBe(2022);
    for (const year of [2022, 2023, 2024]) {
      expect(clubCupEntry(history, year, club)).toMatchObject({ status: 'out', reason: 'unavailable', cup: null });
    }
    expect(historicalGroupVisitors(2024)).toBeNull();
  });

  it.each([2022, 2023])('takes the %i visitors only once and protects the holder and earned places', year => {
    const visitors = historicalGroupVisitors(year)!;
    expect(new Set(visitors).size).toBe(13);
    const assoc = (c: string) => visitorAssociation(c) ?? country(c);
    for (const c of visitors) expect(visitorAssociation(c)).toBeTruthy();
    const held = visitors[0];
    const field = historicEuropeanField({
      ...sample, direct: [...direct, held], country: assoc,
      excluded: [extra[0]], period: ['suspended club', ...visitors],
    }, 'g8')!;
    expect(field).toEqual([...direct, ...visitors, ...extra.slice(1, 4)]);
    expect(field).toHaveLength(32);
    expect(field.includes('Ajax')).toBe(year === 2022);
    expect(field.includes('Feyenoord')).toBe(year === 2023);
    expect(field.includes('Maccabi Haifa')).toBe(year === 2022);
    expect(field.includes('Antwerp')).toBe(year === 2023);
  });

  it('stops at five entrants from a country before 2024 and refuses incomplete fields', () => {
    const input = { ...sample, period: period.slice(0, 15),
      country: (c: string) => [...direct.slice(0, 5), extra[0]].includes(c) ? 'England' : c };
    expect(historicEuropeanField(input, 'g8')).toEqual([...direct, ...input.period, extra[1]]);
    expect(historicEuropeanField({ ...input, additional: [extra[0]] }, 'g8')).toBeNull();
    expect(historicEuropeanField({ ...sample, direct: [...direct, 'suspended winner'] }, 'g8')).toBeNull();
    expect(historicEuropeanField({ ...sample, direct: [...direct, ...period, extra[0]] }, 'g8')).toBeNull();
  });
});

describe('The 2024-25 draw in a historical career', () => {
  it('takes earned places first, keeps the holder and skips an unqualified manager and a displaced club', () => {
    const field = historicEuropeanField({
      ...sample, direct: [...direct, 'holder'], excluded: [extra[0], extra[1]],
      period: ['suspended club', extra[6], direct[2], 'holder', ...period],
    });
    expect(field).toEqual([...direct, 'holder', ...period, ...extra.slice(2, 5)]);
  });

  it('does not fill a short field with duplicates, unlisted clubs or a club without an association', () => {
    expect(historicEuropeanField({ ...sample, additional: ['invented', ...extra.slice(0, 3), extra[0]] })).toBeNull();
    expect(historicEuropeanField({ ...sample, country: c => c === direct[0] ? null : c })).toBeNull();
    expect(historicEuropeanField({ ...sample, direct: [] })).toBeNull();
    expect(historicEuropeanField({ ...sample, direct: [...direct, direct[0]] })).toBeNull();
  });

  it('does not remove an earned place to rescue an impossible draw', () => {
    expect(historicEuropeanField({ ...sample, country: c => direct.slice(0, 8).includes(c) ? 'A' : c })).toBeNull();
    expect(historicEuropeanField({ ...sample, excluded: [direct[0]] })).toBeNull();
    expect(historicLeagueDraw({ field: direct, holder: null, seed: 1, strengthOf: () => 88, assocOf: country })).toBeNull();
  });

  it('separates six top seeds from the same country and gives everyone one home and one away game per pot', () => {
    const field = [...direct, ...period, ...extra.slice(0, 4)];
    const assocOf = (c: string) => direct.slice(0, 6).includes(c) ? 'A' : c;
    const options = { field, holder: extra[2], seed: 54321, strengthOf: (c: string) => 92 - field.indexOf(c), assocOf };
    const draw = historicLeagueDraw(options)!;
    expect(draw).toBeTruthy();
    expect(draw).toEqual(historicLeagueDraw(options));
    expect(draw.clubs[0]).toBe(extra[2]);
    expect(draw.clubs.slice(0, 9).filter(c => assocOf(c) === 'A')).toHaveLength(3);
    expect(draw.fx).toHaveLength(144);
    expect(draw.breaks).toBe(0);
    expect(draw.overCap).toBe(0);
    for (const club of field) {
      const games = Array.from({ length: 8 }, (_, md) => slateFixtureOf(draw, club, md)!);
      expect(new Set(games.map(g => g.opponent)).size).toBe(8);
      expect(new Set(games.map(g => Math.floor(draw.clubs.indexOf(g.opponent) / 9) + '|' + g.home)).size).toBe(8);
      expect(games.filter(g => assocOf(g.opponent) === 'A').length).toBeLessThanOrEqual(2);
      expect(games.some(g => assocOf(g.opponent) === assocOf(club))).toBe(false);
    }
  });
});
