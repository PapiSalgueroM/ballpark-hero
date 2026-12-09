import { describe, expect, it } from 'vitest';
import { parseIsoDate } from './calDate';
import { createRivalAvailability } from './clubManagerRivalAvailability';
import {
  creditPlayedBookGoal, playedBookSide, type PlayedBookPlayer,
} from './soccerCareerPlayedLeagueBook';

const players = (club: string): PlayedBookPlayer[] => (
  ['GK', 'GK', 'LB', 'LB', 'CB', 'CB', 'CB', 'CB', 'RB', 'RB', 'CDM', 'CM', 'CM', 'CAM', 'CAM', 'LW', 'LW', 'RW', 'RW', 'ST', 'ST', 'ST'] as const
).map((pos, index) => ({
  id: `${club}-${index}`,
  name: `${club} ${pos} ${index + 1}`,
  pos,
  ovr: 86 - Math.floor(index / 2),
  identity: 'fictional',
}));

const year = 2028;
const match = { season: year, round: 0, date: parseIsoDate('2028-08-19'), seed: 'test-league', club: 'Home' };
const avatar: PlayedBookPlayer = { id: 'avatar', name: 'Player Career', pos: 'CM', ovr: 76, identity: 'you' };
const state = createRivalAvailability(year);

describe('played league match team and credits', () => {
  it('reserves an actual substitute place for the avatar and limits the other changes to the same match rules', () => {
    const roster = players('Home');
    const team = playedBookSide(state, match, roster, { player: avatar, appearance: { onAt: 71, offAt: 91 } })!;
    expect(team.starters).toHaveLength(11);
    expect(team.bench).toHaveLength(9);
    expect(team.starters.map(player => player.id)).not.toContain(avatar.id);
    expect(team.bench.map(player => player.id)).toContain(avatar.id);
    expect(team.appearances.find(player => player.player.id === avatar.id)).toMatchObject({ onAt: 71, offAt: 91 });
    expect(team.appearances.filter(player => player.onAt > 1).length).toBeLessThanOrEqual(5);
    expect(new Set(team.appearances.filter(player => player.onAt > 1).map(player => player.onAt)).size).toBeLessThanOrEqual(3);
    for (let minute = 1; minute <= 90; minute++) {
      expect(team.appearances.filter(player => player.onAt <= minute && minute < player.offAt)).toHaveLength(11);
    }
    expect(playedBookSide(state, match, roster, { player: avatar, appearance: { onAt: 71, offAt: 91 } })).toEqual(team);
  });

  it('omits an injured keeper until their exact return date and keeps eligible replacement in goal', () => {
    const roster = players('Home');
    roster[0].ovr++;
    const injured = {
      ...state,
      players: [[roster[0].id, '2028-08-12', 90, { injuredOn: '2028-08-12', returnDate: '2028-08-20', days: 7 }]] as const,
    };
    const before = playedBookSide(injured, match, roster)!;
    expect(before.starters[0].id).toBe(roster[1].id);
    expect(before.unavailable.map(player => player.id)).toContain(roster[0].id);
    const after = playedBookSide(injured, { ...match, date: parseIsoDate('2028-08-20') }, roster)!;
    expect(after.starters[0].id).toBe(roster[0].id);
    expect(after.unavailable.map(player => player.id)).not.toContain(roster[0].id);
  });

  it('credits the saved avatar goal and assist only during their actual minutes', () => {
    const team = playedBookSide(state, match, players('Home'), { player: avatar, appearance: { onAt: 71, offAt: 91 } })!;
    expect(creditPlayedBookGoal('saved-shot', team.appearances, 83, 'player')).toMatchObject({ scorer: avatar });
    const composed = creditPlayedBookGoal('saved-pass', team.appearances, 76, 'assist');
    expect(composed).toMatchObject({ kind: 'open', assist: avatar, scorer: expect.objectContaining({ identity: 'fictional' }) });
    expect(composed?.scorer?.id).not.toBe(avatar.id);
    expect(creditPlayedBookGoal('before-entry', team.appearances, 70, 'assist')).toBeNull();
    const regular = creditPlayedBookGoal('real-goal-minute', team.appearances, 74)!;
    const onPitch = team.appearances.filter(player => player.onAt <= 74 && 74 < player.offAt).map(player => player.player.id);
    if (regular.scorer) expect(onPitch).toContain(regular.scorer.id);
    if (regular.assist) expect(onPitch).toContain(regular.assist.id);
  });

  it('uses emergency cover for a thin squad and an injured keeper without exceeding eleven players', () => {
    const thin = players('Home').slice(0, 11);
    const team = playedBookSide(state, match, thin)!;
    expect(team.starters).toHaveLength(11);
    expect(team.starters.filter(player => player.pos === 'GK')).toHaveLength(1);
    expect(team.starters.find(player => player.id === thin[1].id)?.pos).toBe('CB');

    const keeper = { ...avatar, pos: 'GK' } as const;
    const outfield = players('Home').filter(player => player.pos !== 'GK');
    const withKeeper = playedBookSide(state, match, outfield, { player: keeper, appearance: { onAt: 1, offAt: 26 } })!;
    expect(withKeeper.appearances.find(row => row.player.id === keeper.id)?.offAt).toBe(26);
    expect(withKeeper.appearances.filter(row => row.onAt <= 26 && row.offAt > 26 && row.player.pos === 'GK')).toHaveLength(1);
    expect(withKeeper.appearances.filter(row => row.onAt <= 26 && row.offAt > 26)).toHaveLength(11);
  });
});
