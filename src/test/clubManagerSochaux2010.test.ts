import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { MAINZ_2010 } from '@/data/clubManagerMainz2010';
import { SOCHAUX_2010, sochaux10, sochauxRoles10 } from '@/data/clubManagerSochaux2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, FORMATIONS, heldPositions, loadCareer, loanIn, oppRosterFor, pickTacticsXI,
  registerLeagueOverrides, signingPositions, startCareer, startNegotiation, trimCareer,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Sochaux 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = 'Sochaux', old = false) {
  const s = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalTransferCover: 1,
    ...(old ? { historicalRoster: MAINZ_2010 } : { historicalRoster: SOCHAUX_2010 }),
  });
  const saved = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(saved.historicalRoster).toBe(old ? MAINZ_2010 : SOCHAUX_2010);
  expect(saved.squad).toEqual(s.squad);
  return saved;
}

it('keeps the old 16 registrations intact and changes only Sochaux in the new edition', () => {
  const old = eraRosters('era2010', MAINZ_2010);
  const snapshot = JSON.stringify(old);
  const current = eraRosters('era2010', SOCHAUX_2010);
  expect(Object.keys(current)).toEqual(Object.keys(old));
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(current[c]))).toEqual(['Sochaux']);
  expect(old.Sochaux).toHaveLength(16);
  expect(current.Sochaux).toHaveLength(26);
  for (const p of old.Sochaux) expect(current.Sochaux.find(q => q.n === p.n)).toMatchObject(p);
  for (const p of current.Sochaux) {
    expect(Object.values(current).flat().filter(q => q.n === p.n && q.a === p.a)).toHaveLength(1);
  }
  const legacy = open('Sochaux', true);
  expect(legacy.squad.some(p => p.name === 'Carlão')).toBe(false);
  expect(heldPositions(legacy.squad.find(p => p.name === 'Ryad Boudebouz')!)).toEqual(['CAM']);
  expect(open('Mainz').mainzDeal).toBe('scheduled');
  expect(JSON.stringify(old)).toBe(snapshot);
});

it('carries the window prices into the opening preview and identifies the reserve estimate', () => {
  const edition = clubEditions('Sochaux').find(e => e.id === 'era2010')!;
  const before = openingSnapshot(edition, MAINZ_2010)!;
  const after = openingSnapshot(edition, SOCHAUX_2010)!;
  expect(before.players).toHaveLength(16);
  expect(after.players.filter(p => p.details?.estimated).map(p => p.name)).toEqual(['Geoffrey Tulasne']);
  const s = open();
  expect(s.squad.find(p => p.name === 'Carlão')).toMatchObject({ value: 1.134, age: 23 });
  expect(s.squad.find(p => p.name === 'Mathieu Peybernes')).toMatchObject({ value: .1215, age: 19 });
  for (const [, , name, position, nation, age, , extra] of sochaux10) {
    const p = s.squad.find(q => q.name === name)!;
    expect(p).toMatchObject({ position, nation, age });
    expect(heldPositions(p)).toEqual([position, ...(extra ?? [])]);
    expect(after.players.find(q => q.name === name)?.details?.value).toBe(p.value);
  }
});

it('fills eleven distinct slots with recorded players in both lineup modes', () => {
  const { squad } = open();
  expect(squad).toHaveLength(26);
  expect(squad.filter(p => p.generated || p.isYouth || p.openingLoan)).toEqual([]);
  expect(FORMATIONS).toHaveLength(17);
  for (const f of FORMATIONS) for (const fresh of [true, false]) {
    const ids = pickTacticsXI(squad, f, fresh);
    expect(ids).toHaveLength(11);
    expect(new Set(ids).size).toBe(11);
    expect(ids.every((id, i) => heldPositions(squad.find(p => p.id === id)!)
      .some(pos => f.slots[i].allowed.includes(pos)))).toBe(true);
  }
});

it('keeps secondary roles with the original registration, including outside France', () => {
  const s = open('Arsenal');
  const market = buildMarket(s);
  for (const name of ['Carlão', 'Ryad Boudebouz', 'Vincent Nogueira', 'Loïc Poujol']) {
    const rows = market.filter(p => p.name === name);
    expect(rows.map(p => p.club)).toEqual(['Sochaux']);
    const p = rows[0];
    const roles = sochaux10.find(row => row[2] === name)![7]!;
    expect(signingPositions(s, p)).toEqual([p.position, ...roles]);
    const key = JSON.stringify(['era2010', 'Sochaux', name, p.position, 2010 - p.age, 0]);
    const moved = { ...p, worldRosterKey: key, age: p.age + 1 };
    expect(sochauxRoles10('Arsenal', 1, moved)).toEqual(roles);
    expect(sochauxRoles10('Arsenal', 1, { ...moved, generated: true })).toBeUndefined();
    expect(sochauxRoles10('Arsenal', 1, { ...moved, isYouth: true })).toBeUndefined();
    expect(sochauxRoles10('Sochaux', 0, { ...p, worldRosterKey: key + 'x' })).toBeUndefined();
  }
});

it('refuses missing and stale listings across editions without charging the club', () => {
  const current = open('Arsenal');
  const old = open('Arsenal', true);
  const first = startCareer('Arsenal', 'era2010');
  const card = buildMarket(current).find(p => p.name === 'Carlão')!;
  const before = JSON.stringify([old, current, first]);
  for (const s of [old, first]) {
    expect(buildMarket(s).some(p => p.name === card.name)).toBe(false);
    for (const p of [card, { ...card, club: 'PSG' }]) {
      expect(buyPlayer(s, p)).toBeNull();
      expect(loanIn(s, p)).toBeNull();
      expect(startNegotiation(s, p)).toBeNull();
    }
    const own = buildMarket(s).find(p => p.name === 'Ryad Boudebouz')!;
    expect(buyPlayer(s, own)?.squad.at(-1)?.name).toBe(own.name);
  }
  for (const tamper of [{ price: .01 }, { club: 'PSG' }, { age: card.age - 1 }, { rating: 91 }, { worldRosterKey: 'wrong' }]) {
    expect(buyPlayer(current, { ...card, ...tamper })).toBeNull();
    expect(loanIn(current, { ...card, ...tamper })).toBeNull();
  }
  expect(JSON.stringify([old, current, first])).toBe(before);
  expect(startNegotiation(current, card)?.negotiation?.player.name).toBe(card.name);
  expect(loanIn(current, card)?.squad.at(-1)?.onLoan).toBe(true);
  const next = buyPlayer(current, card)!;
  const loaded = loadCareer(JSON.stringify(trimCareer(next)))!;
  expect(loaded.budget).toBe(Math.round((current.budget - card.price) * 10) / 10);
  expect(loaded.squad.filter(p => p.name === card.name)).toHaveLength(1);
  expect(heldPositions(loaded.squad.find(p => p.name === card.name)!)).toEqual(['CDM', 'CB', 'CM', 'LM', 'RM']);
  expect(oppRosterFor(loaded, 'Sochaux').some(p => p.n === card.name)).toBe(false);
  expect(buyPlayer(loaded, card)).toBeNull();
});
