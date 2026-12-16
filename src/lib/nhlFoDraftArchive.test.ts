import { expect, it } from 'vitest';
import { NHL_OPENING_RATINGS } from '@/data/nhlOpeningRatings';
import { keyedRng } from '@/lib/keyedRng';
import { appendNhlDraftArchive, readNhlDraftArchive, recordNhlDraftSignings, snapshotNhlDraftRights } from '@/lib/nhlFoDraftArchive';
import { initNhlLeague, nhlAiDraftPicks, nhlProspectToPlayer, nhlSalaryFor, type NhlProspect } from '@/lib/nhlFrontOffice';

const world = '00000000000000000000000000000019';

function draftFixture(guarded: boolean) {
  const rng = keyedRng('NHL archive eligibility');
  const league = initNhlLeague(rng, guarded ? NHL_OPENING_RATINGS : undefined);
  league.winterRngVersion = 1;
  const nextCap = Math.round(league.cap * 1.09);
  league.teams.ANA.players = [{ ...league.teams.ANA.players[0], salary: nextCap }];
  league.teams.ANA.picks = [2];
  league.teams.BOS.players = [{ ...league.teams.BOS.players[0], salary: nextCap - nhlSalaryFor(73, league.ratingModelVersion) }];
  league.teams.BOS.picks = [1];
  const pool: NhlProspect[] = [
    { id: `nhl-winter-v1-${world}-2027-class-opening-1`, name: 'Simulated early prospect', pos: 'C', age: 19, grade: 92, trueOvr: 94 },
    { id: `nhl-winter-v1-${world}-2027-class-replacement-2-1-1`, name: 'Simulated later prospect', pos: 'D', age: 20, grade: 87, trueOvr: 73 },
  ];
  const order = ['ANA', 'BOS'];
  const rights = snapshotNhlDraftRights(league, order);
  const resolved = nhlAiDraftPicks(league, pool, order, rng, prospect =>
    nhlProspectToPlayer(prospect, rng, league.ratingModelVersion, `nhl-rookie-${prospect.id}`));
  const signings = recordNhlDraftSignings(league, resolved.picks, rights);
  return { league, pool, rights, resolved, signings };
}

it.each([false, true])('records real consumed rights and ignores unaffordable passes (guarded=%s)', guarded => {
  const { league, pool, rights, resolved, signings } = draftFixture(guarded);
  expect(resolved.guarded).toBe(guarded);
  expect(resolved.skipped).toBe(guarded ? 1 : 0);
  expect(resolved.substituted).toBe(guarded ? 1 : 0);
  expect(signings.map(row => [row.team, row.rightRound, row.prospectId])).toEqual([
    ...(!guarded ? [['ANA', 2, pool[0].id]] : []), ['BOS', 1, pool[1].id],
  ]);
  expect(league.teams.ANA.picks).toEqual(guarded ? [2] : []);
  expect(league.teams.BOS.picks).toEqual([]);
  for (const row of signings) expect(league.teams[row.team].players.find(player => player.id === row.playerId))
    .toMatchObject({ name: row.name, pos: row.position });

  league.teams.BOS.picks = [1];
  expect(recordNhlDraftSignings(league, resolved.picks, rights).some(row => row.team === 'BOS')).toBe(false);
  league.teams.BOS.picks = [];
  appendNhlDraftArchive(league, world, signings);
  expect(readNhlDraftArchive(league, world)).toEqual([]);
  league.season++;
  expect(readNhlDraftArchive(league, world)).toEqual([{ v: 1, draftYear: 2027, signings }]);
});

it('admits only the matching roster and world, withholds conflicting records, and opens no invented past results', () => {
  const { league, signings } = draftFixture(true);
  const old = JSON.stringify(league);
  expect(readNhlDraftArchive(league, world)).toEqual([]);
  appendNhlDraftArchive(league, world, [{ ...signings[0], name: 'Different simulation player' }]);
  expect(JSON.stringify(league)).toBe(old);

  appendNhlDraftArchive(league, world, signings);
  const saved = JSON.stringify(league);
  appendNhlDraftArchive(league, world, signings);
  expect(JSON.stringify(league)).toBe(saved);
  league.season++;
  expect(readNhlDraftArchive(league, '00000000000000000000000000000020')).toEqual([]);

  const [edition] = league.draftArchive!;
  const damaged = [edition, { ...edition, signings: [{ ...signings[0], playerId: 'identity-does-not-match' }] }];
  league.draftArchive = damaged;
  expect(readNhlDraftArchive(league, world)).toEqual([]);
  expect(league.draftArchive).toBe(damaged);
  league.draftArchive = [...damaged.slice(1)];
  expect(readNhlDraftArchive(league, world)).toEqual([]);
});
