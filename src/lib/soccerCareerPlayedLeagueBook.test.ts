import { describe, expect, it } from 'vitest';
import { parseIsoDate } from './calDate';
import { createRivalAvailability, type RivalAvailability } from './clubManagerRivalAvailability';
import {
  bookPlayerRow, creditPlayedBookGoal, playedBookSide, readBookPlayer, validBookManifest,
  PLAYED_PREMIER_BOOK_V1, PLAYED_PREMIER_DEPTH_V1, type PlayedBookPlayer,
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

describe('played Premier League academy depth', () => {
  function leftBacks() {
    const group = players('Home');
    group[2].ovr = 86;
    group[3].ovr = 78;
    const youth: PlayedBookPlayer = { id: 'home-academy-lb', name: 'Academy Left Back', pos: 'LB', ovr: 82,
      identity: 'fictional', academy: true };
    return { roster: [...group, youth], senior: group[2], youth };
  }

  it('retains the old five-field player encoding and validates the depth edition before using academy data', () => {
    const regular = bookPlayerRow(players('Home')[2]);
    const { youth } = leftBacks();
    const academy = bookPlayerRow(youth);
    expect(regular).toHaveLength(5);
    expect(academy).toEqual([youth.id, youth.name, 'LB', 82, 'fictional', true]);
    expect(readBookPlayer(regular)).not.toHaveProperty('academy');
    expect(readBookPlayer(academy)).toEqual(youth);
    const manifest = { version: PLAYED_PREMIER_BOOK_V1, schedule: 'premier-simulated-rounds-v1', avatar: bookPlayerRow(avatar),
      rosters: [{ players: players('Home').map(bookPlayerRow) }] };
    expect(validBookManifest(manifest, 1, year)).toBe(true);
    const marked = { ...manifest, depth: PLAYED_PREMIER_DEPTH_V1, rosters: [{ players: [...manifest.rosters[0].players, academy] }] };
    expect(validBookManifest(marked, 1, year)).toBe(true);
    expect(validBookManifest({ ...marked, depth: undefined }, 1, year)).toBe(false);
    expect(validBookManifest({ ...manifest, depth: 'unknown-depth' }, 1, year)).toBe(false);
  });

  it('promotes a healthy natural academy cover only into the open left-back role until the senior returns', () => {
    const { roster, senior, youth } = leftBacks();
    const injured: RivalAvailability = { ...state,
      players: [[senior.id, '2028-08-12', 90, { injuredOn: '2028-08-12', returnDate: '2028-08-20', days: 7 }]],
    };
    const selected = playedBookSide(injured, match, roster, undefined, PLAYED_PREMIER_DEPTH_V1)!;
    expect(selected.starters).toContain(youth);
    expect(selected.callUps).toContainEqual({ player: youth, role: 'starter', reason: 'injury-cover', replaces: senior });
    expect(selected.unavailable.map(row => row.id)).toContain(senior.id);
    const healed = playedBookSide(injured, { ...match, date: parseIsoDate('2028-08-20') }, roster,
      undefined, PLAYED_PREMIER_DEPTH_V1)!;
    expect(healed.starters).toContain(senior);
    expect(healed.callUps?.some(row => row.role === 'starter' && row.player.id === youth.id)).toBe(false);
    expect(playedBookSide(injured, match, roster)?.callUps).toBeUndefined();
  });

  it('rotates one near-rated natural cover into the same role after accumulated minutes', () => {
    const { roster, senior, youth } = leftBacks();
    const initial = playedBookSide(state, match, roster)!;
    const settledDate = '2028-08-12';
    const next = { ...match, round: 1 };
    const settled = { ...state, clubs: [['Home', 0, settledDate, initial.starters.map(player => player.id)]] } as const;
    const heavilyUsed: RivalAvailability = { ...settled, players: [[senior.id, settledDate, 140]] };
    const selected = playedBookSide(heavilyUsed, next, roster, undefined, PLAYED_PREMIER_DEPTH_V1)!;
    expect(selected.callUps).toContainEqual({ player: youth, role: 'starter', reason: 'recent-load', replaces: senior });
    expect(selected.starters.filter(player => !initial.starters.includes(player))).toEqual([youth]);
    const rested = playedBookSide(settled, next, roster, undefined, PLAYED_PREMIER_DEPTH_V1)!;
    expect(rested.starters).toEqual(initial.starters);
  });

  it('uses committed starts to share the same natural vacancy without replacing another incumbent', () => {
    const { roster, senior, youth } = leftBacks();
    const regular = { ...youth, id: 'more-used-left-back', name: 'More-used academy cover', ovr: 83 };
    const squad = [...roster, regular];
    const initial = playedBookSide(state, match, squad)!;
    const injured: RivalAvailability = { ...state,
      clubs: [['Home', 0, '2028-08-12', initial.starters.map(player => player.id)]],
      players: [[senior.id, '2028-08-12', 90, { injuredOn: '2028-08-12', returnDate: '2028-08-20', days: 7 }]],
    };
    const pastUse = new Map([[regular.id, { starts: 5, minutes: 375, matches: 5, bench: 0 }]]);
    const rounds = Array.from({ length: 8 }, (_, index) => ({ ...match, round: index + 1 }));
    const next = rounds.find(fixture => playedBookSide(injured, fixture, squad, undefined, PLAYED_PREMIER_DEPTH_V1, pastUse)
      ?.starters.includes(youth));
    expect(next).toBeDefined();
    const newer = playedBookSide(injured, next!, squad, undefined, PLAYED_PREMIER_DEPTH_V1, pastUse)!;
    const neutral = playedBookSide(injured, next!, squad, undefined, PLAYED_PREMIER_DEPTH_V1)!;
    expect(neutral.starters).toContain(regular);
    expect(newer.starters).toEqual(neutral.starters.map(player => player.id === regular.id ? youth : player));
    expect(newer.callUps).toContainEqual({ player: youth, role: 'starter', reason: 'injury-cover', replaces: senior });
  });

  it('records an actual natural substitution and keeps an unused academy bench place separate from minutes', () => {
    const { roster, youth } = leftBacks();
    const played = Array.from({ length: 24 }, (_, round) => playedBookSide(state, { ...match, round }, roster,
      undefined, PLAYED_PREMIER_DEPTH_V1)!);
    const cameo = played.find(side => side.substitutions?.some(row => row.incoming.id === youth.id));
    const unused = played.find(side => side.callUps?.some(row => row.player.id === youth.id && row.role === 'bench')
      && !side.appearances.some(row => row.player.id === youth.id));
    expect(cameo).toBeDefined();
    expect(unused).toBeDefined();
    const swap = cameo!.substitutions!.find(row => row.incoming.id === youth.id)!;
    expect(swap.outgoing.pos).toBe('LB');
    expect(cameo!.appearances.find(row => row.player.id === youth.id)?.onAt).toBe(swap.minute);
    expect(cameo!.appearances.find(row => row.player.id === swap.outgoing.id)?.offAt).toBe(swap.minute);
    for (const side of played) {
      expect(side.substitutions!.length).toBeLessThanOrEqual(5);
      expect(new Set(side.substitutions!.map(row => row.minute)).size).toBeLessThanOrEqual(3);
      expect(side.appearances.reduce((minutes, row) => minutes + row.offAt - row.onAt, 0)).toBe(990);
    }
  });
});
