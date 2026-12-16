import { leagueNames } from './foNames';
import { draftSlots, earnedByStaff, earnedContinue, earnedPick, isGmDraftNight, newLedger, openDraftNight } from './gmEarnedDraft';
import { hash32, mulberry32 } from './leagueCore';
import { nbaDraftHost, nbaDraftOrder, nbaDraftSeason } from './nbaEarnedDraft';
import { nbaEarnedDraftClass, type NbaPos } from './nbaFrontOffice';
import { nbaGamePickRules } from './nbaGmDesk';
import type { NbaSharedSeason } from './nbaSharedSeason';

export interface NbaSharedDraftPick {
  overall: number;
  round: 1 | 2;
  team: string;
  playerId: string;
  name: string;
  position: NbaPos;
  age: number;
  selectedBy: 'manager' | 'staff' | 'cpu';
}

export interface NbaSharedDraftReceipt {
  year: number;
  source?: 'staff';
  picks: NbaSharedDraftPick[];
}

function openSharedDraft(world: NbaSharedSeason, selection?: string) {
  if (world.phase !== 'complete' || !world.champion) return null;
  const season = nbaDraftSeason(world.league, world.postseason);
  if (!season) return null;
  // Linked teams have one own pick per round. Ambiguous or missing ownership is not reconstructed.
  if (!Object.values(world.league.teams).every(club => club.picks?.length === 2 && club.picks.includes(1) && club.picks.includes(2))) return null;
  const order = nbaDraftOrder(season, `${world.id}|${world.seed}|${season.draftYear}|shared-draft`);
  if (!order) return null;
  const clubs = Object.keys(world.league.teams);
  const year = world.league.season;
  const slots = draftSlots(order, newLedger(clubs, year, nbaGamePickRules()), year, 2);
  const night = openDraftNight(order, slots, year);
  if (slots.length !== clubs.length * 2 || !isGmDraftNight(night, clubs, year)) return null;

  let prospectNumber = 0;
  const league = structuredClone(world.league);
  const prospects = nbaEarnedDraftClass(mulberry32(hash32(world.seed, 4)), slots.length, leagueNames(league),
    () => `shared-${order.draftYear}-prospect-${++prospectNumber}`);
  let signingRng = mulberry32(world.seed);
  const { host } = nbaDraftHost({
    me: world.team, season: year, scoutLevel: 0, rng: () => signingRng(),
    playerId: prospect => prospect.id, scaleRivals: true,
  });
  const picks: NbaSharedDraftPick[] = [];
  const sign = host.sign;
  host.sign = (target, club, prospect, slot) => {
    signingRng = mulberry32(hash32(world.seed, 5, slot.overall));
    sign(target, club, prospect, slot);
    picks.push({
      overall: slot.overall, round: slot.round === 1 ? 1 : 2, team: club,
      playerId: prospect.id, name: prospect.name, position: prospect.pos, age: prospect.age,
      selectedBy: club !== world.team ? 'cpu' : prospect.id === selection ? 'manager' : 'staff',
    });
  };
  const ready = earnedContinue(host, league, night, world.team, prospects);
  if (ready.onClock?.round !== 1) return null;
  return { year: order.draftYear, league, host, ready, picks };
}

/** Pure read of the prospects available once the rivals ahead of the club have chosen. */
export function previewNbaSharedDraft(world: NbaSharedSeason) {
  const draw = openSharedDraft(world);
  if (!draw) return null;
  return {
    year: draw.year,
    overall: draw.ready.onClock!.overall,
    prospects: draw.ready.left.map(prospect => ({
      id: prospect.id, name: prospect.name, position: prospect.pos, age: prospect.age, grade: draw.host.shown(prospect),
    })),
  };
}

function completeSharedDraft(world: NbaSharedSeason, selection?: string) {
  const draw = openSharedDraft(world, selection);
  if (!draw) return null;
  const { host, league, ready } = draw;
  const remaining = selection === undefined ? ready : earnedPick(host, league, ready.night, world.team, ready.left, selection);
  if (!remaining) return null;
  const finished = earnedByStaff(host, league, remaining.night, world.team, remaining.left);
  if (!finished.done || draw.picks.length !== finished.night.slots.length) return null;
  const receipt: NbaSharedDraftReceipt = { year: draw.year, ...(selection === undefined ? { source: 'staff' } : {}), picks: draw.picks };
  return { league, receipt };
}

/** One manual first-round choice. Staff handles the club's remaining pick. */
export function chooseNbaSharedDraftProspect(world: NbaSharedSeason, selection: string) {
  return completeSharedDraft(world, selection);
}

export function delegateNbaSharedDraft(world: NbaSharedSeason) {
  return completeSharedDraft(world);
}
