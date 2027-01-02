// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ERA_LEAGUES, bakedToCMPlayer } from '@/lib/clubManager';
import { ITALIAN_OPENING_2010 } from '@/data/clubManagerItalianOpening';
import { italianEntrantIdentity2011, italianIntake2011 } from '@/lib/clubManagerItalianIntake';
import { recordWorldRosterTransfer, type WorldRosterState } from '@/lib/clubManagerWorldRoster';

const up = ['Atalanta', 'Siena', 'Novara'];
const down = ['Brescia', 'Bari', 'Sampdoria'];
const out = ['Piacenza', 'Triestina', 'Portogruaro', 'Frosinone'];
const moves = {
  up, down, out,
  top: ERA_LEAGUES.era2010.find(l => l.id === 'seriea2010')!.clubs.filter(c => !down.includes(c)).concat(up),
  retainedSecond: ITALIAN_OPENING_2010.map(t => t.club).filter(c => !up.includes(c) && !out.includes(c)).concat(down),
};
const ledger: WorldRosterState = { version: 1, eraId: 'era2010', records: [] };
const year = { eraId: 'era2010', startYear: 2010, season: 2, worldRoster: ledger };
const claims = readFileSync('scripts/qa/fixtures/italy2010/loan-reports-2011.tsv', 'utf8')
  .trim().split(/\r?\n/).slice(1).map(s => s.split('\t'));

it('distinguishes a reported lender from confirmed ownership and player availability', () => {
  expect(claims).toHaveLength(2);
  const at = (date: string) => italianIntake2011(year, moves, date)!.clubs.flatMap(c => c.rows);
  expect(at('2011-09-03').filter(r => r.reportedLoan)).toHaveLength(0);
  const full = at('2011-10-01');
  expect(full.filter(r => r.reportedLoan)).toHaveLength(2);
  expect(full.filter(r => r.status === 'review' && !r.reportedLoan).map(r => r.id)).toEqual([164210]);
  for (const [id, team, name, born, firstSheet, from, reported, source, clubRecord] of claims) {
    const row = at(firstSheet).find(r => r.id === +id)!;
    expect([source, clubRecord].every(s => s.startsWith('https://'))).toBe(true);
    expect(row).toMatchObject({ firstSheet, name, born: +born, reportedLoan: { from, reported }, status: 'review' });
    expect(row.owner).toBeUndefined();
    expect(row.key).toBeUndefined();
    expect(row.player).toBeUndefined();
    const player = bakedToCMPlayer({ n: name, a: 2010 - +born, p: row.role === 'ATT' ? 'ST' : 'CM', r: 66, v: 1 });
    expect(italianEntrantIdentity2011(year, moves, firstSheet, team, +id, player)).toBeNull();
    const transfer = recordWorldRosterTransfer({ ...year, clubName: 'Bologna', squad: [] }, {
      player, from, to: 'Bologna', kind: 'permanent', since: 0, marketPurchase: true,
    });
    const updated = italianIntake2011(JSON.parse(JSON.stringify(transfer)), moves, firstSheet)!;
    const held = updated.clubs.find(c => c.club === team)!.rows.find(r => r.id === +id)!;
    expect(held.reportedLoan).toBeUndefined();
    expect(held.owner).toBe('Bologna');
    expect(held.status).toBe('elsewhere');
  }
  expect(ledger.records).toHaveLength(0);
});
