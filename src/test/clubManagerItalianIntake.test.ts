import { expect, it } from 'vitest';
import { ERA_LEAGUES, bakedToCMPlayer } from '@/lib/clubManager';
import { ITALIAN_OPENING_2010 } from '@/data/clubManagerItalianOpening';
import { italianEntrantIdentity2011, italianFirstSummer2011, italianIntake2011 } from '@/lib/clubManagerItalianIntake';
import { bookItalianLoans2010, italianRegistrationDay2010 } from '@/lib/clubManagerItalianLoans';
import { readWorldRoster, recordWorldRosterTransfer, type WorldRosterState } from '@/lib/clubManagerWorldRoster';

const first = ERA_LEAGUES.era2010.find(l => l.id === 'seriea2010')!.clubs;
const second = ITALIAN_OPENING_2010.map(s => s.club);
const up = ['Atalanta', 'Siena', 'Novara'];
const down = ['Brescia', 'Bari', 'Sampdoria'];
const out = ['Piacenza', 'Triestina', 'Portogruaro', 'Frosinone'];
const moves = {
  up, down, out, top: [...first.filter(c => !down.includes(c)), ...up],
  retainedSecond: [...second.filter(c => !up.includes(c) && !out.includes(c)), ...down],
};
const start = { eraId: 'era2010', startYear: 2010, season: 1, worldSeed: 39, week: 0 };
const firstYear = () => ({ ...start, worldRoster: bookItalianLoans2010(start)! });
const summer = (worldRoster: WorldRosterState) => ({ ...start, worldRoster, season: 2 });
const cohort = (worldRoster: WorldRosterState, date = '2011-10-01') =>
  italianIntake2011(summer(worldRoster), moves, date)!.clubs.flatMap(t => t.rows);
const ledger = (): WorldRosterState => ({ version: 1, eraId: 'era2010', records: [] });

it('only adds the four actual newcomers to a valid Italian exchange', () => {
  const proposal = italianFirstSummer2011(moves)!;
  expect(proposal.top).toEqual(moves.top);
  expect(proposal.second.slice(18).sort()).toEqual(['Gubbio', 'Hellas Verona', 'Juve Stabia', 'Nocerina']);
  expect(new Set([...proposal.top, ...proposal.second]).size).toBe(42);
  for (const invalid of [{ up: [up[0], up[0], up[2]] }, { down: ['Bari', 'Sampdoria', 'Inter Milan'] },
    { top: ['Verona', ...moves.top.slice(1)] }, { out: ['Gubbio', ...out.slice(1)] },
    { retainedSecond: ['Hellas Verona', ...moves.retainedSecond.slice(1)] }]) {
    expect(italianFirstSummer2011({ ...moves, ...invalid })).toBeNull();
  }
});

it('keeps listings behind the first post-window match sheet and never forces a historical transfer', () => {
  expect(cohort(ledger(), '2011-09-01')).toEqual([]);
  const firstRound = cohort(ledger(), '2011-09-04');
  expect(firstRound).toHaveLength(72);
  expect(firstRound.some(r => r.name === 'Marcello Cottafava')).toBe(false);
  expect(cohort(ledger(), '2011-09-24').find(r => r.name === 'Marcello Cottafava')?.firstSheet).toBe('2011-09-24');
  const rows = cohort(ledger());
  expect(rows).toHaveLength(91);
  expect(new Set(rows.map(r => r.id)).size).toBe(91);
  expect(rows.filter(r => r.origin)).toHaveLength(15);
  expect(rows.filter(r => r.player)).toEqual([]);
  expect(rows.find(r => r.name === 'Raffaele Alcibiade')?.status).toBe('shared');
  expect(rows.some(r => r.name === 'Aiman Napoli')).toBe(false);
  expect(rows.find(r => r.name === 'Francesco Di Tacchio')?.status).toBe('review');
  expect(rows.find(r => r.name === 'Diego Farias')?.born).toBe(1990);
  expect(rows.find(r => r.name === 'Daniele Ragatzu')?.born).toBe(1991);
});

it('returns Pugliese from Varese to Hellas Verona once and carries his contract through a reload', () => {
  const one = firstYear();
  const closing = italianRegistrationDay2010(one, '2011-06-30')!;
  const p = closing.club('Hellas Verona', []).find(p => p.name === 'Giuseppe Pugliese')!;
  expect(p.worldRosterKey).toBeTruthy();
  for (const c of ['Varese', 'Verona', 'Chievo Verona']) {
    expect(closing.club(c, [p]).some(r => r.name === p.name)).toBe(false);
  }
  expect(cohort(one.worldRoster).find(r => r.name === p.name)?.status).toBe('awaitingUpdate');
  const two = recordWorldRosterTransfer({ ...summer(one.worldRoster), clubName: 'Hellas Verona', squad: [] },
    { kind: 'snapshot', from: 'Hellas Verona', to: 'Hellas Verona', player: { ...p, age: p.age + 1, rating: 77 } });
  const loaded = JSON.parse(JSON.stringify(two));
  const entry = cohort(loaded.worldRoster).find(r => r.name === p.name)!;
  expect(entry.status).toBe('registered');
  expect(entry.player?.worldRosterKey).toBe(p.worldRosterKey);
  expect(entry.player?.rating).toBe(77);
  entry.player!.rating = 50;
  expect(cohort(loaded.worldRoster).find(r => r.name === p.name)?.player?.rating).toBe(77);
});

it.each(['release', 'retire', 'permanent'] as const)('respects an intervening %s after the last loan', kind => {
  const one = firstYear();
  const player = one.worldRoster.records.find(r => r.player.name === 'Giuseppe Pugliese')!.player;
  const changed = recordWorldRosterTransfer({ ...one, clubName: 'Hellas Verona', squad: [] }, {
    kind, player, from: 'Hellas Verona', to: kind === 'permanent' ? 'Bologna' : null,
  });
  const restored = JSON.parse(JSON.stringify(changed));
  const row = cohort(restored.worldRoster).find(r => r.id === 139034)!;
  expect(row.status).toBe(kind === 'permanent' ? 'elsewhere' : kind === 'release' ? 'released' : 'retired');
  expect(row.player).toBeUndefined();
  expect(row.key).toBe(player.worldRosterKey);
});

it('distinguishes the two Luca Ceccarellis born four days apart, even after a sale', () => {
  const player = bakedToCMPlayer({ n: 'Luca Ceccarelli', a: 27, p: 'RB', r: 68, v: 1 });
  const a = recordWorldRosterTransfer({ ...summer(ledger()), clubName: 'Cesena', squad: [] },
    { kind: 'permanent', from: 'Cesena', to: 'Juventus', player });
  expect(readWorldRoster(a)!.records).toHaveLength(1);
  expect(cohort(a.worldRoster!).find(r => r.id === 14135)?.status).toBe('listed');
  const fresh = italianEntrantIdentity2011(a, moves, '2011-09-04', 'Hellas Verona', 14135, { ...player, position: 'CB' });
  expect(fresh?.key).toBeTruthy();
  const b = recordWorldRosterTransfer({ ...a, clubName: 'Hellas Verona', squad: [] },
    { kind: 'snapshot', from: 'Hellas Verona', to: 'Hellas Verona', ...fresh! });
  expect(readWorldRoster(b)!.records).toHaveLength(2);
  const row = cohort(b.worldRoster!).find(r => r.id === 14135)!;
  expect(row.owner).toBe('Hellas Verona');
  expect(row.player?.position).toBe('CB');
  expect(readWorldRoster(b)!.records.find(r => r.owner === 'Juventus')?.origin.club).toBe('Cesena');
  expect(italianEntrantIdentity2011(b, moves, '2011-09-04', 'Hellas Verona', 14135, player)).toBeNull();
});

it('rejects stale ledgers, wrong seasons and dates outside the sampled period', () => {
  const base = summer(ledger());
  for (const date of ['2011-09-00', '2011-09-31', '2011-10-02', '2011-9-4', '2012-09-01']) {
    expect(italianIntake2011(base, moves, date)).toBeNull();
  }
  for (const invalid of [{ season: 1 }, { season: 3 }, { startYear: 2011 }, { eraId: 'now' },
    { worldRoster: undefined }, { worldRoster: { ...ledger(), packedRecords: 'bad' } }]) {
    expect(italianIntake2011({ ...base, ...invalid }, moves, '2011-10-01')).toBeNull();
  }
});

it('never issues a fresh key for a loan, a returning player, a wrong position or an early approach', () => {
  const source = summer(ledger());
  const player = bakedToCMPlayer({ n: 'Luca Ceccarelli', a: 27, p: 'RB', r: 68, v: 1 });
  for (const wrong of [{ age: 26 }, { onLoan: true }, { position: 'GK' as const }, { name: 'Rafael' }, { worldRosterKey: 'old' }]) {
    expect(italianEntrantIdentity2011(source, moves, '2011-09-04', 'Hellas Verona', 14135, { ...player, ...wrong })).toBeNull();
  }
  expect(italianEntrantIdentity2011(source, moves, '2011-09-03', 'Hellas Verona', 14135, player)).toBeNull();
  expect(italianEntrantIdentity2011(source, moves, '2011-10-01', 'Hellas Verona', 139034,
    { ...player, name: 'Giuseppe Pugliese' })).toBeNull();
  expect(italianEntrantIdentity2011(source, moves, '2011-10-01', 'Gubbio', 162614,
    { ...player, name: 'Alberto Almici', age: 17 })).toBeNull();
});
