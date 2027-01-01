// @vitest-environment node
import { expect, it } from 'vitest';
import { worldRosterClub, worldRosterView, type WorldRosterRecord, type WorldRosterState } from '@/lib/clubManagerWorldRoster';

function record(from: string, owner: string, name: string, age = 24): WorldRosterRecord {
  const origin = { club: from, name, position: 'ST' as const, birthYear: 2026 - age, since: 0 };
  const key = JSON.stringify(['now', from, name, 'ST', origin.birthYear, 0]);
  return { origin, key, year: 2026, status: 'owned', owner,
    player: { id: key, name, position: 'ST', rating: 76, age, fitness: 90, morale: 72, injuryWeeks: 0,
      suspendedMatches: 0, isYouth: false, seasonGoals: 0, seasonAssists: 0, worldRosterKey: key } };
}

function context(...records: WorldRosterRecord[]) {
  const worldRoster: WorldRosterState = { version: 1, eraId: 'now', records };
  return { season: 1, startYear: 2026, eraId: 'now', worldRoster };
}

it('applies a carried identity even when neither source nor buyer is the club being read', () => {
  const sold = record('Torino', 'Napoli', 'Vito');
  const other = record('Pisa', 'Inter', 'Fabio');
  const state = context(sold, other);
  const before = JSON.stringify(state);
  expect(worldRosterView(state)).toBeTruthy();
  expect(worldRosterClub(state, 'Roma', [sold.player])).toEqual([]);
  expect(worldRosterClub(state, 'Pisa', [sold.player])).toEqual([]);
  expect(worldRosterClub(state, 'Inter', [sold.player])).toEqual([other.player]);
  expect(JSON.stringify(state)).toBe(before);
});

it('keeps the first matching original registration in older careers with adjacent birth years', () => {
  const sold = record('Torino', 'Napoli', 'Paolo', 25);
  const held = record('Torino', 'Torino', 'Paolo', 24);
  const original = { ...held.player, worldRosterKey: undefined };
  const another = record('Roma', 'Torino', 'Nicola');
  const local = context(sold, another, held);
  expect(worldRosterClub(local, 'Torino', [original])).toEqual([another.player, held.player]);
  expect(worldRosterClub(context(held, another, sold), 'Torino', [original])).toEqual([held.player, another.player]);
  expect(worldRosterClub({ ...local, worldRoster: { ...local.worldRoster, curve: 2 } },
    'Torino', [original])).toEqual([held.player, another.player]);
});

it('rebuilds after replacement and never shares a mutable player between roster reads', () => {
  const sold = record('Torino', 'Napoli', 'Franco');
  const state = context(sold);
  const roster = worldRosterClub(state, 'Napoli', []);
  expect(roster).toEqual([sold.player]);
  roster[0].rating = 12;
  expect(worldRosterClub(state, 'Napoli', [])[0].rating).toBe(76);
  state.worldRoster.records = [{ ...sold, owner: 'Udinese' }];
  expect(worldRosterClub(state, 'Napoli', [])).toEqual([]);
  expect(worldRosterClub(state, 'Udinese', [])).toEqual([sold.player]);
  expect(worldRosterClub({ ...state, season: 2 }, 'Udinese', [])).toEqual([]);
});
