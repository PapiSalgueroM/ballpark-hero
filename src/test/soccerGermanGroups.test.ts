import { describe, expect, it } from 'vitest';
import { firstStageShape, scoreGroup, type FirstStageResult } from '@/lib/soccerCareerContinental';
import { historicalBundesligaMembers } from '@/lib/soccerCareerHistoricalBundesliga';
import { openPlayedLeague } from '@/lib/soccerCareerPlayedLeague';
import { germanGroupBoard, germanGroupPath, liveGermanGroups, validGermanGroups } from '@/lib/soccerCareerGermanGroups';
import { germanKnockoutBoard, germanKnockoutWindow, type PokalOpening } from '@/lib/soccerCareerPokalCalendar';
import { clubTieOutcome } from '@/lib/uclTieRule';
import { validKnockoutScore } from '@/lib/soccerCareerGermanKnockout';
import type { UCLKnockoutMatch, UCLResult } from '@/lib/soccerCareerEngine';
import { germanEuropeanDraw } from '@/lib/soccerCareerGermanDraw';
import { playerClubPoints } from '@/lib/soccerEuropeanPoints';

function campaign(club: string, position: 1 | 2 | 3) {
  const league = openPlayedLeague({
    club, league: 'Bundesliga', year: 2023, seed: 1001,
    germanCalendar: 'bundesliga-pokal-v1', germanGroupStatus: 'groups', germanGroups2023: 1,
    members: historicalBundesligaMembers(2023, club)!.map(name => ({ club: name, strength: 80 })),
    player: { position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null) },
  })!;
  const opponents = club === 'Dortmund' ? ['Benfica', 'Lazio', 'Newcastle United'] : ['Benfica', 'Arsenal', 'Lazio'];
  const ranks = [1, 2, 3];
  ranks.splice(position - 1, 0, 0);
  const stage = scoreGroup([club, ...opponents], firstStageShape(2023, true),
    (h, a) => ranks.indexOf(h) < ranks.indexOf(a) ? [1, 0] : [0, 1], () => 0, 'Group stage', undefined, true);
  const firstStage: FirstStageResult = { kind: 'groups', stages: [stage], through: position <= 2 };
  const run: UCLResult = {
    qualified: true, club, seasonYear: 2023, competition: 'Champions League', playerGoals: 0, isTopScorer: false,
    matches: [], result: position <= 2 ? 'R16' : 'Group Stage', firstStage,
  };
  if (firstStage.through) {
    const { opponent, firstHome } = germanGroupPath(firstStage, league).R16;
    const common = { round: 'R16', opponent, playerGoals: 0, won: false };
    run.matches.push({ ...common, leg: 1, home: firstHome, goalsFor: 0, goalsAgainst: 0 },
      { ...common, leg: 2, home: !firstHome, goalsFor: 1, goalsAgainst: 2, aggFor: 1, aggAgainst: 2, decidedBy: 'aggregate' });
  }
  const opening: PokalOpening = { opponent: 'Aue', date: '2023-08-12', afterLeague: 0, directGroups: 1, cupWindows: 1 };
  const board = (n: number, day?: string) => germanKnockoutBoard({ ...league, rounds: Array(n) }, opening, run, club, false, day)!;
  return { league, stage, run, board };
}

describe('German qualifying winners in the full draw', () => {
  it.each([
    [2009, 'Stuttgart', 'Wolfsburg', 'Timișoara'],
    [2010, 'Werder Bremen', 'Schalke 04', 'Sampdoria'],
  ] as const)('keeps the three places and the correct German qualifying seed in %i', (year, qualifier, direct, opponent) => {
    for (const club of ['Dortmund', 'Bayern Munich', qualifier, direct]) {
      for (const won of [false, true]) {
        const draw = germanEuropeanDraw(year, club, won, true)!;
        expect(draw.slot).toBe(club === 'Dortmund' ? won ? qualifier : direct : club);
        expect(draw.pots.flat().filter(([, country]) => country === 'Germany')).toHaveLength(3);
        expect(new Set(draw.opponents).size).toBe(31);
        expect(draw.opponents).not.toContain(club);
        expect(draw.opponents).not.toContain(opponent);
      }
      expect(germanEuropeanDraw(year, club, true)!.slot).toBe(qualifier);
    }
  });

  it('moves the two coefficient boundaries only when Atlético lose in the new 2008 field', () => {
    for (const club of ['Schalke 04', 'Werder Bremen', 'Bayern Munich', 'Frankfurt', 'Karlsruhe']) {
      const draw = germanEuropeanDraw(2008, club, true, true)!;
      const alreadySeeded = ['Werder Bremen', 'Bayern Munich'].includes(club);
      expect(draw.slot).toBe(club);
      expect(draw.pots[1].slice(-2)).toEqual([['Sporting CP', 'Portugal'], [alreadySeeded ? 'Schalke 04' : club, 'Germany']]);
      expect(draw.pots[2][0]).toEqual(['Juventus', 'Italy']);
      expect(draw.pots[3][0]).toEqual(['Fenerbahçe', 'Turkey']);
      expect(new Set(draw.opponents).size).toBe(31);
      expect(draw.opponents).not.toContain('Atlético Madrid');
      expect(draw.opponents).not.toContain(club);
      for (const original of [germanEuropeanDraw(2008, club, true)!, germanEuropeanDraw(2008, club, false, true)!]) {
        expect(original.pots[1][7][0]).toBe('Juventus');
        expect(original.pots[2][7][0]).toBe('Fenerbahçe');
        expect(original.pots[3][2][0]).toBe('Atlético Madrid');
      }
    }
  });

  it('allows the extra English holders to meet Chelsea only in the 2005 draw', () => {
    const draw = germanEuropeanDraw(2005, 'Werder Bremen', true, true)!;
    expect(draw.candidates(1, ['Liverpool'])).toContain('Chelsea');
    expect(draw.candidates(1, ['Arsenal'])).not.toContain('Chelsea');
    expect(germanEuropeanDraw(2006, 'Hamburg', true, true)!.candidates(1, ['Liverpool'])).not.toContain('Chelsea');
  });

  it('moves one Milan home leg in March 2006 and respects an existing German league clash', () => {
    const opening: PokalOpening = { date: '2005-08-21', opponent: 'Aue', afterLeague: 0, cupWindows: 1 };
    const milan = { home: 'Bayern Munich', away: 'Milan' };
    const inter = { home: 'Ajax', away: 'Inter Milan' };
    const window = (ties: typeof milan[], home: string) =>
      germanKnockoutWindow(opening, 'Round of 16, leg 2', 'Bayern Munich', undefined, ties, home);
    const normal = { label: '7-8 Mar 2006', after: 24 };
    expect(window([inter], 'Ajax')).toEqual(normal);
    expect(window([inter, milan], milan.home)).toEqual(normal);
    expect(window([milan, inter], 'Ajax')).toEqual({ label: '14 Mar 2006', after: 25, day: '2006-03-14' });
    for (const home of ['Stuttgart', 'Kaiserslautern']) {
      const ties = [inter, { ...milan, home }];
      expect(window(ties, 'Ajax')).toEqual(normal);
      expect(window(ties, home)).toEqual({ label: '14 Mar 2006 · Moved for the league', after: 25, day: '2006-03-14' });
    }
  });

  it('separates the 2008 Milan return legs only when both sides won their groups', () => {
    const opening: PokalOpening = { date: '2007-08-05', opponent: 'Aue', afterLeague: 0, cupWindows: 1 };
    const milan = { home: 'Arsenal', away: 'Milan' };
    const inter = { home: 'Liverpool', away: 'Inter Milan' };
    const window = (ties: typeof milan[], club: string, home: string) =>
      germanKnockoutWindow(opening, 'Round of 16, leg 2', club, undefined, ties, home);
    expect(window([inter], 'Schalke 04', 'Liverpool')).toEqual({ label: '4-5 Mar 2008', after: 22 });
    expect(window([milan, inter], 'Schalke 04', 'Arsenal')).toEqual({ label: '4-5 Mar 2008', after: 22 });
    expect(window([inter, milan], 'Schalke 04', 'Liverpool')).toEqual({ label: '11 Mar 2008', day: '2008-03-11', after: 23 });
    for (const club of ['Stuttgart', 'Energie Cottbus']) {
      const clash = [{ ...inter, home: club }, milan];
      expect(window(clash, club, club)).toEqual({ label: '4-5 Mar 2008', after: 21 });
      expect(window(clash, club, 'Arsenal')).toEqual({ label: '11 Mar 2008', day: '2008-03-11', after: 22 });
    }
  });

  it('waits for Schalke to visit Inter before showing the quarter-finals or the aggregate', () => {
    const club = 'Schalke 04', year = 2007;
    const league = openPlayedLeague({
      club, league: 'Bundesliga', year, seed: 25, germanCalendar: 'bundesliga-v1', germanGroupStatus: 'groups', germanGroupDraw: 1,
      members: historicalBundesligaMembers(year, club)!.map(name => ({ club: name, strength: 80 })),
      player: { position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null) },
    })!;
    const order = [1, 0, 2, 3];
    const stage = scoreGroup([club, 'Milan', 'Porto', 'Rangers'], firstStageShape(year, true),
      (h, a) => order[h] < order[a] ? [1, 0] : [0, 1], () => 0, 'Group stage', undefined, true);
    const firstStage: FirstStageResult = { kind: 'groups', stages: [stage], through: true };
    expect(germanGroupPath(firstStage, league).R16).toMatchObject({ opponent: 'Inter Milan', firstHome: true });
    const common = { round: 'R16', opponent: 'Inter Milan', playerGoals: 0, won: false };
    const run: UCLResult = {
      qualified: true, club, seasonYear: year, competition: 'Champions League', playerGoals: 0, isTopScorer: false,
      result: 'R16', firstStage, matches: [
        { ...common, leg: 1, home: true, goalsFor: 0, goalsAgainst: 0 },
        { ...common, leg: 2, home: false, goalsFor: 1, goalsAgainst: 2, aggFor: 1, aggAgainst: 2, decidedBy: 'aggregate' },
      ],
    };
    const opening: PokalOpening = { date: '2007-08-05', opponent: 'Aue', afterLeague: 0, cupWindows: 1 };
    const board = (played: number, pending?: string) =>
      germanKnockoutBoard({ ...league, rounds: Array(played) }, opening, run, club, false, pending)!;
    for (const draw of [board(22), board(23, '2008-03-11')]) {
      expect(draw).toHaveLength(1);
      expect(draw[0].ties.filter(t => t.winner)).toHaveLength(7);
      const tie = draw[0].ties.find(t => t.home === club)!;
      expect(tie.dates).toEqual(['19-20 Feb 2008', '11 Mar 2008']);
      expect(tie.scores).toEqual([[0, 0]]);
      expect(tie.winner).toBeUndefined();
    }
    const finished = board(23);
    expect(finished[0].ties.find(t => t.home === club)?.winner).toBe('Inter Milan');
    expect(finished[1].round).toBe('QF');
  });

  it('keeps Bremen in pot two and Schalke and Stuttgart in pot three in 2007', () => {
    const draw = germanEuropeanDraw(2007, 'Werder Bremen', true, true)!;
    expect(draw.pots.map(p => p.filter(([, country]) => country === 'Germany').map(([c]) => c)))
      .toEqual([[], ['Werder Bremen'], ['Schalke 04', 'Stuttgart'], []]);
    expect(draw.opponents).not.toContain('Dinamo Zagreb');
    expect(germanEuropeanDraw(2007, 'Dortmund', true, true)!.slot).toBe('Werder Bremen');
    expect(germanEuropeanDraw(2007, 'Dortmund', false, true)!.slot).toBe('Stuttgart');
  });

  it('keeps the original 2012 group and reseeds only full draws after eliminating Kyiv', () => {
    expect(germanEuropeanDraw(2012, 'Gladbach', true)!.slot).toBe('Dynamo Kyiv');
    for (const club of ['Gladbach', 'Bayern Munich', 'Dortmund', 'Schalke 04', 'Freiburg']) {
      const draw = germanEuropeanDraw(2012, club, true, true)!;
      expect(draw.slot).toBe(club);
      expect(draw.pots[1][7]).toEqual(['Olympiacos', 'Greece']);
      expect(draw.pots[2][0]).toEqual(['Celtic', 'Scotland']);
      expect(draw.pots[3][0]).toEqual([club === 'Freiburg' ? club : 'Gladbach', 'Germany']);
      expect(new Set(draw.opponents).size).toBe(31);
      expect(draw.opponents).not.toContain(club);
      expect(draw.opponents).not.toContain('Dynamo Kyiv');
    }
    const original = germanEuropeanDraw(2012, 'Dortmund', false, true)!;
    expect(original.pots[1][7]).toEqual(['Dynamo Kyiv', 'Ukraine']);
    expect(original.pots[2][0]).toEqual(['Olympiacos', 'Greece']);
    expect(original.pots[3][0]).toEqual(['Celtic', 'Scotland']);
  });

  it('keeps three German places in 2011 and distinguishes a seeded playoff from a new entrant', () => {
    for (const club of ['Dortmund', 'Bayern Munich', 'Leverkusen', 'Schalke 04']) {
      const draw = germanEuropeanDraw(2011, club, true, true)!;
      expect(draw.slot).toBe(club === 'Schalke 04' ? 'Bayern Munich' : club);
      expect(draw.pots.flat().filter(([, country]) => country === 'Germany')).toHaveLength(3);
      expect(draw.opponents).not.toContain('FC Zürich');
      expect(new Set(draw.opponents).size).toBe(31);
    }
  });

  it.each([2013, 2014])('uses the original German coefficient pots in %i', year => {
    for (const club of ['Bayern Munich', 'Dortmund', 'Leverkusen', 'Schalke 04', 'Frankfurt']) {
      const draw = germanEuropeanDraw(year, club, true, true)!;
      const qualifier = year === 2013 ? 'Schalke 04' : 'Leverkusen';
      expect(draw.slot).toBe(club === 'Frankfurt' ? qualifier : club);
      expect(draw.opponents).not.toContain(club);
      expect(new Set(draw.opponents).size).toBe(31);
      expect(germanEuropeanDraw(year, club, true)!.slot).toBe(qualifier);
    }
  });

  it('starts separating Russian and Ukrainian clubs in the 2014 draw', () => {
    for (const year of [2013, 2014]) {
      const draw = germanEuropeanDraw(year, 'Bayern Munich', false, true)!;
      const visitors = draw.pots.slice(1);
      const ukraine = visitors.flat().find(([, nation]) => nation === 'Ukraine')![0];
      const russian = visitors.findIndex(pot => pot.some(([, nation]) => nation === 'Russia') && !pot.some(([team]) => team === ukraine));
      const visitor = visitors[russian].find(([, nation]) => nation === 'Russia')![0];
      expect(draw.candidates(russian, [])).toContain(visitor);
      expect(draw.candidates(russian, [ukraine]).includes(visitor)).toBe(year === 2013);
    }
  });

  it.each([
    { year: 2015, slot: 'Leverkusen', fourth: 'Wolfsburg' },
    { year: 2016, slot: 'Gladbach', fourth: 'Dortmund' },
  ])('keeps each seeded winner in its own pot in $year', ({ year, slot, fourth }) => {
    for (const club of ['Bayern Munich', 'Leverkusen', 'Gladbach', fourth, 'Mainz']) {
      const draw = germanEuropeanDraw(year, club, true, true)!;
      expect(draw.slot).toBe(club === 'Mainz' ? slot : club);
      expect(new Set(draw.opponents).size).toBe(31);
      expect(draw.opponents).not.toContain(club);
      expect(draw.opponents).not.toContain(draw.slot);
      expect(germanEuropeanDraw(year, club, true)!.slot).toBe(slot);
    }
  });
});

describe('Last eight-group European draw', () => {
  it.each(['Dortmund', 'Union Berlin', 'Freiburg'])('protects winners and reverses both venues for %s', club => {
    for (const rank of [1, 2, 3] as const) {
      const { league, run, board } = campaign(club, rank);
      expect(validGermanGroups(run, league)).toBe(true);
      const ties = board(16)[0].ties;
      expect(ties.filter(t => t.home === club)).toHaveLength(Number(rank === 2));
      expect(ties.filter(t => t.away === club)).toHaveLength(Number(rank === 1));
      const names = board(16)[0].groups!.flat().map(r => r.club);
      expect(new Set(names).size).toBe(32);
      expect(names.includes('Union Berlin')).toBe(club !== 'Freiburg');
      expect(board(34).at(-1)).toMatchObject({ venue: 'Wembley Stadium, London', dates: ['1 Jun 2024'] });
      expect(board(34).at(-1)!.ties[0].scores).toEqual([]);
      expect(board(34).at(-1)!.ties[0].winner).toBeUndefined();
    }
  });

  it('waits for both halves of the last 16 and the earlier domestic match', () => {
    const { board } = campaign('Dortmund', 1);
    const counts = (week: number, day?: string) => board(week, day)[0].ties.map(t => t.scores.length);
    expect(counts(21, '2024-02-13')).toEqual(Array(8).fill(0));
    expect(counts(21)).toEqual([1, 1, 1, 1, 0, 0, 0, 0]);
    expect(counts(22)).toEqual(Array(8).fill(1));
    expect(counts(24)).toEqual([2, 2, 2, 2, 1, 1, 1, 1]);
    expect(board(25, '2024-03-12')).toHaveLength(1);
    expect(board(25)[1].round).toBe('QF');
    expect(board(25)[1].ties.every(t => !t.scores.length && !t.winner)).toBe(true);
  });

  it('rejects a changed draw, result, league flag or leg before revealing any round', () => {
    const { stage, run, league } = campaign('Union Berlin', 2);
    for (const edit of [
      (r: UCLResult) => { r.matches[0].opponent = stage.games[0].opponent; },
      (r: UCLResult) => { r.matches[1].home = r.matches[0].home; },
      (r: UCLResult) => { r.matches[1].won = true; },
      (r: UCLResult) => { r.firstStage!.stages[0].leagueScores![5]++; },
      (r: UCLResult) => { r.firstStage!.stages[0].games[0].opponent = 'Bayern Munich'; },
      (r: UCLResult) => { r.firstStage!.stages[0].position = 1; },
    ]) {
      const copy = structuredClone(run);
      edit(copy);
      expect(germanGroupBoard(copy, league, () => ({ dates: [], count: 0 }))).toBeUndefined();
    }
    expect(validGermanGroups(run, { ...league, germanGroups2023: undefined })).toBe(false);
    expect(openPlayedLeague({ ...league, germanGroupStatus: 'out' })).toBeNull();
    expect(openPlayedLeague({ ...league, year: 2022 })).toBeNull();
  });
});

// The previous edition has five German clubs, two of them in pot one.
// Keep individual save markers disjoint even if all the other data are valid.
describe('2022-23 German group field', () => {
  it.each(['Frankfurt', 'Leipzig', 'Dortmund', 'Bayern Munich', 'Leverkusen', 'Freiburg'])(
    'holds both legs in the right window for every German qualifier with %s', club => {
      const league = openPlayedLeague({
        club, league: 'Bundesliga', year: 2022, seed: 2356,
        germanCalendar: 'bundesliga-pokal-v1', germanGroupStatus: 'groups', germanGroupDraw: 1,
        members: historicalBundesligaMembers(2022, club)!.map(name => ({ club: name, strength: 80 })),
        player: { position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null) },
      })!;
      expect(league.germanGroupDraw).toBe(1);
      expect(openPlayedLeague({ ...league, germanGroups2023: 1 })).toBeNull();
      expect(openPlayedLeague({ ...league, germanGroupStatus: 'out' })).toBeNull();
      const pot = ['Frankfurt', 'Bayern Munich'].includes(club) ? 0 : club === 'Leipzig' ? 1 : 2;
      const names = [club, ...['Real Madrid', 'Chelsea', 'Inter Milan', 'Celtic'].filter((_, i) => i !== pot)];
      const stage = scoreGroup(names, firstStageShape(2022, true),
        (h, a) => h < a ? [1, 0] : [0, 1], () => 0, 'Group stage', undefined, true);
      const firstStage: FirstStageResult = { kind: 'groups', stages: [stage], through: true };
      const { opponent, firstHome } = germanGroupPath(firstStage, league).R16;
      expect(firstHome).toBe(false);
      const common = { round: 'R16', opponent, won: false, playerGoals: 0 };
      const run: UCLResult = {
        qualified: true, club, seasonYear: 2022, competition: 'Champions League', playerGoals: 0, isTopScorer: false,
        firstStage, result: 'R16', matches: [
          { ...common, leg: 1, home: false, goalsFor: 0, goalsAgainst: 0 },
          { ...common, leg: 2, home: true, goalsFor: 0, goalsAgainst: 1, aggFor: 0, aggAgainst: 1, decidedBy: 'aggregate' },
        ],
      };
      const opening: PokalOpening = { opponent: 'Aue', date: '2022-07-31', afterLeague: 0, directGroups: 1, cupWindows: 1 };
      const board = (week: number, pending?: string) => germanKnockoutBoard(
        { ...league, rounds: Array(week) }, opening, run, club, false, pending)!;
      expect(board(20, '2023-02-14')[0].ties.every(t => !t.scores.length)).toBe(true);
      const early = board(20)[0];
      expect(early.ties.flatMap(tie => tie.scores)).toHaveLength(4);
      expect(board(23)).toHaveLength(1);
      expect(board(24, '2023-03-14')).toHaveLength(1);
      expect(board(34).at(-1)).toMatchObject({ venue: 'Atatürk Olympic Stadium, Istanbul', dates: ['10 Jun 2023'] });
      expect(board(34).at(-1)!.ties[0].scores).toEqual([]);
      expect(board(24)[1].round).toBe('QF');
      const german = ['Frankfurt', 'Bayern Munich', 'Leipzig', 'Dortmund', club === 'Freiburg' ? club : 'Leverkusen'];
      expect(early.groups!.flat().map(row => row.club)).toEqual(expect.arrayContaining(german));
      for (const tie of early.ties) {
        for (const team of [tie.home, tie.away].filter(c => german.includes(c))) {
          const late = team === 'Frankfurt' || team === 'Leipzig';
          expect(tie.dates).toEqual(late ? ['21-22 Feb 2023', '14-15 Mar 2023'] : ['14-15 Feb 2023', '7-8 Mar 2023']);
          expect(tie.scores.length).toBe(late ? 0 : 1);
        }
      }
      const history = early.groupHistory!;
      expect(history).toHaveLength(8);
      for (const week of [1, 2, 3, 4, 5]) {
        expect(liveGermanGroups(firstStage, league, week)).toEqual(history.map(group => group.slice(0, week)));
      }
      for (const week of [-1, 0, 1.5, 6, 7]) expect(liveGermanGroups(firstStage, league, week)).toBeUndefined();
      expect(validGermanGroups({ ...run, seasonYear: 2023 }, league)).toBe(false);
      expect(validGermanGroups(run, { ...league, germanGroupDraw: undefined })).toBe(false);
    },
  );
});

describe('2021-22 German group field', () => {
  it.each(['Mainz', 'Dortmund', 'Augsburg'])('uses the actual domestic cutoff for %s and ignores away goals', club => {
    const league = openPlayedLeague({
      club, league: 'Bundesliga', year: 2021, seed: 71723,
      germanCalendar: 'bundesliga-pokal-v1', germanGroupStatus: 'groups', germanGroupDraw: 1,
      members: historicalBundesligaMembers(2021, club)!.map(name => ({ club: name, strength: 80 })),
      player: { position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null) },
    })!;
    expect(league.germanGroupDraw).toBe(1);
    expect(openPlayedLeague({ ...league, germanGroups2023: 1 })).toBeNull();
    const pot = club === 'Dortmund' ? 1 : 3;
    const names = [club, ...['Chelsea', 'Real Madrid', 'Ajax', 'Young Boys'].filter((_, i) => i !== pot)];
    const stage = scoreGroup(names, firstStageShape(2021, true),
      (h, a) => h < a ? [1, 0] : [0, 1], () => 0, 'Group stage', undefined, true);
    const firstStage: FirstStageResult = { kind: 'groups', stages: [stage], through: true };
    const { opponent, firstHome } = germanGroupPath(firstStage, league).R16;
    expect(firstHome).toBe(false);
    const common = { round: 'R16', opponent, won: false, playerGoals: 0 };
    // Win away 2-1, lose at home 0-1. The team with two away goals
    // can still go out on penalties at 2-2 in the new rules.
    const run: UCLResult = {
      qualified: true, club, seasonYear: 2021, competition: 'Champions League', playerGoals: 0, isTopScorer: false,
      firstStage, result: 'R16', matches: [
        { ...common, leg: 1, home: false, goalsFor: 2, goalsAgainst: 1 },
        { ...common, leg: 2, home: true, goalsFor: 0, goalsAgainst: 1, aggFor: 2, aggAgainst: 2,
          afterExtraTime: true, etFor: 0, etAgainst: 0, decidedBy: 'penalties', pensFor: 3, pensAgainst: 4 },
      ],
    };
    const opening: PokalOpening = { opponent: 'Aue', date: '2021-08-08', afterLeague: 0, directGroups: 1, cupWindows: 1 };
    const board = (week: number, pending?: string) => germanKnockoutBoard(
      { ...league, rounds: Array(week) }, opening, run, club, false, pending)!;
    const first = club === 'Augsburg' ? 25 : 24;
    const second = club === 'Mainz' ? 24 : 25;
    const tie = (week: number, pending?: string) => board(week, pending)[0].ties.find(t => t.away === club)!;
    expect(tie(first - 1).scores).toEqual([[1, 2]]);
    expect(tie(first, '2022-03-01').penalties).toBeUndefined();
    expect(tie(first, '2022-03-08').winner).toBeUndefined();
    expect(tie(first)).toMatchObject({ winner: opponent, scores: [[1, 2], [1, 0]], extraTime: true, penalties: [4, 3] });
    expect(board(second, '2022-03-15')).toHaveLength(1);
    expect(board(second)[1].round).toBe('QF');
    const qf = club === 'Dortmund' ? 28 : 27;
    expect(board(qf - 1)[1].ties.every(t => !t.scores.length)).toBe(true);
    expect(board(qf)[1].ties.every(t => t.scores.length === 1)).toBe(true);
    expect(board(34).at(-1)).toMatchObject({ venue: 'Stade de France, Saint-Denis', dates: ['28 May 2022'] });
    expect(board(34).at(-1)!.ties[0].scores).toEqual([]);
    const decider = run.matches[1];
    expect(validGermanGroups(run, league)).toBe(true);
    decider.decidedBy = 'awayGoals';
    expect(validGermanGroups(run, league)).toBe(false);
    decider.decidedBy = 'penalties';
    decider.pensFor = 4;
    expect(validGermanGroups(run, league)).toBe(false);
  });
});

it('keeps a first-leg loss, with no return match or points for the suspension', () => {
  const club = 'Bayern Munich';
  const league = openPlayedLeague({
    club, league: 'Bundesliga', year: 2021, seed: 50,
    germanCalendar: 'bundesliga-pokal-v1', germanGroupStatus: 'groups', germanGroupDraw: 1,
    members: historicalBundesligaMembers(2021, club)!.map(name => ({ club: name, strength: 80 })),
    player: { position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null) },
  })!;
  const stage = scoreGroup([club, 'Real Madrid', 'Ajax', 'Young Boys'], firstStageShape(2021, true),
    (h, a) => h < a ? [1, 0] : [0, 1], () => 0, 'Group stage', undefined, true);
  const firstStage: FirstStageResult = { kind: 'groups', stages: [stage], through: true };
  const { R16, QF } = germanGroupPath(firstStage, league);
  expect(R16).toEqual({ firstHome: false, opponent: 'Zenit Saint Petersburg', noReturn: true });
  const leg = { opponent: QF.opponent, round: 'QF', won: false, playerGoals: 0, goalsFor: 0, goalsAgainst: 1 };
  const run: UCLResult = {
    qualified: true, club, seasonYear: 2021, cup: 'ucl', competition: 'Champions League', playerGoals: 0, isTopScorer: false,
    firstStage, result: 'Quarter-final', matches: [
      { ...leg, opponent: R16.opponent, round: 'R16', leg: 1, home: R16.firstHome, returnCancelled: true },
      { ...leg, leg: 1, home: QF.firstHome },
      { ...leg, leg: 2, home: !QF.firstHome, aggFor: 0, aggAgainst: 2, decidedBy: 'aggregate' },
    ],
  };
  const opening: PokalOpening = { opponent: 'Aue', date: '2021-08-08', afterLeague: 0, directGroups: 1, cupWindows: 1 };
  const board = (week: number, pending?: string) => germanKnockoutBoard(
    { ...league, rounds: Array(week) }, opening, run, club, false, pending)!;
  const tie = (week: number, pending?: string) => board(week, pending)[0].ties.find(t => t.away === club)!;
  expect(tie(21).scores).toEqual([]);
  expect(tie(23).scores).toEqual([[1, 0]]);
  expect(tie(23).suspended).toBeUndefined();
  expect(tie(24, '2022-02-28').winner).toBeUndefined();
  expect(tie(24)).toMatchObject({ winner: club, scores: [[1, 0]], suspended: R16.opponent, dates: ['15-16 Feb 2022', '28 Feb 2022'] });
  expect(board(25)).toHaveLength(1);
  expect(board(26)[1].ties.some(t => t.home === club || t.away === club)).toBe(true);
  expect(playerClubPoints(run)?.stages[1]).toMatchObject({ stage: 'R16', games: 1, earned: 0, wins: 0, draws: 0 });
  expect(playerClubPoints(run)?.games).toBe(9);
  expect(validGermanGroups(run, league)).toBe(true);
  expect(playerClubPoints({ ...run, seasonYear: 2022 })).toBeNull();
  delete run.matches[0].returnCancelled;
  expect(validGermanGroups(run, league)).toBe(false);
  expect(playerClubPoints(run)).toBeNull();
});

describe('2020-21 knockout venues', () => {
  const leg = (home: boolean, leg: number, goalsFor: number, goalsAgainst: number): UCLKnockoutMatch => ({
    opponent: 'Gladbach', round: 'QF', home, leg, goalsFor, goalsAgainst, won: false, playerGoals: 0,
  });

  it.each([true, false])('uses the away score at the right ground (first home %s)', home => {
    // Independently count goals scored as the visitor in each match.
    // Include every result from 0-0 to 4-4 for both legs.
    for (let code = 0; code < 625; code++) {
      const goals = [1, 5, 25, 125].map(base => Math.floor(code / base) % 5);
      const first = leg(home, 1, goals[0], goals[1]);
      const second = leg(!home, 2, goals[2], goals[3]);
      const margin = goals[0] + goals[2] - goals[1] - goals[3];
      const awayMargin = home ? goals[2] - goals[1] : goals[0] - goals[3];
      for (const rule of [true, false]) {
        const edge = margin || (rule ? awayMargin : 0);
        const verdict = clubTieOutcome(first, second, rule);
        expect(verdict).toEqual({ won: edge ? edge > 0 : null, byAwayGoals: !margin && !!edge });
        const saved = { ...second, aggFor: goals[0] + goals[2], aggAgainst: goals[1] + goals[3], won: edge > 0,
          decidedBy: verdict.byAwayGoals ? 'awayGoals' as const : 'aggregate' as const };
        expect(validKnockoutScore(saved, first, rule)).toBe(!!edge);
        expect(validKnockoutScore({ ...saved, won: !saved.won }, first, rule)).toBe(false);
      }
    }
  });

  it.each([true, false])('counts extra-time goals for the visitor only (first home %s)', home => {
    const first = leg(home, 1, 1, 0);
    const last: UCLKnockoutMatch = { ...leg(!home, 2, 1, 2), afterExtraTime: true, etFor: 1, etAgainst: 1,
      aggFor: 2, aggAgainst: 2, won: home, decidedBy: 'awayGoals' };
    expect(validKnockoutScore(last, first, true)).toBe(true);
    expect(validKnockoutScore(last, first, false)).toBe(false);
    expect(validKnockoutScore({ ...last, won: !home }, first, true)).toBe(false);
    const penalties: UCLKnockoutMatch = { ...last, won: true, decidedBy: 'penalties', pensFor: 5, pensAgainst: 4 };
    expect(validKnockoutScore(penalties, first, true)).toBe(false);
    expect(validKnockoutScore(penalties, first, false)).toBe(true);
    // If the exact same 1-2 score stood after 90, the tie already
    // had an away-goals winner and the extra period is invalid.
    expect(validKnockoutScore({ ...last, etFor: 0, etAgainst: 0 }, first, true)).toBe(false);
  });

  it('never applies the rule to a neutral final', () => {
    const final: UCLKnockoutMatch = { ...leg(false, 1, 2, 2), round: 'Final', aggFor: 2, aggAgainst: 2,
      afterExtraTime: true, etFor: 1, etAgainst: 1, decidedBy: 'penalties', pensFor: 3, pensAgainst: 4 };
    expect(validKnockoutScore(final, undefined, true)).toBe(true);
    expect(validKnockoutScore({ ...final, pensFor: undefined, pensAgainst: undefined, decidedBy: 'awayGoals' }, undefined, true)).toBe(false);
  });
});

describe('2019-20 restart', () => {
  it('holds four returns until August, then settles seven neutral games without away goals', () => {
    const club = 'Bayern Munich';
    const league = openPlayedLeague({
      club, league: 'Bundesliga', year: 2019, seed: 99,
      germanCalendar: 'bundesliga-pokal-v1', germanGroupStatus: 'groups', germanGroupDraw: 1,
      members: historicalBundesligaMembers(2019, club)!.map(name => ({club: name, strength: 80})),
      player: {position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null)},
    })!;
    const stage = scoreGroup([club, 'Real Madrid', 'Lyon', 'Atalanta'], firstStageShape(2019, true),
      (h, a) => h < a ? [1, 0] : [0, 1], () => 0, 'Group stage', undefined, true);
    const firstStage: FirstStageResult = { kind: 'groups', stages: [stage], through: true };
    const path = germanGroupPath(firstStage, league);
    const first = { opponent: path.R16.opponent, round: 'R16', playerGoals: 0 };
    const neutral = (round: string): UCLKnockoutMatch => ({
      round, opponent: path[round].opponent, home: false, leg: 1, won: true, playerGoals: 0,
      goalsFor: 2, goalsAgainst: 1, aggFor: 2, aggAgainst: 1, decidedBy: 'extraTime',
      afterExtraTime: true, etFor: 1, etAgainst: 0,
    });
    const run: UCLResult = {
      club, seasonYear: 2019, qualified: true, competition: 'Champions League', playerGoals: 0, isTopScorer: false,
      firstStage, result: 'Winner', matches: [
        { ...first, home: false, leg: 1, won: false, goalsFor: 2, goalsAgainst: 1 },
        { ...first, home: true, leg: 2, won: true, goalsFor: 0, goalsAgainst: 1, aggFor: 2, aggAgainst: 2, decidedBy: 'awayGoals' },
        neutral('QF'),
        { ...neutral('SF'), goalsFor: 1, aggFor: 1, etFor: 0, decidedBy: 'penalties', pensFor: 4, pensAgainst: 2 },
        neutral('Final'),
      ],
    };
    const opening: PokalOpening = { opponent: 'Aue', date: '2019-08-10', afterLeague: 0, directGroups: 1, cupWindows: 1 };
    const board = (week: number, filed = false, pending?: string) => germanKnockoutBoard(
      { ...league, rounds: Array(week) }, opening, run, club, filed, pending)!;
    expect(board(21)[0].ties.every(t => !t.scores.length)).toBe(true);
    expect(board(22)[0].ties.map(t => t.scores.length)).toEqual([1,1,1,1,0,0,0,0]);
    expect(board(25)[0].ties.map(t => t.scores.length)).toEqual([2,2,2,2,1,1,1,1]);
    for (const waiting of [board(34), board(34, false, '2020-07-04')]) {
      expect(waiting).toHaveLength(1);
      expect(waiting[0].ties.slice(4).every(t => t.scores.length === 1 && !t.winner && !t.penalties)).toBe(true);
    }
    const done = board(34, true);
    expect(done[0].ties.find(t => t.away === club)).toMatchObject({winner: club, byAwayGoals: true});
    const lastEight = done.slice(1).flatMap(r => r.ties);
    expect(lastEight).toHaveLength(7);
    expect(lastEight.every(t => t.scores.length === 1 && !!t.winner && !t.byAwayGoals)).toBe(true);
    expect(done[2].ties.find(t => t.winner === club)).toMatchObject({extraTime: true, scores: [[1,1]]});
    expect(done[3]).toMatchObject({venue: 'Estádio da Luz, Lisbon', dates: ['23 Aug 2020']});
    for (const invalid of [{ home: true }, { leg: 2 }, { decidedBy: 'awayGoals' }, { etFor: 0 }]) {
      const broken = structuredClone(run);
      Object.assign(broken.matches[2], invalid);
      expect(validGermanGroups(broken, league)).toBe(false);
    }
  });
});

describe('2018-19 direct entry', () => {
  it.each(['Bayern Munich', 'Schalke 04', 'Hoffenheim', 'Frankfurt'])('holds %s to its own two-leg dates through Madrid', club => {
    const league = openPlayedLeague({
      club, league: 'Bundesliga', year: 2018, seed: 3108,
      germanCalendar: 'bundesliga-pokal-v1', germanGroupStatus: 'groups', germanGroupDraw: 1,
      members: historicalBundesligaMembers(2018, club)!.map(name => ({club: name, strength: 80})),
      player: {position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null)},
    })!;
    const rivals = club === 'Bayern Munich' ? ['Porto', 'Ajax', 'Inter Milan']
      : club === 'Schalke 04' ? ['Real Madrid', 'Porto', 'Inter Milan'] : ['Real Madrid', 'Porto', 'Ajax'];
    const stage = scoreGroup([club, ...rivals], firstStageShape(2018, true),
      (h, a) => h < a ? [1, 0] : [0, 1], () => 0, 'Group stage', undefined, true);
    const firstStage: FirstStageResult = {kind: 'groups', stages: [stage], through: true};
    const path = germanGroupPath(firstStage, league);
    const matches: UCLKnockoutMatch[] = [];
    for (const round of ['R16', 'QF', 'SF']) {
      const {opponent, firstHome} = path[round];
      const both = {opponent, round, playerGoals: 0};
      // A 2-1 away win and a 0-1 home defeat advance the player whichever leg comes first.
      matches.push(
        {...both, home: firstHome, leg: 1, won: false, goalsFor: firstHome ? 0 : 2, goalsAgainst: 1},
        {...both, home: !firstHome, leg: 2, won: true, goalsFor: firstHome ? 2 : 0, goalsAgainst: 1,
          aggFor: 2, aggAgainst: 2, decidedBy: 'awayGoals'},
      );
    }
    matches.push({opponent: path.Final.opponent, round: 'Final', playerGoals: 0, home: false, leg: 1,
      won: true, goalsFor: 1, goalsAgainst: 0, aggFor: 1, aggAgainst: 0, decidedBy: 'aggregate'});
    const run: UCLResult = {club, seasonYear: 2018, qualified: true, competition: 'Champions League', playerGoals: 0,
      isTopScorer: false, firstStage, result: 'Winner', matches};
    const opening: PokalOpening = {opponent: 'Aue', date: '2018-08-18', afterLeague: 0, directGroups: 1, cupWindows: 1};
    const board = (week: number, filed = false) => germanKnockoutBoard(
      {...league, rounds: Array(week)}, opening, run, club, filed)!;
    const mine = (w: number) => board(w)[0].ties.find(t => t.away === club)!;
    const late = club === 'Schalke 04' || club === 'Bayern Munich';
    expect(mine(21).scores).toHaveLength(late ? 0 : 1);
    expect(mine(24).scores).toHaveLength(late ? 1 : 2);
    expect(board(24)).toHaveLength(1);
    expect(board(25)).toHaveLength(2);
    expect(board(29)).toHaveLength(3);
    expect(board(32)).toHaveLength(4);
    expect(board(34)[3].ties[0].winner).toBeUndefined();
    const completed = board(34, true);
    expect(completed[0].groups.flat().some(t => t.club === 'Hoffenheim')).toBe(club !== 'Frankfurt');
    for (const round of completed.slice(0, 3)) {
      const tie = round.ties.find(t => t.winner === club)!;
      expect(tie.byAwayGoals).toBe(true);
      expect(tie.scores).toHaveLength(2);
    }
    expect(completed[3]).toMatchObject({venue: 'Estadio Metropolitano, Madrid', dates: ['1 Jun 2019']});
    expect(completed[3].ties[0]).toMatchObject({winner: club});
    expect(validGermanGroups(run, league)).toBe(true);
    for (const index of [1, 3, 5]) {
      const broken = structuredClone(run);
      broken.matches.splice(index, 1);
      expect(validGermanGroups(broken, league)).toBe(false);
    }
  });
});

describe('2017-18 German qualifying and seeding', () => {
  it.each(['Hoffenheim', 'Dortmund', 'Bayern Munich', 'Leipzig', 'Mainz'])('keeps a single place for %s through qualifying', club => {
    const legacy = germanEuropeanDraw(2017, club, true)!;
    const snapshot = structuredClone(legacy.pots);
    const draw = germanEuropeanDraw(2017, club, true, true)!;
    expect(draw.slot).toBe(club);
    expect(draw.pots.map(pot => pot.length)).toEqual([8, 8, 8, 8]);
    expect(new Set(draw.opponents).size).toBe(31);
    expect(draw.opponents).not.toContain('Liverpool');
    expect(draw.opponents).not.toContain(club);
    expect(draw.pots[2]).toContainEqual(['Celtic', 'Scotland']);
    expect(draw.pots[3]).toContainEqual([club === 'Mainz' ? club : 'Hoffenheim', 'Germany']);
    expect(draw.pots.flat().filter(([, country]) => country === 'Germany')).toHaveLength(4);
    expect(legacy.slot).toBe('Liverpool');
    expect(legacy.pots).toEqual(snapshot);
    expect(germanEuropeanDraw(2017, club, false, true)!.opponents).toContain('Liverpool');
    expect(germanEuropeanDraw(2018, club, true, true)).toBeUndefined();
  });

  it('requires both a recorded win and the new draw before showing seeded results', () => {
    const club = 'Hoffenheim';
    const league = openPlayedLeague({
      club, year: 2017, league: 'Bundesliga', seed: 3108, germanCalendar: 'bundesliga-qualifying-v1',
      germanGroupStatus: 'groups', germanGroupDraw: 1,
      members: historicalBundesligaMembers(2017, club)!.map(name => ({ club: name, strength: 80 })),
      player: { position: 'ST', goalShare: 0.2, assistShare: 0.1, appearances: Array(34).fill(null) },
    })!;
    const stage = scoreGroup([club, 'Real Madrid', 'Porto', 'Celtic'], firstStageShape(2017, true),
      (h, a) => h > a ? [1, 0] : [0, 1], () => 0, 'Group stage', undefined, true);
    const run: UCLResult = { club, seasonYear: 2017, qualified: true, competition: 'Champions League',
      playerGoals: 0, isTopScorer: false, result: 'Group Stage', matches: [],
      firstStage: { kind: 'groups', stages: [stage], through: false } };
    expect(validGermanGroups(run, league)).toBe(false);
    expect(liveGermanGroups(run.firstStage!, { ...league, germanGroupStatus: 'qualifying' }, 1)).toBeUndefined();
    expect(liveGermanGroups(run.firstStage!, { ...league, germanGroupStatus: 'out' }, 1)).toBeUndefined();
    expect(liveGermanGroups(run.firstStage!, { ...league, germanGroupDraw: undefined }, 1)).toBeUndefined();
    expect(liveGermanGroups(run.firstStage!, league, 1)).toHaveLength(8);
  });
});
