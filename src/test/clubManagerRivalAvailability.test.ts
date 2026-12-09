import { describe, expect, it, vi } from 'vitest';
import { addDays, parseIsoDate } from '@/lib/calDate';

const rules = () => import('@/lib/clubManagerRivalAvailability');
const date = { y: 2026, m: 8, d: 22 };
const club = 'Arsenal';
const key = JSON.stringify(['now', club, 'Starting Forward', 'ST', 2001, 0]);
const reserveKey = JSON.stringify(['now', club, 'Reserve Forward', 'ST', 2002, 0]);
const keeperKey = JSON.stringify(['now', club, 'Starting Keeper', 'GK', 2000, 0]);
const addedTimeKey = JSON.stringify(['now', club, 'Added Time Substitute', 'CM', 2003, 0]);
const visitorKey = JSON.stringify(['now', 'Everton', 'Away Defender', 'CB', 2000, 0]);
function side(team: string, known: string[], subs: { key: string; minutes: number }[] = []) {
  const fillers = Array.from({ length: 7 - known.length }, (_, i) => JSON.stringify(['now', team, `Starter ${i}`, 'CB', 2000, 0]));
  const startedKeys = [...known, ...fillers];
  const players = startedKeys.map((key, index) => ({ key, minutes: index === 6 && subs.length ? 75 : 90 }));
  return { club: team, startedKeys, players: [...players, ...subs] };
}
const participants = [side(club, [key, keeperKey], [{ key: reserveKey, minutes: 15 }, { key: addedTimeKey, minutes: 0 }]), side('Everton', [visitorKey])];
const fixture = { season: 1, round: 0, date, key: 'Arsenal|Everton', seed: 17, sides: participants };

describe('Premier League rival availability', () => {
  it('settles both clubs atomically, with starters and substitutes using their actual minutes', async () => {
    const { createRivalAvailability, readRivalAvailability, settleRivalFixture } = await rules();
    const initial = createRivalAvailability(1);
    const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('changed the global match stream'); });
    try {
      const result = settleRivalFixture(initial, fixture);
      expect(result.settled).toBe(true);
      expect(initial).toEqual({ version: 1, season: 1, players: [], clubs: [] });
      expect(result).toEqual(settleRivalFixture(initial, fixture));
      expect(result.state.clubs.find(row => row[0] === club)?.[3]).toEqual(participants[0].startedKeys);
      expect(result.state.players.find(row => row[0] === key)?.[2]).toBe(90);
      expect(result.state.players.find(row => row[0] === reserveKey)?.[2]).toBe(15);
      expect(result.state.players.some(row => row[0] === addedTimeKey)).toBe(false);

      const restored = readRivalAvailability(JSON.stringify(result.state));
      expect(restored).toEqual(result.state);
      expect(settleRivalFixture(restored!, fixture)).toEqual({ state: restored, settled: false, injuries: [] });
      const replayOne = settleRivalFixture(initial, { ...fixture, sides: [participants[0]] });
      expect(replayOne.settled).toBe(true);
      const overlap = settleRivalFixture(replayOne.state, fixture);
      expect(overlap.state).toBe(replayOne.state);
      expect(overlap.settled).toBe(false);
      expect(overlap.injuries).toEqual([]);
    } finally {
      random.mockRestore();
    }
  });

  it('uses match load on compact turnarounds while leaving each projected rating and row intact', async () => {
    const { createRivalAvailability, rivalSelectionPreferences, settleRivalFixture } = await rules();
    const initial = createRivalAvailability(1);
    let result = settleRivalFixture(initial, fixture);
    for (let seed = 18; result.injuries.length && seed < 80; seed += 1) result = settleRivalFixture(initial, { ...fixture, seed });
    expect(result.injuries).toEqual([]);
    const freshReserve = JSON.stringify(['now', club, 'Fresh Forward', 'ST', 2002, 0]);
    const candidates = [
      { key, rating: 78, role: 'ATT' as const, name: 'Starting Forward' },
      { key: freshReserve, rating: 78, role: 'ATT' as const, name: 'Fresh Forward' },
      { key: keeperKey, rating: 78, role: 'GK' as const, name: 'Starting Keeper' },
    ];
    const ranked = (days: number) => rivalSelectionPreferences(result.state, {
      club, season: 1, round: 1, seed: fixture.seed, date: addDays(date, days),
    }, candidates);
    const close = ranked(3);
    const weekly = ranked(7);
    const reset = ranked(15);
    const row = (selection: typeof close, id: string) => selection.find(({ player }) => player.key === id)!;
    expect(row(close, key).player).toBe(candidates[0]);
    expect(row(close, key).player.rating).toBe(78);
    expect(row(close, key).recentLoad).toBeGreaterThan(row(weekly, key).recentLoad);
    expect(row(close, key).preference).toBeLessThan(row(weekly, key).preference);
    expect(row(close, freshReserve).preference - row(close, key).preference).toBeGreaterThan(
      row(weekly, freshReserve).preference - row(weekly, key).preference,
    );
    expect(close.find(({ player }) => player.role === 'ATT')?.player.key).toBe(freshReserve);
    expect(weekly.find(({ player }) => player.role === 'ATT')?.player.key).toBe(key);
    expect(row(close, keeperKey).preference).toBeGreaterThan(row(close, key).preference);
    expect(row(reset, key).recentLoad).toBe(0);
    expect(ranked(3)).toEqual(close);
    const withoutLoad = rivalSelectionPreferences({ ...result.state, players: [] }, {
      club, season: 1, round: 1, seed: fixture.seed, date: addDays(date, 3),
    }, candidates);
    expect(withoutLoad.find(({ player }) => player.role === 'ATT')?.player.key).toBe(key);
  });

  it('carries a dated injury by identity across a transfer and summer, then clears selection on the exact date', async () => {
    const { createRivalAvailability, rivalPlayerReady, rivalSelectionPreferences, settleRivalFixture } = await rules();
    const initial = createRivalAvailability(1);
    let result = settleRivalFixture(initial, fixture);
    for (let seed = 18; !result.injuries.some(row => row.key === key) && seed < 250; seed += 1) {
      result = settleRivalFixture(initial, { ...fixture, seed });
    }
    const injury = result.injuries.find(row => row.key === key)!;
    expect(injury?.club).toBe(club);
    const back = parseIsoDate(injury.matchInjury.returnDate);
    const justBefore = addDays(back, -1);
    expect(rivalPlayerReady(result.state, key, addDays(date, -1))).toBe(true);
    expect(rivalPlayerReady(result.state, key, date)).toBe(false);
    expect(rivalPlayerReady(result.state, key, justBefore)).toBe(false);
    const rolled = createRivalAvailability(2, result.state, addDays(date, 1));
    expect(rolled.clubs).toEqual([]);
    expect(rivalPlayerReady(rolled, key, justBefore)).toBe(false);
    const candidate = { key, rating: 99, role: 'ATT' as const };
    const afterMove = { club: 'Coventry City', season: 2, round: 0, date: justBefore, seed: 17 };
    expect(rivalSelectionPreferences(rolled, afterMove, [candidate])).toEqual([]);
    expect(rivalSelectionPreferences(rolled, { ...afterMove, date: back }, [candidate])[0]?.player).toBe(candidate);
    expect(rivalPlayerReady(rolled, key, back)).toBe(true);
    const destination = side('Coventry City', [key]);
    const tooSoon = settleRivalFixture(rolled, { ...fixture, ...afterMove, sides: [destination] });
    expect(tooSoon.state).toBe(rolled);
    expect(tooSoon.settled).toBe(false);
    const ready = settleRivalFixture(rolled, { ...fixture, ...afterMove, date: back, sides: [destination] });
    expect(ready.settled).toBe(true);
  });

  it('drops expired workload after a break while retaining the actual prior XI', async () => {
    const { createRivalAvailability, readRivalAvailability, settleRivalFixture } = await rules();
    const initial = createRivalAvailability(1);
    let first = settleRivalFixture(initial, fixture);
    for (let seed = 18; first.injuries.length && seed < 80; seed += 1) first = settleRivalFixture(initial, { ...fixture, seed });
    expect(first.injuries).toEqual([]);
    const afterBreak = settleRivalFixture(first.state, {
      ...fixture, round: 1, date: addDays(date, 15), key: 'Tottenham|Bournemouth',
      sides: [side('Tottenham', []), side('Bournemouth', [])],
    });
    expect(afterBreak.settled).toBe(true);
    expect(afterBreak.state.players.some(row => row[0] === key)).toBe(false);
    expect(afterBreak.state.clubs.find(row => row[0] === club)?.[3]).toEqual(participants[0].startedKeys);
    expect(readRivalAvailability(JSON.stringify(afterBreak.state))).toEqual(afterBreak.state);
  });

  it('rejects bad minutes, duplicate identities, forged starters, stale dates and corrupt serialized injuries', async () => {
    const { createRivalAvailability, readRivalAvailability, settleRivalFixture } = await rules();
    const initial = createRivalAvailability(1);
    const valid = settleRivalFixture(initial, fixture);
    const side = participants[0];
    const foreign = participants[1];
    const fullStarts = [...side.startedKeys, 'eighth', 'ninth', 'tenth', 'eleventh'];
    for (const invalid of [
      { ...fixture, season: 2 },
      { ...fixture, sides: [side, { ...foreign, players: [{ key, minutes: 90 }, ...foreign.players.slice(1)], startedKeys: [key, ...foreign.startedKeys.slice(1)] }] },
      { ...fixture, sides: [{ ...side, startedKeys: [visitorKey, ...side.startedKeys.slice(1)] }] },
      { ...fixture, sides: [{ ...side, players: [{ key, minutes: 121 }, ...side.players.slice(1)] }] },
      { ...fixture, sides: [{ ...side, startedKeys: fullStarts, players: [...fullStarts.map(key => ({ key, minutes: 90 })), { key: reserveKey, minutes: 1 }] }] },
    ]) expect(settleRivalFixture(initial, invalid).state).toBe(initial);
    expect(settleRivalFixture(valid.state, { ...fixture, round: 1, date: addDays(date, -1) }).state).toBe(valid.state);
    const broken = { ...initial, players: [[key, '2026-08-22', 90, { injuredOn: '2026-08-22', returnDate: '2026-08-22', days: 4 }]] };
    expect(readRivalAvailability(broken)).toBeNull();
    expect(readRivalAvailability({ ...valid.state, clubs: [...valid.state.clubs, valid.state.clubs[0]] })).toBeNull();
  });
});
