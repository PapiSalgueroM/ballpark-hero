import { describe, expect, it } from 'vitest';
import { CFB_ROUNDS, CFB_SCHOOL_MAP, initCfb, runCfbPostseason, simCfbRound } from './cfbDynasty';
import { readCfbSeasonArchive, retainCfbSeason } from './cfbSeasonArchive';
import { keyedRng } from './keyedRng';

function playSeason(year: number, depth = true) {
  const rng = keyedRng(`college playoff:${year}`);
  const state = initCfb('ALA', rng, { depth });
  state.season = year;
  for (let week = 1; week <= CFB_ROUNDS; week += 1) {
    state.round = week;
    simCfbRound(state, rng);
  }
  return { state, ...runCfbPostseason(state, rng) };
}

describe('college football playoff by season', () => {
  it('keeps a 12-team field, four first-round games and four byes in 2026', () => {
    const { field, bracket } = playSeason(2026);
    expect(field).toHaveLength(12);
    expect(bracket).toHaveLength(11);
    expect(bracket.slice(0, 4).map(g => [g.home, g.away])).toEqual([
      [field[4], field[11]], [field[5], field[10]], [field[6], field[9]], [field[7], field[8]],
    ]);
    expect(bracket.some(game => game.name === 'CFP Second Round')).toBe(false);
  });

  it('advances the exact official 24-team paths without reseeding in 2027', () => {
    const { field, bracket, ccgs, champion, fifth } = playSeason(2027);
    expect(new Set(field).size).toBe(24);
    expect(bracket).toHaveLength(23);
    expect(ccgs).toHaveLength(4);
    expect(field).toEqual(expect.arrayContaining([...ccgs.map(game => game.winner), fifth]));
    expect(CFB_SCHOOL_MAP.get(fifth!)?.conf).toBe('G5');

    const first = bracket.slice(0, 8);
    const second = bracket.slice(8, 16);
    const quarters = bracket.slice(16, 20);
    const semis = bracket.slice(20, 22);
    const seed = (id: string) => field.indexOf(id) + 1;
    expect(first.map(game => [seed(game.home), seed(game.away)])).toEqual([
      [16, 17], [9, 24], [12, 21], [13, 20], [11, 22], [14, 19], [10, 23], [15, 18],
    ]);
    expect(second.map(game => [seed(game.home), game.away])).toEqual(
      [1, 8, 5, 4, 6, 3, 7, 2].map((home, index) => [home, first[index].winner]),
    );
    expect(quarters.map(game => [game.home, game.away])).toEqual(
      [0, 2, 4, 6].map(index => [second[index].winner, second[index + 1].winner]),
    );
    expect(semis.map(game => [game.home, game.away])).toEqual([
      [quarters[0].winner, quarters[1].winner], [quarters[2].winner, quarters[3].winner],
    ]);
    expect(bracket.at(-1)).toMatchObject({ home: semis[0].winner, away: semis[1].winner, winner: champion });
    expect(new Set(bracket.slice(0, 16).map(game => game.venue))).toEqual(new Set(['campus']));
    expect(new Set(bracket.slice(16).map(game => game.venue))).toEqual(new Set(['neutral']));
    expect(new Set(bracket.map(game => game.winner === game.home ? game.away : game.home)).size).toBe(23);
  });

  it.each([
    { year: 2026, depth: true, count: 11 },
    { year: 2027, depth: true, count: 23 },
    { year: 2026, depth: false, count: 11 },
  ])('preserves the actual $year bracket and rejects an eliminated school reaching the final ($depth)', ({ year, depth, count }) => {
    const post = playSeason(year, depth);
    const { state } = post;
    state.natties.push({ season: year, team: post.champion });
    retainCfbSeason(state, post);
    const archive = readCfbSeasonArchive(state)[0];
    expect(archive.bracket).toEqual(post.bracket);
    expect(archive.bracket).toHaveLength(count);

    const damaged = structuredClone(state);
    const bracket = damaged.completedSeasons![0].bracket;
    const final = bracket.at(-1)!;
    const droppedSide = final.winner === final.home ? 'away' : 'home';
    const prior = bracket.slice(-3, -1).find(game => game.winner === final[droppedSide])!;
    final[droppedSide] = prior.home === prior.winner ? prior.away : prior.home;
    expect(final[droppedSide]).not.toBe(archive.bracket.at(-1)![droppedSide]);
    expect(final.winner).toBe(archive.champion);
    const original = JSON.stringify(damaged);
    expect(readCfbSeasonArchive(damaged)).toEqual([]);
    expect(JSON.stringify(damaged)).toBe(original);

    const malformedRounds = structuredClone(state);
    const rounds = malformedRounds.completedSeasons![0].bracket;
    rounds[0].name = 'CFP Semifinal';
    expect(readCfbSeasonArchive(malformedRounds)).toEqual([]);

    const duplicateEntrant = structuredClone(state);
    const opening = duplicateEntrant.completedSeasons![0].bracket;
    const openingLoser = opening[0].winner === opening[0].home ? 'away' : 'home';
    opening[0][openingLoser] = opening[1].home;
    expect(readCfbSeasonArchive(duplicateEntrant)).toEqual([]);
    expect(readCfbSeasonArchive(state)[0]).toEqual(archive);
  });
});
