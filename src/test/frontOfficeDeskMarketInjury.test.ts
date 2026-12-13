import { expect, it } from 'vitest';
import { mlbRelease, mlbSign, type MlbLeague } from '@/lib/mlbFrontOffice';
import { nhlRelease, nhlSign, type NhlLeague } from '@/lib/nhlFrontOffice';
import { mlbContractHost } from '@/lib/gmContractsHostMlb';
import { nhlContractHost } from '@/lib/gmContractsHostNhl';
import { mlbContractsOf, mlbDeskOffseason } from '@/lib/mlbGmDesk';
import { nhlContractsOf, nhlDeskOffseason } from '@/lib/nhlGmDesk';
import { deskCases, letGo, type GmContractHost, type GmContractLedger, type GmDecision } from '@/lib/gmContracts';
import { withGmBlock, type GmDesk } from '@/lib/gmDesk';
import { keyedRng } from '@/lib/keyedRng';
import { mlbMarketInjuryFixture, nhlMarketInjuryFixture } from './helpers/frontOfficeMarketInjuryFixtures';

type League = MlbLeague | NhlLeague;
type Injury = { id: string; age: number; out: number; years: number };

function verify<L extends League>(
  fixture: { league: L; gm: GmDesk; myTeam: string; player: Injury; summerSeed: string },
  before: [age: number, out: number],
  host: GmContractHost<L>,
  contracts: (desk: GmDesk, league: L, team: string) => GmContractLedger,
  offseason: (league: L, desk: GmDesk, team: string, rng: () => number) => { ok: boolean; applied: GmDecision[] },
  release: (league: L, team: string, id: string) => boolean,
  sign: (league: L, team: string, id: string) => boolean,
) {
  const { league, gm, myTeam, player, summerSeed } = fixture;
  const [age, out] = before;
  expect(player).toMatchObject({ age, out, years: 1 });
  const prior = JSON.stringify({ league, gm });
  const ledger = structuredClone(contracts(gm, league, myTeam));
  const entry = deskCases(host, league, ledger).find(row => row.man.id === player.id)!;
  const chosen = letGo(ledger, league, entry);
  expect(chosen).toMatchObject({ ok: true, decision: { kind: 'release', id: player.id, season: league.season } });
  const decided = withGmBlock(gm, 'contracts', ledger);
  expect(JSON.stringify({ league, gm })).toBe(prior);

  const active = structuredClone(league);
  expect(release(active, myTeam, player.id)).toBe(true);
  expect(active.freeAgents.find(p => p.id === player.id)).toMatchObject({ age, out });
  expect(sign(active, myTeam, player.id)).toBe(false);

  const next = structuredClone(league);
  const receipt = offseason(next, decided, myTeam, keyedRng(summerSeed));
  expect(receipt).toMatchObject({ ok: true, applied: expect.arrayContaining([expect.objectContaining({ kind: 'release', id: player.id })]) });
  expect(next).toMatchObject({ season: league.season + 1, round: 1, champions: league.champions });
  expect(next.teams[myTeam].players.some(p => p.id === player.id)).toBe(false);
  expect(next.freeAgents.find(p => p.id === player.id)).toMatchObject({ age: age + 1, out: 0 });
  expect(sign(next, myTeam, player.id)).toBe(true);
  expect(next.teams[myTeam].players.find(p => p.id === player.id)).toMatchObject({ age: age + 1, out: 0 });

  const legacy = structuredClone(league);
  delete legacy.inSeasonRatings;
  expect(offseason(legacy, decided, myTeam, keyedRng(summerSeed)).ok).toBe(true);
  expect(legacy.freeAgents.find(p => p.id === player.id)).toMatchObject({ age: age + 1, out });
  expect(JSON.stringify({ league, gm })).toBe(prior);
}

it('recovers an expired MLB player through the settled re-sign desk and actual opening deal', () => {
  verify(mlbMarketInjuryFixture(), [28, 2], mlbContractHost, mlbContractsOf, mlbDeskOffseason,
    (league, team, id) => mlbRelease(league.teams[team], league.freeAgents, id),
    (league, team, id) => mlbSign(league.teams[team], league.freeAgents, id, league.cap));
});

it('recovers an expired NHL player through the settled re-sign desk and actual opening deal', () => {
  verify(nhlMarketInjuryFixture(), [31, 1], nhlContractHost, nhlContractsOf, nhlDeskOffseason,
    (league, team, id) => nhlRelease(league.teams[team], league.freeAgents, id, league.ratingModelVersion),
    (league, team, id) => nhlSign(league.teams[team], league.freeAgents, id, league.cap, league.ratingModelVersion));
});
