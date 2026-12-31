import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import {
  ensureAllEraRosters, freeAgentBlock, freeAgentPositions, heldPositions, loadCareer, recordActualRosterTransfer,
  registerLeagueOverrides, signFreeAgent, startCareer, trimCareer,
} from '@/lib/clubManager';
import { UDINESE_2010 } from '@/data/clubManagerUdinese2010';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Released positions'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

it.each([
  ['era2005', 'Nancy', 'Monsef Zerka', ['RB', 'ST']],
  ['era2010', 'Sochaux', 'Carlão', ['CB', 'CM', 'LM', 'RM']],
  ['era2010', 'Sochaux', 'Ryad Boudebouz', ['CM', 'LM', 'RM', 'RW']],
  ['era2010', 'Bologna', 'Federico Casarini', ['CAM', 'LM', 'RB', 'RM']],
  ['era2010', 'Deportivo La Coruña', 'Diego Seoane', ['LB']],
  ['era2015', 'Watford', 'Craig Cathcart', ['RB']],
  ['era2020', 'Levante', 'Jorge de Frutos', ['LW']],
] as const)('restores the original %s roles when %s releases %s without a position list', (era, club, name, roles) => {
  const open = (team: string) => startCareer(team, era, undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, latestRosters: true, inSeasonRatings: true,
  });
  const former = open(club).squad.find(p => p.name === name)!;
  expect(heldPositions(former)).toEqual([former.position, ...roles]);
  const state = recordActualRosterTransfer(open('Arsenal'), {
    ...former, contractYears: 0, verifiedPositions: undefined,
  }, club, null, 'release');
  const record = worldRosterView(state)!.records.find(r => r.origin.name === name)!;
  expect(record.status).toBe('released');
  state.freeAgents = [{
    worldRosterKey: record.key, name, position: former.position, age: former.age,
    rating: former.rating, value: former.value, reason: 'expired', since: 1,
  }];
  const wrong = { ...state, freeAgents: [{ ...state.freeAgents[0], worldRosterKey: record.key + '0' }] };
  expect(freeAgentBlock(wrong, wrong.freeAgents[0])).toBe('notInPool');
  expect(signFreeAgent(wrong, name)).toBeNull();
  expect(freeAgentPositions(wrong, wrong.freeAgents[0])).toEqual([former.position]);
  const before = JSON.stringify(state);
  const preview = freeAgentPositions(state, state.freeAgents[0]);
  expect(preview).toEqual([former.position, ...roles]);
  expect(JSON.stringify(state)).toBe(before);
  expect(freeAgentBlock(state, state.freeAgents[0])).toBeNull();
  const signed = signFreeAgent(state, name)!;
  const saved = loadCareer(JSON.stringify(trimCareer(signed)))!;
  const arrived = saved.squad.filter(p => p.name === name);
  expect(arrived).toHaveLength(1);
  expect(arrived[0].worldRosterKey).toBe(record.key);
  expect(heldPositions(arrived[0])).toEqual([former.position, ...roles]);
  expect(heldPositions(arrived[0])).toEqual(preview);
  expect(signFreeAgent(saved, name)).toBeNull();
});

it('keeps the older Deportivo registration and the saved positions even without a key on the listing', () => {
  const open = (team: string) => startCareer(team, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, historicalRoster: UDINESE_2010, historicalTransferCover: 1,
  });
  const club = 'Deportivo La Coruña';
  const name = 'Diego Seoane';
  const former = open(club).squad.find(p => p.name === name)!;
  expect(heldPositions(former)).toEqual(['RB']);
  const state = recordActualRosterTransfer(open('Arsenal'), {
    ...former, contractYears: 0, verifiedPositions: ['RM'],
  }, club, null, 'release');
  const record = worldRosterView(state)!.records.find(r => r.origin.name === name)!;
  state.freeAgents = [{
    name, position: former.position, age: former.age, rating: former.rating,
    value: former.value, reason: 'expired', since: 1,
  }];
  const signed = signFreeAgent(state, name)!;
  const saved = loadCareer(JSON.stringify(trimCareer(signed)))!;
  expect(saved.historicalRoster).toBe(UDINESE_2010);
  expect(freeAgentPositions(state, state.freeAgents[0])).toEqual(['RB', 'RM']);
  const arrived = saved.squad.find(p => p.name === name)!;
  expect(arrived.worldRosterKey).toBe(record.key);
  expect(heldPositions(arrived)).toEqual(['RB', 'RM']);
});
