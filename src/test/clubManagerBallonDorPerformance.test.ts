import { describe, expect, it } from 'vitest';
import { ballonDorReason, performanceBallonDor } from '@/lib/clubManagerBallonDor';
import { cupScorerRace, newCupScorerLedger, recordCupScorerRound } from '@/lib/clubManagerCupScorers';
import type { ClubSeasonAward } from '@/lib/clubManager';

const league = (name: string, club: string, goals: number, assists: number, sheets = 0) => ({ name, club, goals, assists, sheets });
const champion: ClubSeasonAward = {
  leagues: 1, winner: { club: 'City', points: 12, evidence: [
    { kind: 'league-winner', league: 'First division', points: 4 },
    { kind: 'played-ucl', stage: 'winner', points: 8 },
  ] },
};
function europeanGoals(name: string, club: string, goals: number) {
  const book = recordCupScorerRound(newCupScorerLedger(), 0, Array.from({ length: goals }, () => ({ id: name, name, club })));
  return cupScorerRace(book, 1, true);
}

describe('season performances decide the world player vote', () => {
  it('names a single goal, assist or clean sheet in current and saved ballots', () => {
    const line = { kind: 'league-performance', goals: 1, assists: 1, sheets: 1 } as const;
    expect(ballonDorReason(line)).toBe('1 league goal, 1 league assist, 1 league clean sheet');
    expect(ballonDorReason({ ...line, goals: 2, assists: 2, sheets: 2 })).toBe('2 league goals, 2 league assists, 2 league clean sheets');
    expect(ballonDorReason({ kind: 'cup-goals', competition: 'ucl', goals: 1 })).toBe('1 Champions League goal');
    expect(ballonDorReason({ kind: 'league-goals', goals: 1, estimated: true })).toBe('1 estimated league goal');
  });

  it('a prolific runner-up beats the champion, whose unused star receives no votes', () => {
    const rows = performanceBallonDor([
      league('Finisher', 'Town', 29, 4), league('Regular', 'City', 8, 4), league('Unused', 'City', 0, 0),
    ], [], champion, null);
    expect(rows.map(row => [row.name, row.score])).toEqual([['Finisher', 31.5], ['Regular', 14]]);
    expect(rows[1].evidence).toContainEqual({ kind: 'played-ucl', stage: 'winner' });
    expect(performanceBallonDor([], [], champion, null)).toEqual([]);
  });
  it('rewards creation and personal defensive records', () => {
    const players = [league('Forward', 'Town', 18, 2), league('Creator', 'Village', 3, 21), league('Keeper', 'United', 0, 0, 15), league('Defender', 'Rovers', 2, 5, 14)];
    expect(performanceBallonDor(players, [], undefined, null).map(row => [row.name, row.score]))
      .toEqual([['Creator', 27.8], ['Defender', 25.1], ['Keeper', 22.5], ['Forward', 19.3]]);
    const fewerStops = players.map(p => p.name === 'Defender' ? { ...p, sheets: 3 } : p);
    expect(performanceBallonDor(fewerStops, [], undefined, null).at(-1)?.name).toBe('Defender');
  });
  it('lets a foreign player win from verified European scores alone and refuses a broken ledger', () => {
    const local = [league('Scorer', 'Town', 22, 2)];
    const race = europeanGoals('Away scorer', 'Foreign club', 11);
    const rank = (status: typeof race.status) => performanceBallonDor(local, [{ competition: 'ucl', race: { ...race, status } }], undefined, null);
    expect(rank(race.status)[0]).toMatchObject({ name: 'Away scorer', score: 33, evidence: [{ kind: 'cup-goals', competition: 'ucl', goals: 11 }] });
    expect(rank('unavailable').map(row => row.name)).toEqual(['Scorer']);
    expect(performanceBallonDor(local, [{ competition: 'uel', race }], undefined, null)[0].score).toBe(27.5);
  });
  it('uses a secondary competition once, keeps club stints apart and discloses a partial book', () => {
    const players = [league('Finisher', 'Town', 16, 4), league('Finisher', 'Town', 1, 2), league('Finisher', 'City', 8, 1)];
    const race = europeanGoals('Finisher', 'Town', 4);
    const rows = performanceBallonDor(players, [{ competition: 'cup', race }], undefined, 12);
    expect(rows.map(row => [row.club, row.score])).toEqual([['Town', 20.5], ['City', 8.6]]);
    expect(ballonDorReason(rows[0].evidence[0])).toContain('since league tracking began');
    expect(ballonDorReason(rows[0].evidence[1])).toBe('4 domestic cup goals');
  });
  it('team medals separate a close vote and the same inputs preserve the ordering', () => {
    const players = [league('A', 'Town', 20, 5), league('B', 'City', 18, 5)];
    expect(performanceBallonDor(players, [], undefined, null)[0].name).toBe('A');
    const voted = performanceBallonDor(players, [], champion, null);
    expect(voted[0]).toMatchObject({ name: 'B', score: 24.6 });
    expect(performanceBallonDor([...players].reverse(), [], champion, null)).toEqual(voted);
  });
});
