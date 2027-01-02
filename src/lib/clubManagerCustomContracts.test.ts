import { afterEach, expect, it, vi } from 'vitest';
import {
  customBoardPreview, engineRegistrations, loadCareer, restoreCustomContracts, restoreEngineRegistrations,
  startCareer, trimCareer, worldRosterFor, type CareerState, type CustomClubSpec,
} from './clubManager';
import { postsScore } from './clubManagerStart';
import { joinClubNow } from './clubManagerCalendar';
import { openFoundingMarket } from './clubManagerFoundingMarket';
import { foundingBudgetPlan } from './clubManagerFoundingBudget';
import { compactWorldRoster, worldRosterView } from './clubManagerWorldRoster';
import { keyedRng } from './keyedRng';

const previous = engineRegistrations();
afterEach(() => {
  vi.restoreAllMocks();
  restoreEngineRegistrations(previous);
});

function built() {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('new-role'));
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  const spec: CustomClubSpec = {
    name: 'Rowan Borough', stadium: 'Rowan Park', leagueId: 'premier', identity: 'balanced', budgetTier: 'mid',
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#ffffff', initials: 'RB' }, replacedClub: '',
  };
  spec.replacedClub = customBoardPreview(spec, 'now').replaced!;
  let market = openFoundingMarket(spec, 'now', 8)!;
  for (let i = 0; i < 15; i++) market = market.sign(foundingBudgetPlan(market)!.picks[0])!;
  const c = market.finish()!;
  const held = worldRosterView(c)!;
  expect(held.records.filter(r => r.owner === spec.name)).toHaveLength(15);
  return c;
}

function offered(c: CareerState): CareerState {
  return { ...c, week: 1, jobHunt: { open: { club: 'Barcelona', league: 'La Liga', tier: 1,
    season: c.season, week: 0, matchesLeft: 0, roll: 0, status: 'accepted' }, cooldowns: [], sentSeason: c.season,
    sent: 1, summerMove: null } };
}

it.each(['sandbox', 'restoredFromCheckpoint', 'importedFromFile', 'ranked'] as const)(
  'keeps the %s career scoring rules across a midseason move and reload',
  kind => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('move-' + kind));
    const c = startCareer('Arsenal');
    const input = offered(kind === 'ranked' ? c : { ...c, [kind]: true });
    const moved = joinClubNow(input)!;
    const loaded = loadCareer(JSON.stringify(trimCareer(moved)))!;
    expect(loaded.clubName).toBe('Barcelona');
    for (const state of [input, moved, loaded]) {
      expect(postsScore(state)).toBe(kind === 'ranked');
      if (kind !== 'ranked') expect(state[kind]).toBe(true);
    }
  },
);

it('leaves the contracts with the restored club when the manager takes a midseason job', () => {
  const c = built();
  const proxy = c.customClub!.replacedClub;
  const input = offered(c);
  const before = JSON.stringify(input);
  const moved = joinClubNow(input)!;
  expect(moved.clubName).toBe('Barcelona');
  expect(moved.customClub).toBeUndefined();
  const loaded = loadCareer(JSON.stringify(trimCareer(moved)))!;
  expect(loaded.sandbox).toBe(true);
  expect(postsScore(loaded)).toBe(false);
  const roster = worldRosterFor(loaded, proxy);
  const records = worldRosterView(loaded)!.records;
  expect(records.some(r => r.owner === c.clubName)).toBe(false);
  for (const p of c.squad) {
    const matches = records.filter(r => r.key === p.worldRosterKey);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ owner: proxy, player: { name: p.name, wage: p.wage, contractYears: p.contractYears } });
    expect(roster.filter(r => r.worldRosterKey === p.worldRosterKey)).toHaveLength(1);
    expect(loaded.squad.some(r => r.worldRosterKey === p.worldRosterKey)).toBe(false);
  }
  expect(JSON.stringify(input)).toBe(before);
});

it('only changes active ownership in a packed roster, once, without changing a saved contract', () => {
  const c = built();
  const ledger = worldRosterView(c)!;
  const owned = ledger.records.filter(r => r.owner === c.clubName);
  const records = ledger.records.map(r => r === owned[0] ? { ...r, owner: null, status: 'released' as const }
    : r === owned[1] ? { ...r, owner: null, status: 'retired' as const } : r === owned[2] ? { ...r, owner: 'Lazio' } : r);
  const original = { ...c, worldRoster: compactWorldRoster({ ...ledger, records }) };
  const before = JSON.stringify(original);
  const updated = restoreCustomContracts(original, c);
  const held = worldRosterView(updated)!;
  expect(held.records.filter(r => r.owner === c.clubName)).toHaveLength(0);
  expect(held.records).toEqual(worldRosterView(original)!.records.map(r =>
    r.owner === c.clubName ? { ...r, owner: c.customClub!.replacedClub } : r));
  expect(restoreCustomContracts(updated, c)).toBe(updated);
  expect(JSON.stringify(original)).toBe(before);
  expect(restoreCustomContracts(original, { clubName: 'Real Madrid' })).toBe(original);
  expect(restoreCustomContracts(original, { ...c, clubName: 'Other' })).toBe(original);
  expect(restoreCustomContracts(original, { ...c, customClub: { ...c.customClub!, replacedClub: 'Unknown' } })).toBe(original);
  const broken = { ...original, worldRoster: { ...original.worldRoster, packedRecords: '?' } };
  expect(restoreCustomContracts(broken, c)).toBe(broken);
});
