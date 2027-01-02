// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ERA_LEAGUES, bakedToCMPlayer } from '@/lib/clubManager';
import { ITALIAN_OPENING_2010 } from '@/data/clubManagerItalianOpening';
import { italianEntrantIdentity2011, italianIntake2011 } from '@/lib/clubManagerItalianIntake';
import { recordWorldRosterTransfer, type WorldRosterState } from '@/lib/clubManagerWorldRoster';

const first = ERA_LEAGUES.era2010.find(l => l.id === 'seriea2010')!.clubs;
const second = ITALIAN_OPENING_2010.map(s => s.club);
const up = ['Atalanta', 'Siena', 'Novara'];
const down = ['Brescia', 'Bari', 'Sampdoria'];
const out = ['Piacenza', 'Triestina', 'Portogruaro', 'Frosinone'];
const moves = {
  up, down, out, top: [...first.filter(c => !down.includes(c)), ...up],
  retainedSecond: [...second.filter(c => !up.includes(c) && !out.includes(c)), ...down],
};
const ledger: WorldRosterState = { version: 1, eraId: 'era2010', records: [] };
const source = { eraId: 'era2010', startYear: 2010, season: 2, worldRoster: ledger };
const samples = readFileSync('scripts/qa/fixtures/italy2010/shares-2011.tsv', 'utf8')
  .trim().split(/\r?\n/).slice(1).map(line => line.split('\t'));
const rows = (date: string, base = source) => italianIntake2011(base, moves, date)!.clubs.flatMap(t => t.rows);

it('reports the four agreements only when the named player reaches his club, with no transfer authority', () => {
  expect(samples).toHaveLength(4);
  for (const [id, club, name, born, firstSheet, status, a, b, sourceA, sourceB] of samples) {
    expect(sourceA).toMatch(/^https:/);
    expect(sourceB).toMatch(/^https:/);
    const dayBefore = new Date(Date.parse(firstSheet) - 86400000).toISOString().slice(0, 10);
    expect(rows(dayBefore).find(r => r.id === +id)).toBeUndefined();
    const found = rows(firstSheet).find(r => r.id === +id)!;
    expect(found).toMatchObject({ name, born: +born, status, firstSheet, evidence: 'review', participatingClubs: [a, b] });
    expect(found.player).toBeUndefined();
    expect(found.key).toBeUndefined();
    const player = bakedToCMPlayer({ n: name, a: 2010 - +born, p: found.role === 'ATT' ? 'ST' : found.role === 'DEF' ? 'CB' : 'CM', r: 65, v: 1 });
    expect(italianEntrantIdentity2011(source, moves, firstSheet, club, +id, player)).toBeNull();
    found.participatingClubs!.reverse();
    expect(rows(firstSheet).find(r => r.id === +id)?.participatingClubs).toEqual([a, b]);
  }
  const cohort = rows('2011-10-01');
  expect(cohort.filter(r => r.evidence === 'review')).toHaveLength(7);
  expect(cohort.filter(r => r.status === 'jointLoan')).toHaveLength(3);
  expect(cohort.filter(r => r.status === 'review').map(r => r.id).sort()).toEqual([125027, 142664, 164210]);
  expect(ledger.records).toHaveLength(0);
});

it.each(['Bologna', 'Nocerina'])('defers to the actual registration in a save at %s', club => {
  const player = bakedToCMPlayer({ n: 'Salvatore Caturano', a: 20, p: 'ST', r: 69, v: 1 });
  const sold = recordWorldRosterTransfer({ ...source, clubName: club, squad: [] }, {
    player, from: 'Empoli', to: club, kind: 'permanent', since: 0, marketPurchase: true,
  });
  const held = JSON.parse(JSON.stringify(sold));
  const entry = rows('2011-09-24', held).find(r => r.id === 99489)!;
  expect(entry.participatingClubs).toBeUndefined();
  expect(entry.owner).toBe(club);
  expect(entry.status).toBe(club === 'Nocerina' ? 'registered' : 'elsewhere');
  expect(entry.player?.name).toBe(club === 'Nocerina' ? player.name : undefined);
  expect(held).toEqual(JSON.parse(JSON.stringify(sold)));
});
